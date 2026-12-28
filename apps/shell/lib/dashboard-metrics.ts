import type { Permission } from '@campuz360/contracts';
import type { HomeMetric } from '../components/HomeMetrics';

export function buildHomeMetrics(input: {
  permissions: readonly Permission[];
  unread: number;
  pendingApprovals: number | null;
  openLeave: number;
  registrations: number;
  openMaintenance: number | null;
}): HomeMetric[] {
  const metrics: HomeMetric[] = [];
  if (input.pendingApprovals !== null) {
    metrics.push({
      label: 'Pending approvals',
      value: input.pendingApprovals,
      hint: 'Open Flow tasks',
      href: '/flow/tasks',
      accent: '#0095c7',
    });
  }
  if (input.permissions.includes('connect.access')) {
    metrics.push({
      label: 'Unread notifications',
      value: input.unread,
      hint: 'Open Connect inbox',
      href: '/connect/notifications',
      accent: '#33c2f1',
    });
  }
  if (input.permissions.includes('flow.access')) {
    metrics.push({
      label: 'Open leave',
      value: input.openLeave,
      hint: 'Requests still in review',
      href: '/flow',
      accent: '#0095c7',
    });
  }
  if (input.permissions.includes('pulse.access')) {
    metrics.push({
      label: 'My upcoming events',
      value: input.registrations,
      hint: 'Registered or waitlisted',
      href: '/pulse',
      accent: '#0369a1',
    });
  }
  if (input.openMaintenance !== null) {
    metrics.push({
      label: 'Open maintenance',
      value: input.openMaintenance,
      hint: 'Residence staff queue',
      href: '/residence/maintenance',
      accent: '#0284c7',
    });
  }
  return metrics;
}
