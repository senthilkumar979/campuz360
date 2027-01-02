import { describe, expect, it } from 'vitest';
import {
  getPlacementMessage,
  studentPlacementSchema,
  validateBulkPlacementCsv,
  type PlacementClassRef,
  type PlacementStudentRef,
} from './student-memberships-schemas';

const STUDENT_A: PlacementStudentRef = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'asha@campus.edu',
  displayName: 'Asha',
  isActive: true,
};
const STUDENT_SUSPENDED: PlacementStudentRef = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'old@campus.edu',
  displayName: 'Old',
  isActive: false,
};
const DEPT_CSE = '33333333-3333-4333-8333-333333333333';
const DEPT_ADMIN = '44444444-4444-4444-8444-444444444444';
const CLASS_CSE_A: PlacementClassRef = {
  id: '55555555-5555-4555-8555-555555555555',
  departmentId: DEPT_CSE,
  departmentCode: 'CSE',
  code: 'CSE-A',
  academicYear: '2026-27',
  hasStudents: true,
  isActive: true,
};
const CLASS_ADMIN: PlacementClassRef = {
  id: '66666666-6666-4666-8666-666666666666',
  departmentId: DEPT_ADMIN,
  departmentCode: 'ADM',
  code: 'ADM-1',
  academicYear: '2026-27',
  hasStudents: false,
  isActive: true,
};

describe('student placement validation', () => {
  it('accepts valid placement input and trims empty reason to null', () => {
    const parsed = studentPlacementSchema.safeParse({
      studentProfileId: STUDENT_A.id,
      departmentId: DEPT_CSE,
      classId: CLASS_CSE_A.id,
      academicYear: '2026-27',
      validFrom: '2027-01-02',
      reason: '   ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.reason).toBeNull();
  });

  it('rejects invalid academic year and date formats', () => {
    expect(
      studentPlacementSchema.safeParse({
        studentProfileId: STUDENT_A.id,
        departmentId: DEPT_CSE,
        classId: CLASS_CSE_A.id,
        academicYear: '2026-2027',
        validFrom: '02-01-2027',
      }).success,
    ).toBe(false);
  });

  it('previews valid CSV rows and resolves department from class', () => {
    const csv = [
      'student_email,department_code,class_code,academic_year,valid_from,reason',
      'asha@campus.edu,CSE,CSE-A,2026-27,2027-01-02,Initial',
    ].join('\n');
    const result = validateBulkPlacementCsv(csv, [STUDENT_A], [CLASS_CSE_A], '2027-01-02');
    expect(result.invalidCount).toBe(0);
    expect(result.validPayloads).toHaveLength(1);
    expect(result.validPayloads[0]?.departmentId).toBe(DEPT_CSE);
  });

  it('reports row-level errors for mismatch, non-student-facing dept, suspended student, and duplicates', () => {
    const csv = [
      'student_email,department_code,class_code,academic_year,valid_from,reason',
      'asha@campus.edu,ECE,CSE-A,2026-27,2027-01-02,Mismatch',
      'asha@campus.edu,ADM,ADM-1,2026-27,2027-01-02,NonStudent',
      'old@campus.edu,CSE,CSE-A,2026-27,2027-01-02,Suspended',
    ].join('\n');
    const result = validateBulkPlacementCsv(
      csv,
      [STUDENT_A, STUDENT_SUSPENDED],
      [CLASS_CSE_A, CLASS_ADMIN],
      '2027-01-02',
    );
    expect(result.invalidCount).toBe(3);
    expect(result.validPayloads).toHaveLength(0);
    expect(result.rows[0]?.errors.join(' ')).toMatch(/does not belong to department ECE/);
    expect(result.rows[1]?.errors.join(' ')).toMatch(/not student-facing|Duplicate row/);
    expect(result.rows[2]?.errors.join(' ')).toMatch(/suspended/);
  });

  it('maps placement feedback messages cleanly', () => {
    expect(getPlacementMessage('dept_class_mismatch').tone).toBe('error');
    expect(getPlacementMessage(undefined, 'bulk_committed').tone).toBe('success');
    expect(getPlacementMessage('unknown').message).toBeNull();
  });
});
