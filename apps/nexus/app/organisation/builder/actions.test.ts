import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  revalidatePath: vi.fn(),
  requireOrganisationManager: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/organisation-queries', () => ({ requireOrganisationManager: mocks.requireOrganisationManager }));
vi.mock('@campuz360/auth/server', () => ({ createClient: mocks.createClient }));

import {
  assignPrimaryHodAction,
  createDepartmentAction,
  saveNodePositionAction,
  saveReportingParentAction,
  setDepartmentStatusAction,
  updateDepartmentAction,
} from './actions';

const CAMPUS = { id: '11111111-1111-4111-8111-111111111111', code: 'MAIN', name: 'Main Campus' };
const ACTOR_ID = '99999999-9999-4999-8999-999999999999';
const DEPT_A = '22222222-2222-4222-8222-222222222222';
const DEPT_B = '33333333-3333-4333-8333-333333333333';
const TARGET_USER = '44444444-4444-4444-8444-444444444444';

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('organisation builder server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOrganisationManager.mockResolvedValue({ userId: ACTOR_ID, campus: CAMPUS });
  });

  it('blocks unauthorised actors before calling the database', async () => {
    mocks.requireOrganisationManager.mockRejectedValueOnce(new Error('REDIRECT:/'));
    await expect(createDepartmentAction(makeForm({ code: 'CSE', name: 'Computer Science' }))).rejects.toThrow('REDIRECT:/');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('creates a department atomically via RPC without forwarding spoofed campus_id/actor_id', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: DEPT_A, error: null });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(
      createDepartmentAction(
        makeForm({ code: 'pat', name: 'Placement & Training', departmentType: 'administrative', parentType: 'principal', campus_id: 'spoofed', actor_id: 'spoofed' }),
      ),
    ).rejects.toThrow(/REDIRECT:\/organisation\/builder\?success=department_created&flash=/);

    expect(rpc).toHaveBeenCalledWith('create_department_with_edge', {
      p_code: 'PAT',
      p_name: 'Placement & Training',
      p_description: '',
      p_department_type: 'administrative',
      p_has_students: false,
      p_parent_type: 'principal',
      p_parent_department_id: null,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/organisation/people');
  });

  it('maps duplicate department code/name (23505) from atomic RPC', async () => {
    mocks.createClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '23505', message: 'departments_campus_code_uidx' } }),
    });
    await expect(
      createDepartmentAction(makeForm({ code: 'PAT', name: 'Placement', departmentType: 'administrative', parentType: 'principal' })),
    ).rejects.toThrow(/REDIRECT:\/organisation\/builder\?error=duplicate_department&flash=/);
  });

  it('updates department details and audit atomically via security-definer RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: DEPT_A, error: null });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(
      updateDepartmentAction(
        makeForm({ departmentId: DEPT_A, code: 'lib', name: 'Central Library', description: 'Main library', departmentType: 'support' }),
      ),
    ).rejects.toThrow(/REDIRECT:\/organisation\/builder\?success=department_updated&flash=/);
    expect(rpc).toHaveBeenCalledWith('update_department', {
      p_department_id: DEPT_A,
      p_code: 'LIB',
      p_name: 'Central Library',
      p_description: 'Main library',
      p_department_type: 'support',
      p_has_students: false,
    });
  });

  it('updates reporting parent atomically and surfaces cycle errors (23514)', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '23514', message: 'Reporting hierarchy cycle detected.' } });
    mocks.createClient.mockResolvedValue({ rpc });
    await expect(
      saveReportingParentAction(makeForm({ departmentId: DEPT_A, parentType: 'department', parentDepartmentId: DEPT_B })),
    ).rejects.toThrow(/REDIRECT:\/organisation\/builder\?error=reporting_cycle&flash=/);
    expect(rpc).toHaveBeenCalledWith('update_department_reporting_parent', {
      p_department_id: DEPT_A,
      p_parent_type: 'department',
      p_parent_department_id: DEPT_B,
    });
  });

  it('assigns primary HoD atomically and maps cross-campus (23503) and conflict (23505) errors', async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { code: '23503', message: 'User does not belong to this campus.' } })
      .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'department_active_primary_hod_uidx' } });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(assignPrimaryHodAction(makeForm({ departmentId: DEPT_A, userId: TARGET_USER }))).rejects.toThrow(/REDIRECT:\/organisation\/builder\?error=cross_campus_user&flash=/);
    await expect(assignPrimaryHodAction(makeForm({ departmentId: DEPT_A, userId: TARGET_USER }))).rejects.toThrow(/REDIRECT:\/organisation\/builder\?error=hod_conflict&flash=/);
    expect(rpc).toHaveBeenCalledWith('assign_department_primary_hod', { p_department_id: DEPT_A, p_user_id: TARGET_USER });
  });

  it('soft-deactivates departments and audits atomically via RPC, mapping P0002 errors', async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: DEPT_A, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: 'P0002', message: 'Department not found in campus.' } });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(setDepartmentStatusAction(makeForm({ departmentId: DEPT_A, status: 'inactive' }))).rejects.toThrow(
      /REDIRECT:\/organisation\/builder\?success=department_deactivated&flash=/,
    );
    expect(rpc).toHaveBeenCalledWith('set_department_status', { p_department_id: DEPT_A, p_status: 'inactive' });

    await expect(setDepartmentStatusAction(makeForm({ departmentId: DEPT_A, status: 'inactive' }))).rejects.toThrow(
      /REDIRECT:\/organisation\/builder\?error=department_not_found&flash=/,
    );
  });

  it('throws when persisting node position fails in Supabase', async () => {
    mocks.createClient.mockResolvedValue({
      from: () => ({ upsert: async () => ({ error: { message: 'db write failed' } }) }),
    });
    await expect(saveNodePositionAction(makeForm({ nodeKey: `dept:${DEPT_A}`, x: '120', y: '80' }))).rejects.toThrow(
      'Failed to save node position: db write failed',
    );
  });
});
