import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { createClient } from '@campuz360/auth/server';
import { getActiveFlowApproverIds, notifyFlowApprovers } from './notify-approvers';

type FlowSupabaseClient = Awaited<ReturnType<typeof createClient>>;

interface MockTableResult {
  data: Record<string, unknown>[] | null;
  error: { code: string; message: string } | null;
}

function makeSupabase(
  tables: Partial<Record<'permissions' | 'role_permissions' | 'user_roles' | 'profiles', MockTableResult>>,
  rpcImpl?: (fn: string, args: Record<string, unknown>) => Promise<{ error: { code: string; message: string } | null }>,
) {
  const rpc = vi.fn(rpcImpl ?? (async () => ({ error: null })));
  const from = vi.fn((table: 'permissions' | 'role_permissions' | 'user_roles' | 'profiles') => {
    const result = tables[table] ?? { data: [], error: null };
    const builder = {
      select: vi.fn(),
      in: vi.fn(),
      eq: vi.fn(),
    };
    builder.select.mockReturnValue(builder);
    builder.in.mockImplementation(() => (table === 'profiles' ? builder : Promise.resolve(result)));
    builder.eq.mockResolvedValue(result);
    return builder;
  });
  return { client: { from, rpc } as unknown as FlowSupabaseClient, from, rpc };
}

const activeApproverTables = {
  permissions: { data: [{ id: 'perm-approve' }, { id: 'perm-admin' }], error: null },
  role_permissions: { data: [{ role_id: 'role-approver' }, { role_id: 'role-admin' }], error: null },
  user_roles: {
    data: [
      { user_id: 'approver-1' },
      { user_id: 'approver-1' },
      { user_id: 'admin-1' },
      { user_id: 'student-1' },
    ],
    error: null,
  },
  profiles: { data: [{ id: 'approver-1' }, { id: 'admin-1' }], error: null },
};

describe('getActiveFlowApproverIds', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('returns distinct active approver and admin ids excluding the requester', async () => {
    const { client } = makeSupabase(activeApproverTables);
    const ids = await getActiveFlowApproverIds(client, 'student-1');
    expect(ids).toEqual(['approver-1', 'admin-1']);
  });

  it('returns empty array and logs when a lookup query fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = makeSupabase({
      ...activeApproverTables,
      user_roles: { data: null, error: { code: '42501', message: 'permission denied' } },
    });
    const ids = await getActiveFlowApproverIds(client, 'student-1');
    expect(ids).toEqual([]);
    expect(errorSpy).toHaveBeenCalledWith('[flow:submit] approver lookup failed', {
      step: 'user_roles',
      code: '42501',
      message: 'permission denied',
    });
  });

  it('returns empty array when no matching active approvers exist', async () => {
    const { client } = makeSupabase({
      ...activeApproverTables,
      profiles: { data: [], error: null },
    });
    expect(await getActiveFlowApproverIds(client, 'student-1')).toEqual([]);
  });
});

describe('notifyFlowApprovers', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('notifies each unique active approver via create_notification linking to /flow/tasks', async () => {
    const { client, rpc } = makeSupabase(activeApproverTables);
    await notifyFlowApprovers(client, 'student-1');
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith('create_notification', {
      p_user_id: 'approver-1',
      p_title: 'New leave request pending approval',
      p_message: 'A student submitted a leave request awaiting advisor review.',
      p_link: '/flow/tasks',
      p_category: 'workflow',
    });
    expect(rpc).toHaveBeenCalledWith('create_notification', {
      p_user_id: 'admin-1',
      p_title: 'New leave request pending approval',
      p_message: 'A student submitted a leave request awaiting advisor review.',
      p_link: '/flow/tasks',
      p_category: 'workflow',
    });
  });

  it('continues notifying remaining approvers when one RPC call fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client, rpc } = makeSupabase(activeApproverTables, async (_fn, args) =>
      args.p_user_id === 'approver-1'
        ? { error: { code: 'P0001', message: 'failed' } }
        : { error: null },
    );
    await notifyFlowApprovers(client, 'student-1');
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledWith('[flow:submit] approver notification failed', {
      code: 'P0001',
      message: 'failed',
    });
  });
});
