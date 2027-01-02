export const SCOPE_TYPES = ['campus', 'department', 'class', 'self'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const AUT_PERMISSION_CATALOG = {
  'organisation.manage': {
    description: 'Manage canonical campus and organisational hierarchy.',
    scopeTypes: ['campus'] as const,
  },
  'users.read': {
    description: 'Read user directory and account lifecycle records.',
    scopeTypes: ['campus', 'department'] as const,
  },
  'users.manage': {
    description: 'Invite, activate, suspend, deactivate, and convert user accounts.',
    scopeTypes: ['campus'] as const,
  },
  'roles.assign': {
    description: 'Assign and revoke scoped institutional role grants.',
    scopeTypes: ['campus', 'department'] as const,
  },
  'departments.manage': {
    description: 'Create, update, deactivate, and restore departments.',
    scopeTypes: ['campus', 'department'] as const,
  },
  'classes.manage': {
    description: 'Create, update, and deactivate classes in student-facing departments.',
    scopeTypes: ['campus', 'department'] as const,
  },
  'students.assign': {
    description: 'Assign students to departments and classes.',
    scopeTypes: ['campus', 'department', 'class'] as const,
  },
  'leave.submit': {
    description: 'Submit own leave request.',
    scopeTypes: ['self'] as const,
  },
  'leave.read.own': {
    description: 'Read own leave requests and history.',
    scopeTypes: ['self'] as const,
  },
  'leave.read.scope': {
    description: 'Read leave requests within an authorised scope.',
    scopeTypes: ['campus', 'department', 'class'] as const,
  },
  'leave.decide.assigned': {
    description: 'Approve or reject leave requests explicitly assigned to the actor.',
    scopeTypes: ['department', 'class'] as const,
  },
  'delegation.create': {
    description: 'Create a temporary task-specific delegation during absence.',
    scopeTypes: ['class', 'department'] as const,
  },
  'delegation.manage.scope': {
    description: 'Configure or revoke fallback delegations within a scope.',
    scopeTypes: ['campus', 'department'] as const,
  },
  'reports.read.scope': {
    description: 'Read institutional or scoped reports.',
    scopeTypes: ['campus', 'department', 'class'] as const,
  },
  'security.audit.read': {
    description: 'Read immutable authorisation and security audit events.',
    scopeTypes: ['campus'] as const,
  },
} as const;

export type AutPermissionCode = keyof typeof AUT_PERMISSION_CATALOG;

export const AUT_PERMISSIONS = Object.keys(AUT_PERMISSION_CATALOG) as AutPermissionCode[];

export const AUTH_ROLE_KEYS = [
  'user',
  'module_admin',
  'platform_admin',
  'campus_admin',
  'student',
  'professor',
  'class_incharge',
  'hod',
  'dean',
  'principal',
  'management',
] as const;

export type AuthRoleKey = (typeof AUTH_ROLE_KEYS)[number];

/** Code-governed MVP mapping from role keys (never display labels) to capability codes. */
export const ROLE_PERMISSION_MAP: Readonly<Record<AuthRoleKey, readonly AutPermissionCode[]>> = {
  user: ['leave.submit', 'leave.read.own'],
  student: ['leave.submit', 'leave.read.own'],
  professor: ['leave.submit', 'leave.read.own'],
  class_incharge: [
    'leave.submit',
    'leave.read.own',
    'leave.read.scope',
    'leave.decide.assigned',
    'delegation.create',
    'reports.read.scope',
  ],
  hod: [
    'users.read',
    'classes.manage',
    'students.assign',
    'leave.submit',
    'leave.read.own',
    'leave.read.scope',
    'leave.decide.assigned',
    'delegation.manage.scope',
    'reports.read.scope',
  ],
  dean: [
    'users.read',
    'departments.manage',
    'leave.submit',
    'leave.read.own',
    'leave.read.scope',
    'reports.read.scope',
  ],
  principal: [
    'users.read',
    'leave.read.scope',
    'reports.read.scope',
    'security.audit.read',
  ],
  management: ['reports.read.scope'],
  module_admin: ['users.read', 'reports.read.scope'],
  campus_admin: [
    'organisation.manage',
    'users.read',
    'users.manage',
    'roles.assign',
    'departments.manage',
    'classes.manage',
    'students.assign',
    'leave.read.scope',
    'delegation.manage.scope',
    'reports.read.scope',
    'security.audit.read',
  ],
  platform_admin: [...AUT_PERMISSIONS],
};

export interface ResourceScope {
  type: ScopeType;
  id: string;
  campusId?: string;
}

export interface RoleGrant {
  roleKey: string;
  scope: ResourceScope;
  effectiveFrom?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
}

export interface DelegationGrant {
  permissions: readonly string[];
  scope: ResourceScope;
  effectiveFrom?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
}

export interface PermissionActorInput {
  id: string;
  isActive: boolean;
  hasCampusMembership: boolean;
  roleGrants: readonly RoleGrant[];
  delegations?: readonly DelegationGrant[];
}

export interface EffectivePermissionsResult {
  permissions: AutPermissionCode[];
  scopes: Record<string, ResourceScope[]>;
  version: number;
}

export function isKnownAutPermission(code: string): code is AutPermissionCode {
  return Object.prototype.hasOwnProperty.call(AUT_PERMISSION_CATALOG, code);
}

export function isKnownAuthRole(roleKey: string): roleKey is AuthRoleKey {
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MAP, roleKey);
}
