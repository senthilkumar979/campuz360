export function isShellNavActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function notificationBellLabel(unreadCount: number) {
  if (unreadCount <= 0) return 'Notifications';
  if (unreadCount === 1) return 'Notifications, 1 unread';
  return `Notifications, ${unreadCount} unread`;
}

export function accountInitials(email: string) {
  const local = email.split('@')[0]?.trim() ?? '';
  if (!local) return 'U';
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}
