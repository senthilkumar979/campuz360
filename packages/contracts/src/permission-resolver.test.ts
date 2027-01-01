import { describe, expect, it } from 'vitest';
import {
  AUT_PERMISSIONS,
  ROLE_PERMISSION_MAP,
  type PermissionActorInput,
} from './permission-catalog';
import {
  hasEffectivePermission,
  resolveEffectivePermissions,
} from './permission-resolver';

const NOW = new Date('2026-06-15T10:00:00.000Z');
const PAST = '2026-06-01T00:00:00.000Z';
const FUTURE = '2026-07-01T00:00:00.000Z';

function makeActor(overrides: Partial<PermissionActorInput> = {}): PermissionActorInput {
  return {
    id: 'user-1',
    isActive: true,
    hasCampusMembership: true,
    roleGrants: [],
    delegations: [],
    ...overrides,
  };
}

describe('AUT-06 permission catalog and resolver', () => {
  it('maps each role deterministically to documented capability codes', () => {
    const scopeForRole: Record<string, { type: 'campus' | 'department' | 'class' | 'self'; id: string }> = {
      user: { type: 'self', id: 'user-1' },
      student: { type: 'self', id: 'user-1' },
      professor: { type: 'self', id: 'user-1' },
      class_incharge: { type: 'class', id: 'class-cs-a' },
      hod: { type: 'department', id: 'dept-cs' },
      dean: { type: 'department', id: 'dept-cs' },
      principal: { type: 'campus', id: 'campus-1' },
      management: { type: 'campus', id: 'campus-1' },
      module_admin: { type: 'campus', id: 'campus-1' },
      campus_admin: { type: 'campus', id: 'campus-1' },
      platform_admin: { type: 'campus', id: 'campus-1' },
    };

    for (const [roleKey, codes] of Object.entries(ROLE_PERMISSION_MAP)) {
      const scope = scopeForRole[roleKey] ?? { type: 'campus', id: 'campus-1' };
      const actor = makeActor({ roleGrants: [{ roleKey, scope }] });
      const resolved = resolveEffectivePermissions(actor, undefined, { now: NOW });
      for (const code of codes) {
        if (scope.type === 'campus' && (code === 'leave.decide.assigned' || code === 'delegation.create')) {
          expect(resolved.permissions).not.toContain(code);
          continue;
        }
        expect(resolved.permissions).toContain(code);
        expect(AUT_PERMISSIONS).toContain(code);
      }
    }
  });

  it('combines multiple role grants additively and respects expiry and revocation', () => {
    const actor = makeActor({
      roleGrants: [
        { roleKey: 'professor', scope: { type: 'department', id: 'dept-cs' } },
        {
          roleKey: 'class_incharge',
          scope: { type: 'class', id: 'class-cs-a' },
          effectiveFrom: PAST,
          expiresAt: FUTURE,
        },
        {
          roleKey: 'hod',
          scope: { type: 'department', id: 'dept-expired' },
          expiresAt: PAST,
        },
        {
          roleKey: 'campus_admin',
          scope: { type: 'campus', id: 'campus-1' },
          revokedAt: PAST,
        },
      ],
    });

    const resolved = resolveEffectivePermissions(actor, undefined, { now: NOW });
    expect(resolved.permissions).toContain('leave.decide.assigned');
    expect(resolved.permissions).toContain('delegation.create');
    expect(resolved.permissions).not.toContain('users.manage');
    expect(resolved.permissions).not.toContain('classes.manage');
  });

  it('scopes a user with roles in two departments and denies a third department', () => {
    const actor = makeActor({
      roleGrants: [
        { roleKey: 'hod', scope: { type: 'department', id: 'dept-cs' } },
        { roleKey: 'dean', scope: { type: 'department', id: 'dept-ece' } },
      ],
    });

    expect(hasEffectivePermission(actor, 'classes.manage', { type: 'department', id: 'dept-cs' }, { now: NOW })).toBe(true);
    expect(hasEffectivePermission(actor, 'departments.manage', { type: 'department', id: 'dept-cs' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(actor, 'departments.manage', { type: 'department', id: 'dept-ece' }, { now: NOW })).toBe(true);
    expect(hasEffectivePermission(actor, 'classes.manage', { type: 'department', id: 'dept-mech' }, { now: NOW })).toBe(false);
  });

  it('grants only explicit delegated task authority and never unrelated permissions', () => {
    const actor = makeActor({
      roleGrants: [{ roleKey: 'professor', scope: { type: 'department', id: 'dept-cs' } }],
      delegations: [
        {
          permissions: ['leave.decide.assigned'],
          scope: { type: 'class', id: 'class-cs-a' },
          effectiveFrom: PAST,
          expiresAt: FUTURE,
        },
      ],
    });

    expect(hasEffectivePermission(actor, 'leave.decide.assigned', { type: 'class', id: 'class-cs-a' }, { now: NOW })).toBe(true);
    expect(hasEffectivePermission(actor, 'leave.decide.assigned', { type: 'class', id: 'class-cs-b' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(actor, 'delegation.create', { type: 'class', id: 'class-cs-a' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(actor, 'classes.manage', { type: 'class', id: 'class-cs-a' }, { now: NOW })).toBe(false);
  });

  it('fails closed for unknown permissions, missing scope, inactive actors, or missing membership', () => {
    const admin = makeActor({
      roleGrants: [{ roleKey: 'platform_admin', scope: { type: 'campus', id: 'campus-1' } }],
    });
    expect(hasEffectivePermission(admin, 'unknown.permission', { type: 'campus', id: 'campus-1' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(admin, 'users.manage', { type: 'campus', id: 'campus-2' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(admin, 'users.manage', { type: 'department', id: 'dept-other', campusId: 'campus-2' }, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(admin, 'users.manage', { type: 'department', id: 'dept-cs', campusId: 'campus-1' }, { now: NOW })).toBe(true);
    expect(hasEffectivePermission(admin, 'users.manage', undefined, { now: NOW })).toBe(false);
    expect(hasEffectivePermission(admin, 'users.manage', { type: 'campus', id: '' }, { now: NOW })).toBe(false);

    const inactive = makeActor({ ...admin, isActive: false });
    expect(resolveEffectivePermissions(inactive, undefined, { now: NOW }).permissions).toEqual([]);

    const noCampus = makeActor({ ...admin, hasCampusMembership: false });
    expect(resolveEffectivePermissions(noCampus, undefined, { now: NOW }).permissions).toEqual([]);
  });

  it('returns sorted deduplicated output and preserves policy version', () => {
    const actor = makeActor({
      roleGrants: [
        { roleKey: 'student', scope: { type: 'self', id: 'user-1' } },
        { roleKey: 'user', scope: { type: 'self', id: 'user-1' } },
      ],
    });

    const result = resolveEffectivePermissions(actor, undefined, { now: NOW, version: 7 });
    expect(result.version).toBe(7);
    expect(result.permissions).toEqual(['leave.read.own', 'leave.submit']);
    expect(result.scopes['leave.submit']).toEqual([{ type: 'self', id: 'user-1' }]);
  });
});
