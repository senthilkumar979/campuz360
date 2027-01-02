import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  revalidatePath: vi.fn(),
  requireClassManagerScope: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/classes-queries', () => ({ requireClassManagerScope: mocks.requireClassManagerScope }));
vi.mock('@campuz360/auth/server', () => ({ createClient: mocks.createClient }));

import {
  assignClassInchargeAction,
  createClassAction,
  setClassStatusAction,
  updateClassAction,
} from './actions';

const CAMPUS = { id: '11111111-1111-4111-8111-111111111111', code: 'MAIN', name: 'Main Campus' };
const ACTOR_ID = '99999999-9999-4999-8999-999999999999';
const DEPT_CSE = '22222222-2222-4222-8222-222222222222';
const DEPT_OTHER = '33333333-3333-4333-8333-333333333333';
const CLASS_A = '44444444-4444-4444-8444-444444444444';
const TEACHER_ID = '55555555-5555-4555-8555-555555555555';

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('classes server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireClassManagerScope.mockResolvedValue({
      userId: ACTOR_ID,
      campus: CAMPUS,
      isCampusWide: true,
      allowedDepartmentIds: [],
    });
  });

  it('blocks unauthorised actors before touching the database', async () => {
    mocks.requireClassManagerScope.mockRejectedValueOnce(new Error('REDIRECT:/'));
    await expect(createClassAction(makeForm({ departmentId: DEPT_CSE, code: 'CSE-A', name: 'CSE A', academicYear: '2026-27' }))).rejects.toThrow('REDIRECT:/');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('rejects HoD class creation under a department outside their scope', async () => {
    mocks.requireClassManagerScope.mockResolvedValueOnce({
      userId: ACTOR_ID,
      campus: CAMPUS,
      isCampusWide: false,
      allowedDepartmentIds: [DEPT_CSE],
    });
    await expect(
      createClassAction(makeForm({ departmentId: DEPT_OTHER, code: 'ECE-A', name: 'ECE A', academicYear: '2026-27' })),
    ).rejects.toThrow(/REDIRECT:\/organisation\/classes\?error=permission_denied&flash=/);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('creates a class atomically via RPC and revalidates classes, builder, and people', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: CLASS_A, error: null });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(
      createClassAction(
        makeForm({ departmentId: DEPT_CSE, code: 'cse-a', name: 'B.E. CSE Year 1', academicYear: '2026-27', section: 'a', campus_id: 'spoofed' }),
      ),
    ).rejects.toThrow(/REDIRECT:\/organisation\/classes\?success=class_created&flash=/);

    expect(rpc).toHaveBeenCalledWith('create_class', {
      p_department_id: DEPT_CSE,
      p_code: 'CSE-A',
      p_name: 'B.E. CSE Year 1',
      p_academic_year: '2026-27',
      p_section: 'A',
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/organisation/builder');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/organisation/people');
  });

  it('maps duplicate (23505) and non-student-facing (23514) errors from create_class RPC', async () => {
    mocks.createClient.mockResolvedValue({
      rpc: vi.fn()
        .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'classes_dept_year_code_uidx' } })
        .mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'Classes can only be created in student-facing departments.' } }),
    });
    await expect(createClassAction(makeForm({ departmentId: DEPT_CSE, code: 'CSE-A', name: 'CSE A', academicYear: '2026-27' }))).rejects.toThrow(
      /error=duplicate_class&flash=/,
    );
    await expect(createClassAction(makeForm({ departmentId: DEPT_OTHER, code: 'PAT-A', name: 'PAT A', academicYear: '2026-27' }))).rejects.toThrow(
      /error=non_student_department&flash=/,
    );
  });

  it('updates class details via atomic RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: CLASS_A, error: null });
    mocks.createClient.mockResolvedValue({ rpc });
    await expect(
      updateClassAction(makeForm({ classId: CLASS_A, code: 'cse-b', name: 'CSE Year 1 B', academicYear: '2026-27', section: 'b' })),
    ).rejects.toThrow(/success=class_updated&flash=/);
    expect(rpc).toHaveBeenCalledWith('update_class', {
      p_class_id: CLASS_A,
      p_code: 'CSE-B',
      p_name: 'CSE Year 1 B',
      p_academic_year: '2026-27',
      p_section: 'B',
    });
  });

  it('rejects YYYY-YYYY academic year format before calling the database', async () => {
    await expect(
      createClassAction(makeForm({ departmentId: DEPT_CSE, code: 'CSE-A', name: 'CSE A', academicYear: '2026-2027' })),
    ).rejects.toThrow(/error=invalid_input&flash=/);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('assigns scoped Class Incharge (including idempotent no-op) and rejects ineligible teachers', async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: 'grant-1', error: null })
      .mockResolvedValueOnce({ data: 'grant-1', error: null })
      .mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'Selected user must be an active same-campus Professor or HoD.' } });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(assignClassInchargeAction(makeForm({ classId: CLASS_A, userId: TEACHER_ID }))).rejects.toThrow(
      /success=incharge_assigned&flash=/,
    );
    await expect(assignClassInchargeAction(makeForm({ classId: CLASS_A, userId: TEACHER_ID }))).rejects.toThrow(
      /success=incharge_assigned&flash=/,
    );
    expect(rpc).toHaveBeenCalledWith('assign_class_incharge', { p_class_id: CLASS_A, p_user_id: TEACHER_ID });

    await expect(assignClassInchargeAction(makeForm({ classId: CLASS_A, userId: TEACHER_ID }))).rejects.toThrow(
      /error=ineligible_teacher&flash=/,
    );
  });

  it('soft-deactivates and restores classes without deleting records', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: CLASS_A, error: null });
    mocks.createClient.mockResolvedValue({ rpc });
    await expect(setClassStatusAction(makeForm({ classId: CLASS_A, status: 'inactive' }))).rejects.toThrow(
      /success=class_deactivated&flash=/,
    );
    await expect(setClassStatusAction(makeForm({ classId: CLASS_A, status: 'active' }))).rejects.toThrow(
      /success=class_restored&flash=/,
    );
    expect(rpc).toHaveBeenCalledWith('set_class_status', { p_class_id: CLASS_A, p_status: 'inactive' });
    expect(rpc).toHaveBeenCalledWith('set_class_status', { p_class_id: CLASS_A, p_status: 'active' });
  });
});
