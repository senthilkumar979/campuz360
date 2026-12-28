export const SHELL_SIDEBAR_COLLAPSED_KEY = 'campuz360.shell.sidebarCollapsed';

export function readSidebarCollapsed(storage: Pick<Storage, 'getItem'> | null) {
  if (!storage) return false;
  return storage.getItem(SHELL_SIDEBAR_COLLAPSED_KEY) === '1';
}

export function writeSidebarCollapsed(
  storage: Pick<Storage, 'setItem'> | null,
  collapsed: boolean,
) {
  storage?.setItem(SHELL_SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
}
