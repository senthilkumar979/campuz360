import {
  AUT_PERMISSION_CATALOG,
  ROLE_PERMISSION_MAP,
  isKnownAutPermission,
  isKnownAuthRole,
  type AutPermissionCode,
  type EffectivePermissionsResult,
  type PermissionActorInput,
  type ResourceScope,
} from './permission-catalog';

const SCOPE_KEY = (scope: ResourceScope) => `${scope.type}:${scope.id}`;

function isGrantActive(
  grant: { effectiveFrom?: string | null; expiresAt?: string | null; revokedAt?: string | null },
  nowMs: number,
): boolean {
  if (grant.revokedAt) return false;
  if (grant.effectiveFrom) {
    const start = Date.parse(grant.effectiveFrom);
    if (Number.isNaN(start) || start > nowMs) return false;
  }
  if (grant.expiresAt) {
    const end = Date.parse(grant.expiresAt);
    if (Number.isNaN(end) || end <= nowMs) return false;
  }
  return true;
}

function isValidScope(scope: ResourceScope | null | undefined): scope is ResourceScope {
  return Boolean(scope && scope.type && scope.id && scope.id.trim().length > 0);
}

function isScopeAllowedForPermission(code: AutPermissionCode, scope: ResourceScope): boolean {
  const allowed: readonly string[] = AUT_PERMISSION_CATALOG[code].scopeTypes;
  return allowed.includes(scope.type);
}

function scopeMatchesTarget(granted: ResourceScope, target: ResourceScope, actorId: string): boolean {
  if (granted.type === 'campus') {
    if (target.type === 'campus') return granted.id === target.id;
    return target.campusId !== undefined && target.campusId === granted.id;
  }
  if (granted.type === 'self') return target.type === 'self' && target.id === actorId;
  return granted.type === target.type && granted.id === target.id;
}

function emptyResult(version: number): EffectivePermissionsResult {
  return { permissions: [], scopes: {}, version };
}

function recordScope(
  scopeMap: Map<AutPermissionCode, Map<string, ResourceScope>>,
  code: AutPermissionCode,
  scope: ResourceScope,
) {
  let bucket = scopeMap.get(code);
  if (!bucket) {
    bucket = new Map<string, ResourceScope>();
    scopeMap.set(code, bucket);
  }
  bucket.set(SCOPE_KEY(scope), scope);
}

/**
 * Deterministic, fail-closed permission resolver.
 * Never compares display labels and never grants wildcard access.
 */
export function resolveEffectivePermissions(
  actor: PermissionActorInput | null | undefined,
  resourceContext?: ResourceScope | null,
  options?: { now?: Date; version?: number },
): EffectivePermissionsResult {
  const version = options?.version ?? 1;
  if (!actor || !actor.id || !actor.isActive || !actor.hasCampusMembership) {
    return emptyResult(version);
  }
  if (resourceContext !== undefined && resourceContext !== null && !isValidScope(resourceContext)) {
    return emptyResult(version);
  }

  const nowMs = (options?.now ?? new Date()).getTime();
  const scopeMap = new Map<AutPermissionCode, Map<string, ResourceScope>>();

  for (const grant of actor.roleGrants) {
    if (!isKnownAuthRole(grant.roleKey)) continue;
    if (!isValidScope(grant.scope)) continue;
    if (!isGrantActive(grant, nowMs)) continue;
    if (resourceContext && !scopeMatchesTarget(grant.scope, resourceContext, actor.id)) continue;

    for (const code of ROLE_PERMISSION_MAP[grant.roleKey]) {
      const effectiveScope: ResourceScope =
        code === 'leave.submit' || code === 'leave.read.own'
          ? { type: 'self', id: actor.id }
          : grant.scope;
      if (resourceContext && !scopeMatchesTarget(effectiveScope, resourceContext, actor.id)) continue;
      if (!isScopeAllowedForPermission(code, effectiveScope)) continue;
      recordScope(scopeMap, code, effectiveScope);
    }
  }

  // Delegations apply strictly to their explicit task-specific codes and scope.
  for (const delegation of actor.delegations ?? []) {
    if (!isValidScope(delegation.scope)) continue;
    if (!isGrantActive(delegation, nowMs)) continue;
    if (resourceContext && !scopeMatchesTarget(delegation.scope, resourceContext, actor.id)) continue;

    for (const rawCode of delegation.permissions) {
      if (!isKnownAutPermission(rawCode)) continue;
      if (!isScopeAllowedForPermission(rawCode, delegation.scope)) continue;
      recordScope(scopeMap, rawCode, delegation.scope);
    }
  }

  const permissions = [...scopeMap.keys()].sort();
  const scopes: Record<string, ResourceScope[]> = {};
  for (const code of permissions) {
    scopes[code] = [...(scopeMap.get(code)?.values() ?? [])].sort((a, b) =>
      SCOPE_KEY(a).localeCompare(SCOPE_KEY(b)),
    );
  }

  return { permissions, scopes, version };
}

/** Fail-closed check for a single capability code against an optional resource scope. */
export function hasEffectivePermission(
  actor: PermissionActorInput | null | undefined,
  permission: string,
  resourceContext?: ResourceScope | null,
  options?: { now?: Date; version?: number },
): boolean {
  if (!isKnownAutPermission(permission)) return false;
  if (!resourceContext || !isValidScope(resourceContext)) return false;
  const resolved = resolveEffectivePermissions(actor, resourceContext, options);
  return resolved.permissions.includes(permission);
}
