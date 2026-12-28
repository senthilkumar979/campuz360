export interface ModuleNavItem {
  href: string;
  label: string;
}

export function flowNav(canApprove: boolean): ModuleNavItem[] {
  return [
    { href: '/flow', label: 'My requests' },
    ...(canApprove ? [{ href: '/flow/tasks', label: 'My tasks' }] : []),
  ];
}
