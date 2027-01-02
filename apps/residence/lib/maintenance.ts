import type { Permission } from '@campuz360/contracts';
import { z } from 'zod';

export const ALLOWED_TICKET_STATUSES = ['open', 'in_progress', 'closed'] as const;
export type MaintenanceTicketStatus = (typeof ALLOWED_TICKET_STATUSES)[number];
export type MaintenanceNextStatus = Exclude<MaintenanceTicketStatus, 'open'>;

export const maintenanceStatusUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['in_progress', 'closed']),
});

export function canManageMaintenance(permissions: readonly Permission[]): boolean {
  return permissions.includes('residence.maintenance') || permissions.includes('residence.admin');
}

export function resolveTicketTransition(
  currentStatus: string,
  nextStatus: string,
): MaintenanceNextStatus | null {
  if (currentStatus === 'open' && (nextStatus === 'in_progress' || nextStatus === 'closed')) {
    return nextStatus;
  }
  if (currentStatus === 'in_progress' && nextStatus === 'closed') {
    return 'closed';
  }
  return null;
}

export function ticketStatusBadgeTone(status: string): 'warn' | 'default' | 'success' {
  if (status === 'closed') return 'success';
  if (status === 'in_progress') return 'default';
  return 'warn';
}
