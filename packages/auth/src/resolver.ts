import {
  resolveEffectivePermissions,
  hasEffectivePermission,
  type EffectivePermissionsResult,
  type PermissionActorInput,
  type ResourceScope,
  type RoleGrant,
} from '@campuz360/contracts';
import { createClient, getUser } from './server';

const DEFAULT_CACHE_TTL_MS = 30_000;
const VERIFIED_ACTOR_BRAND: unique symbol = Symbol('VerifiedServerActor');

export interface VerifiedActor extends PermissionActorInput {
  readonly [VERIFIED_ACTOR_BRAND]: true;
}

export class PermissionDeniedError extends Error {
  readonly code = 'PERMISSION_DENIED';
  readonly permission: string;
  readonly resource?: ResourceScope | null;

  constructor(permission: string, resource?: ResourceScope | null) {
    super(`Permission denied for "${permission}"`);
    this.name = 'PermissionDeniedError';
    this.permission = permission;
    this.resource = resource;
  }
}

interface CacheEntry {
  expiresAt: number;
  version: number;
  result: EffectivePermissionsResult;
}

let policyVersion = 1;
const userVersions = new Map<string, number>();
const permissionCache = new Map<string, CacheEntry>();

function currentVersionFor(userId: string): number {
  return Math.max(policyVersion, userVersions.get(userId) ?? 1);
}

function actorSnapshotKey(actor: PermissionActorInput): string {
  const grants = [...actor.roleGrants]
    .map((g) => `${g.roleKey}@${g.scope.type}:${g.scope.id}:${g.effectiveFrom ?? ''}:${g.expiresAt ?? ''}:${g.revokedAt ?? ''}`)
    .sort()
    .join(',');
  const delegations = [...(actor.delegations ?? [])]
    .map((d) => {
      const perms = [...d.permissions].sort().join('+');
      return `${perms}@${d.scope.type}:${d.scope.id}:${d.effectiveFrom ?? ''}:${d.expiresAt ?? ''}:${d.revokedAt ?? ''}`;
    })
    .sort()
    .join(',');
  return `${actor.isActive ? '1' : '0'}:${actor.hasCampusMembership ? '1' : '0'}|g=${grants}|d=${delegations}`;
}

function cacheKey(actor: PermissionActorInput, resource?: ResourceScope | null): string {
  const scopePart = resource ? `${resource.type}:${resource.id}` : 'all';
  return `${actor.id}|${scopePart}|${actorSnapshotKey(actor)}`;
}

/**
 * Invalidate cached permissions globally or for a single user.
 * Call immediately after role grant, role revocation, or delegation changes.
 */
export function invalidatePermissionCache(userId?: string): number {
  if (userId) {
    const next = currentVersionFor(userId) + 1;
    userVersions.set(userId, next);
    const prefix = `${userId}|`;
    for (const key of permissionCache.keys()) {
      if (key.startsWith(prefix)) permissionCache.delete(key);
    }
    return next;
  }

  policyVersion += 1;
  permissionCache.clear();
  return policyVersion;
}

export function getPermissionPolicyVersion(userId?: string): number {
  return userId ? currentVersionFor(userId) : policyVersion;
}

/** Construct a branded VerifiedActor strictly from server-verified data. */
function brandVerifiedActor(input: PermissionActorInput): VerifiedActor {
  return { ...input, [VERIFIED_ACTOR_BRAND]: true };
}

function isVerifiedActor(actor: unknown): actor is VerifiedActor {
  return Boolean(
    actor &&
      typeof actor === 'object' &&
      (actor as Record<symbol, unknown>)[VERIFIED_ACTOR_BRAND] === true,
  );
}

/**
 * Loads the authenticated actor strictly from the verified Supabase server session.
 * Loads current org_memberships and fails closed if unauthenticated, inactive,
 * missing campus membership, or if any lookup fails.
 * Delegations remain empty until server-side delegation storage ships in AUT-11.
 */
export async function loadVerifiedActor(): Promise<VerifiedActor | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const [
    { data: profile, error: profileErr },
    { data: roleRows, error: rolesErr },
    { data: membershipRows, error: membershipsErr },
  ] = await Promise.all([
    supabase.from('profiles').select('id, is_active').eq('id', user.id).maybeSingle(),
    supabase.from('user_roles').select('org_unit_id, roles(key)').eq('user_id', user.id),
    supabase.from('org_memberships').select('org_unit_id').eq('user_id', user.id),
  ]);

  if (profileErr || !profile || !profile.is_active || rolesErr || membershipsErr) return null;
  if (!membershipRows || membershipRows.length === 0) return null;

  const roleGrants: RoleGrant[] = [];
  for (const row of roleRows ?? []) {
    const roleJoin = row.roles as { key?: string } | { key?: string }[] | null;
    const roleKey = Array.isArray(roleJoin) ? roleJoin[0]?.key : roleJoin?.key;
    if (!roleKey) continue;
    const scope: ResourceScope = row.org_unit_id
      ? { type: 'department', id: row.org_unit_id }
      : { type: 'campus', id: 'default' };
    roleGrants.push({ roleKey, scope });
  }

  return brandVerifiedActor({
    id: user.id,
    isActive: true,
    hasCampusMembership: true,
    roleGrants,
    delegations: [],
  });
}

/**
 * Server-only effective permission resolver.
 * Fails closed if the actor is null, unverified, inactive, or lacks campus membership.
 */
export function getEffectivePermissions(
  actor: VerifiedActor | null | undefined,
  resourceContext?: ResourceScope | null,
  options?: { now?: Date; ttlMs?: number },
): EffectivePermissionsResult {
  if (!isVerifiedActor(actor) || !actor.isActive || !actor.hasCampusMembership) {
    return { permissions: [], scopes: {}, version: policyVersion };
  }

  const version = currentVersionFor(actor.id);
  const key = cacheKey(actor, resourceContext);
  const now = options?.now ?? new Date();
  const cached = permissionCache.get(key);
  if (cached && cached.version === version && cached.expiresAt > now.getTime()) {
    return cached.result;
  }

  const result = resolveEffectivePermissions(actor, resourceContext, { now, version });
  const ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  if (ttlMs > 0) {
    permissionCache.set(key, {
      expiresAt: now.getTime() + ttlMs,
      version,
      result,
    });
  }
  return result;
}

/**
 * Server-only assertion helper. Throws PermissionDeniedError on any denied,
 * unknown, unverified, or missing-scope check.
 */
export function assertPermission(
  actor: VerifiedActor | null | undefined,
  permission: string,
  resourceContext?: ResourceScope | null,
  options?: { now?: Date },
): void {
  if (!isVerifiedActor(actor) || !actor.isActive || !actor.hasCampusMembership) {
    throw new PermissionDeniedError(permission, resourceContext);
  }
  if (!hasEffectivePermission(actor, permission, resourceContext, { now: options?.now, version: currentVersionFor(actor.id) })) {
    throw new PermissionDeniedError(permission, resourceContext);
  }
}
