import { describe, expect, it } from 'vitest';
import {
  formatAssignmentScope,
  formatModuleScope,
  groupAssignmentsByUser,
  type RoleAssignmentRow,
} from './roles';

const ORG_UUID = '11111111-2222-3333-4444-555555555555';

describe('formatModuleScope', () => {
  it('resolves known module keys to display names', () => {
    expect(formatModuleScope('flow')).toBe('Flow');
    expect(formatModuleScope('PULSE')).toBe('Pulse');
  });

  it('returns null for empty values and hides UUIDs', () => {
    expect(formatModuleScope(null)).toBeNull();
    expect(formatModuleScope('   ')).toBeNull();
    expect(formatModuleScope(ORG_UUID)).toBe('Scoped module');
  });

  it('preserves custom non-UUID scope labels', () => {
    expect(formatModuleScope('library')).toBe('library');
  });
});

describe('formatAssignmentScope', () => {
  it('distinguishes unscoped, module-scoped, org-scoped, and combined scopes', () => {
    expect(formatAssignmentScope(null, null, null)).toBe('Global');
    expect(formatAssignmentScope('flow', null, null)).toBe('Flow');
    expect(formatAssignmentScope(null, ORG_UUID, 'Engineering')).toBe('Engineering');
    expect(formatAssignmentScope('connect', ORG_UUID, 'Admissions')).toBe('Connect · Admissions');
  });

  it('never leaks raw org_unit_id UUID when org unit name is missing', () => {
    const label = formatAssignmentScope(null, ORG_UUID, null);
    expect(label).toBe('Organization unit');
    expect(label).not.toContain(ORG_UUID);
  });
});

describe('groupAssignmentsByUser', () => {
  it('keeps distinct scoped assignments separate and sorted', () => {
    const rows: RoleAssignmentRow[] = [
      {
        id: 'ur-3',
        user_id: 'u-1',
        module_scope: 'flow',
        org_unit_id: ORG_UUID,
        roles: { key: 'module_admin', name: 'Module Admin' },
        org_units: { name: 'Engineering' },
      },
      {
        id: 'ur-1',
        user_id: 'u-1',
        module_scope: null,
        org_unit_id: null,
        roles: { key: 'user', name: 'User' },
        org_units: null,
      },
      {
        id: 'ur-2',
        user_id: 'u-1',
        module_scope: 'connect',
        org_unit_id: null,
        roles: [{ key: 'module_admin', name: 'Module Admin' }],
        org_units: null,
      },
      {
        id: 'ur-4',
        user_id: 'u-2',
        module_scope: null,
        org_unit_id: null,
        roles: { key: 'platform_admin', name: 'Platform Admin' },
        org_units: null,
      },
    ];

    const grouped = groupAssignmentsByUser(rows);
    expect(grouped.get('u-1')).toEqual([
      {
        id: 'ur-2',
        roleKey: 'module_admin',
        roleName: 'Module Admin',
        scopeLabel: 'Connect',
        isScoped: true,
      },
      {
        id: 'ur-3',
        roleKey: 'module_admin',
        roleName: 'Module Admin',
        scopeLabel: 'Flow · Engineering',
        isScoped: true,
      },
      {
        id: 'ur-1',
        roleKey: 'user',
        roleName: 'User',
        scopeLabel: 'Global',
        isScoped: false,
      },
    ]);
    expect(grouped.get('u-2')).toEqual([
      {
        id: 'ur-4',
        roleKey: 'platform_admin',
        roleName: 'Platform Admin',
        scopeLabel: 'Global',
        isScoped: false,
      },
    ]);
  });
});
