import { describe, expect, it } from 'vitest';
import {
  canManageMaintenance,
  maintenanceStatusUpdateSchema,
  resolveTicketTransition,
  ticketStatusBadgeTone,
} from './maintenance';

describe('canManageMaintenance', () => {
  it('returns false for empty or resident-only permissions', () => {
    expect(canManageMaintenance([])).toBe(false);
    expect(canManageMaintenance(['residence.access', 'nexus.access', 'flow.admin'])).toBe(false);
  });

  it('returns true for residence.maintenance or residence.admin', () => {
    expect(canManageMaintenance(['residence.access', 'residence.maintenance'])).toBe(true);
    expect(canManageMaintenance(['residence.admin'])).toBe(true);
  });
});

describe('resolveTicketTransition', () => {
  it('allows open to in_progress or closed, and in_progress to closed', () => {
    expect(resolveTicketTransition('open', 'in_progress')).toBe('in_progress');
    expect(resolveTicketTransition('open', 'closed')).toBe('closed');
    expect(resolveTicketTransition('in_progress', 'closed')).toBe('closed');
  });

  it('rejects reverting, repeating, or closing already-closed tickets', () => {
    expect(resolveTicketTransition('in_progress', 'in_progress')).toBeNull();
    expect(resolveTicketTransition('in_progress', 'open')).toBeNull();
    expect(resolveTicketTransition('closed', 'in_progress')).toBeNull();
    expect(resolveTicketTransition('closed', 'closed')).toBeNull();
    expect(resolveTicketTransition('unknown', 'closed')).toBeNull();
  });
});

describe('maintenanceStatusUpdateSchema', () => {
  it('accepts valid uuid and target status', () => {
    expect(
      maintenanceStatusUpdateSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'in_progress',
      }).success,
    ).toBe(true);
    expect(
      maintenanceStatusUpdateSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'closed',
      }).success,
    ).toBe(true);
  });

  it('rejects invalid uuid or disallowed status values', () => {
    expect(maintenanceStatusUpdateSchema.safeParse({ id: 'bad-id', status: 'closed' }).success).toBe(false);
    expect(
      maintenanceStatusUpdateSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'open',
      }).success,
    ).toBe(false);
  });
});

describe('ticketStatusBadgeTone', () => {
  it('maps statuses to existing badge tones', () => {
    expect(ticketStatusBadgeTone('open')).toBe('warn');
    expect(ticketStatusBadgeTone('in_progress')).toBe('default');
    expect(ticketStatusBadgeTone('closed')).toBe('success');
  });
});
