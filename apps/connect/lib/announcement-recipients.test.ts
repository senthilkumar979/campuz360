import { describe, expect, it, vi } from 'vitest';
import type { createClient } from '@campuz360/auth/server';
import { resolveAudienceRecipientIds } from './announcement-recipients';

type Client = Awaited<ReturnType<typeof createClient>>;

function makeRoleRow(userId: string, permissionKeys: string[]) {
  return {
    user_id: userId,
    roles: {
      role_permissions: permissionKeys.map((key) => ({ permissions: { key } })),
    },
  };
}

function createMockSupabase(options: {
  activeIds: string[];
  roleRows?: ReturnType<typeof makeRoleRow>[];
  roleError?: unknown;
}) {
  const inFn = vi.fn().mockResolvedValue({
    data: options.roleRows ?? [],
    error: options.roleError ?? null,
  });
  const limitFn = vi.fn().mockResolvedValue({
    data: options.activeIds.map((id) => ({ id })),
  });
  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select: () => ({ eq: () => ({ limit: limitFn }) }) };
    if (table === 'user_roles') return { select: () => ({ in: inFn }) };
    throw new Error(`Unexpected table: ${table}`);
  });
  return { client: { from } as unknown as Client, from, inFn };
}

describe('resolveAudienceRecipientIds', () => {
  it('returns all active users for audience=all without querying user_roles', async () => {
    const mock = createMockSupabase({ activeIds: ['student-1', 'staff-1', 'admin-1'] });
    const recipients = await resolveAudienceRecipientIds(mock.client, 'all', 'staff-1');
    expect(recipients).toEqual(['student-1', 'staff-1', 'admin-1']);
    expect(mock.from).toHaveBeenCalledWith('profiles');
    expect(mock.from).not.toHaveBeenCalledWith('user_roles');
  });

  it('filters staff-only notifications away from plain students', async () => {
    const mock = createMockSupabase({
      activeIds: ['student-1', 'staff-1', 'admin-1', 'author-1'],
      roleRows: [
        makeRoleRow('student-1', ['connect.access', 'flow.leave.submit']),
        makeRoleRow('staff-1', ['flow.leave.approve']),
        makeRoleRow('admin-1', ['connect.admin']),
        makeRoleRow('author-1', ['connect.access']),
      ],
    });
    const recipients = await resolveAudienceRecipientIds(mock.client, 'staff', 'author-1');
    expect(recipients).toEqual(['staff-1', 'admin-1', 'author-1']);
  });

  it('filters student-only notifications away from staff-only users while keeping author and admin', async () => {
    const mock = createMockSupabase({
      activeIds: ['student-1', 'staff-1', 'admin-1', 'author-1'],
      roleRows: [
        makeRoleRow('student-1', ['flow.leave.submit']),
        makeRoleRow('staff-1', ['flow.leave.approve']),
        makeRoleRow('admin-1', ['connect.admin']),
        makeRoleRow('author-1', ['connect.announce']),
      ],
    });
    const recipients = await resolveAudienceRecipientIds(mock.client, 'students', 'author-1');
    expect(recipients).toEqual(['student-1', 'admin-1', 'author-1']);
  });

  it('fails closed to author only when role lookup fails for scoped announcements', async () => {
    const mock = createMockSupabase({
      activeIds: ['student-1', 'author-1'],
      roleError: new Error('db failure'),
    });
    const recipients = await resolveAudienceRecipientIds(mock.client, 'staff', 'author-1');
    expect(recipients).toEqual(['author-1']);
  });
});
