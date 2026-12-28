import type { DashboardLeave } from './dashboard-leave';
import { leaveStatusLabel } from './dashboard-leave';
import type { DashboardEvent } from './dashboard-pulse';

export interface AttentionItem {
  id: string;
  title: string;
  detail: string;
  href: string;
}

export function buildAttentionItems(input: {
  unread: number;
  pendingApprovals: number | null;
  openMaintenance: number | null;
  leave: DashboardLeave[];
  registrations: DashboardEvent[];
}): AttentionItem[] {
  const items: AttentionItem[] = [];
  if (input.pendingApprovals && input.pendingApprovals > 0) {
    items.push({
      id: 'approvals',
      title: `${input.pendingApprovals} leave request${input.pendingApprovals === 1 ? '' : 's'} waiting`,
      detail: 'Review the Flow approval queue',
      href: '/flow/tasks',
    });
  }
  if (input.openMaintenance && input.openMaintenance > 0) {
    items.push({
      id: 'maintenance',
      title: `${input.openMaintenance} open maintenance ticket${input.openMaintenance === 1 ? '' : 's'}`,
      detail: 'Residence staff queue',
      href: '/residence/maintenance',
    });
  }
  if (input.unread > 0) {
    items.push({
      id: 'inbox',
      title: `${input.unread} unread notification${input.unread === 1 ? '' : 's'}`,
      detail: 'Open the Connect inbox',
      href: '/connect/notifications',
    });
  }
  for (const request of input.leave) {
    items.push({
      id: `leave-${request.id}`,
      title: request.reason,
      detail: leaveStatusLabel(request.status),
      href: `/flow/requests/${request.id}`,
    });
  }
  for (const event of input.registrations.filter((item) => item.registration === 'waitlisted')) {
    items.push({
      id: `waitlist-${event.id}`,
      title: event.title,
      detail: 'You are on the waiting list',
      href: `/pulse/events/${event.id}`,
    });
  }
  return items.slice(0, 6);
}
