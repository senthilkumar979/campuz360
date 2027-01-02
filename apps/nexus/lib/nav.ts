export interface ModuleNavItem {
  href: string;
  label: string;
}

export const NEXUS_BASE_NAV: ModuleNavItem[] = [
  { href: '/nexus', label: 'Dashboard' },
  { href: '/nexus/profile', label: 'Profile' },
  { href: '/nexus/directory', label: 'Directory' },
];

export function nexusNav(
  permissions: string[],
  canManageOrganisation = false,
  hasActiveHodDepartment = false,
  adminCapabilities: string[] = [],
): ModuleNavItem[] {
  const canManageAdmins = adminCapabilities.includes('manage_admins');
  const canViewRoles = canManageAdmins || adminCapabilities.includes('assign_roles');
  const canManageOrgAdmin = adminCapabilities.includes('manage_organisation');
  const canAudit = canManageAdmins || adminCapabilities.includes('view_security_audit');
  const canManageOrg = canManageOrganisation || permissions.includes('organisation.manage');
  const canManageClasses = canManageOrg || hasActiveHodDepartment;

  return [
    ...NEXUS_BASE_NAV,
    ...(canManageOrg
      ? [
          { href: '/nexus/organisation/builder', label: 'Organisation' },
          { href: '/nexus/organisation/people', label: 'Reporting' },
        ]
      : []),
    ...(canManageClasses
      ? [
          { href: '/nexus/organisation/classes', label: 'Classes' },
          { href: '/nexus/organisation/students', label: 'Students' },
        ]
      : []),
    ...(canViewRoles ? [{ href: '/nexus/admin/roles', label: 'Roles' }] : []),
    ...(canManageOrgAdmin ? [{ href: '/nexus/admin/orgs', label: 'Orgs' }] : []),
    ...(canManageAdmins ? [{ href: '/nexus/admin/administrators', label: 'Administrators' }] : []),
    ...(canAudit ? [{ href: '/nexus/admin/audit', label: 'Audit' }] : []),
  ];
}
