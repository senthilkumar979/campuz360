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
): ModuleNavItem[] {
  const isAdmin = permissions.includes('nexus.admin');
  const canAudit = isAdmin || permissions.includes('nexus.audit');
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
    ...(isAdmin
      ? [
          { href: '/nexus/admin/roles', label: 'Roles' },
          { href: '/nexus/admin/orgs', label: 'Orgs' },
        ]
      : []),
    ...(canAudit ? [{ href: '/nexus/admin/audit', label: 'Audit' }] : []),
  ];
}
