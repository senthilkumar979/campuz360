import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  revalidatePath: vi.fn(),
  requireStudentPlacementScope: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/student-memberships-queries', () => ({ requireStudentPlacementScope: mocks.requireStudentPlacementScope }));
vi.mock('@campuz360/auth/server', () => ({ createClient: mocks.createClient }));

import { assignOrTransferStudentAction, commitBulkPlacementAction } from './actions';

const CAMPUS = { id: '11111111-1111-4111-8111-111111111111', code: 'MAIN', name: 'Main Campus' };
const ACTOR = '99999999-9999-4999-8999-999999999999';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const DEPT_CSE = '33333333-3333-4333-8333-333333333333';
const DEPT_OTHER = '44444444-4444-4444-8444-444444444444';
const CLASS_A = '55555555-5555-4555-8555-555555555555';

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('student placement server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStudentPlacementScope.mockResolvedValue({
      userId: ACTOR,
      campus: CAMPUS,
      isCampusWide: true,
      allowedDepartmentIds: [],
    });
  });

  it('blocks unauthorised actors before calling Supabase', async () => {
    mocks.requireStudentPlacementScope.mockRejectedValueOnce(new Error('REDIRECT:/'));
    await expect(
      assignOrTransferStudentAction(makeForm({ studentProfileId: STUDENT, departmentId: DEPT_CSE, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02' })),
    ).rejects.toThrow('REDIRECT:/');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('blocks HoD from assigning students outside their department scope', async () => {
    mocks.requireStudentPlacementScope.mockResolvedValueOnce({
      userId: ACTOR,
      campus: CAMPUS,
      isCampusWide: false,
      allowedDepartmentIds: [DEPT_CSE],
    });
    await expect(
      assignOrTransferStudentAction(makeForm({ studentProfileId: STUDENT, departmentId: DEPT_OTHER, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02' })),
    ).rejects.toThrow(/error=permission_denied/);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('assigns/transfers via atomic RPC and revalidates students and profile', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'm-1', error: null });
    mocks.createClient.mockResolvedValue({ rpc });

    await expect(
      assignOrTransferStudentAction(
        makeForm({ studentProfileId: STUDENT, departmentId: DEPT_CSE, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02', reason: 'Transfer to A' }),
      ),
    ).rejects.toThrow(/success=assigned/);

    expect(rpc).toHaveBeenCalledWith('assign_or_transfer_student_class', {
      p_student_profile_id: STUDENT,
      p_department_id: DEPT_CSE,
      p_class_id: CLASS_A,
      p_academic_year: '2026-27',
      p_valid_from: '2027-01-02',
      p_transfer_reason: 'Transfer to A',
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/organisation/students');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/profile');
  });

  it('maps DB mismatch, non-student dept, overlap, and missing transfer reason errors', async () => {
    mocks.createClient.mockResolvedValue({
      rpc: vi.fn()
        .mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'Selected class does not belong to the selected department.' } })
        .mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'Students can only be assigned to student-facing departments.' } })
        .mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'student_class_memberships_active_uidx' } })
        .mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'Transfer reason is required when transferring a student.' } }),
    });
    const fd = makeForm({ studentProfileId: STUDENT, departmentId: DEPT_CSE, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02' });
    await expect(assignOrTransferStudentAction(fd)).rejects.toThrow(/error=dept_class_mismatch/);
    await expect(assignOrTransferStudentAction(fd)).rejects.toThrow(/error=non_student_department/);
    await expect(assignOrTransferStudentAction(fd)).rejects.toThrow(/error=already_assigned/);
    await expect(assignOrTransferStudentAction(fd)).rejects.toThrow(/error=transfer_reason_required/);
  });

  it('rejects malformed bulk payloads and commits valid batches atomically', async () => {
    await expect(commitBulkPlacementAction(makeForm({ payload: 'not-json' }))).rejects.toThrow(/error=bulk_invalid/);
    expect(mocks.createClient).not.toHaveBeenCalled();

    const rpc = vi.fn().mockResolvedValue({ data: 1, error: null });
    mocks.createClient.mockResolvedValue({ rpc });
    const payload = JSON.stringify([
      { studentProfileId: STUDENT, departmentId: DEPT_CSE, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02', reason: 'Batch' },
    ]);
    await expect(commitBulkPlacementAction(makeForm({ payload }))).rejects.toThrow(/success=bulk_committed/);
    expect(rpc).toHaveBeenCalledWith('bulk_assign_student_classes', {
      p_rows: [{ studentProfileId: STUDENT, departmentId: DEPT_CSE, classId: CLASS_A, academicYear: '2026-27', validFrom: '2027-01-02', reason: 'Batch' }],
    });
  });
});
