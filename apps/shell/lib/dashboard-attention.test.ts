import { describe, expect, it } from 'vitest';
import { buildAttentionItems } from './dashboard-attention';

describe('buildAttentionItems', () => {
  it('lists staff queues before personal items', () => {
    const items = buildAttentionItems({
      unread: 2,
      pendingApprovals: 3,
      openMaintenance: 1,
      leave: [{ id: 'r1', date_from: '2026-04-15', date_to: '2026-04-16', reason: 'Workshop', status: 'pending' }],
      registrations: [],
    });
    expect(items.map((item) => item.href)).toEqual([
      '/flow/tasks',
      '/residence/maintenance',
      '/connect/notifications',
      '/flow/requests/r1',
    ]);
  });

  it('returns an empty list when nothing needs attention', () => {
    expect(
      buildAttentionItems({
        unread: 0,
        pendingApprovals: null,
        openMaintenance: null,
        leave: [],
        registrations: [],
      }),
    ).toEqual([]);
  });
});
