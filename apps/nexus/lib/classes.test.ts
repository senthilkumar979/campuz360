import { describe, expect, it } from 'vitest';
import { classCreateSchema, classInchargeSchema, parseClassFilters } from './classes-schemas';
import { nexusNav } from './nav';

const DEPT_CSE = '22222222-2222-4222-8222-222222222222';
const CLASS_A = '33333333-3333-4333-8333-333333333333';
const TEACHER_ID = '44444444-4444-4444-8444-444444444444';

describe('classes schemas and filters', () => {
  it('normalizes valid class code and optional section with YYYY-YY academic year', () => {
    const parsed = classCreateSchema.parse({
      departmentId: DEPT_CSE,
      code: 'cse-a',
      name: 'B.E. CSE Year 1',
      academicYear: '2026-27',
      section: 'a',
    });
    expect(parsed.code).toBe('CSE-A');
    expect(parsed.section).toBe('A');
    expect(parsed.academicYear).toBe('2026-27');

    const noSection = classCreateSchema.parse({
      departmentId: DEPT_CSE,
      code: 'CSE-B',
      name: 'B.E. CSE Year 1 B',
      academicYear: '2026-27',
    });
    expect(noSection.section).toBeNull();
  });

  it('rejects YYYY-YYYY and invalid academic year formats plus non-UUID department IDs', () => {
    expect(
      classCreateSchema.safeParse({
        departmentId: 'not-a-uuid',
        code: 'CSE-A',
        name: 'CSE A',
        academicYear: '2026-27',
      }).success,
    ).toBe(false);

    expect(
      classCreateSchema.safeParse({
        departmentId: DEPT_CSE,
        code: 'CSE-A',
        name: 'CSE A',
        academicYear: '2026-2027',
      }).success,
    ).toBe(false);

    expect(
      classCreateSchema.safeParse({
        departmentId: DEPT_CSE,
        code: 'CSE-A',
        name: 'CSE A',
        academicYear: '2026/27',
      }).success,
    ).toBe(false);
  });

  it('validates class incharge assignment input as UUIDs', () => {
    expect(classInchargeSchema.safeParse({ classId: CLASS_A, userId: TEACHER_ID }).success).toBe(true);
    expect(classInchargeSchema.safeParse({ classId: CLASS_A, userId: 'bad' }).success).toBe(false);
  });

  it('parses department, YYYY-YY academic year, and status filters safely', () => {
    expect(parseClassFilters({ departmentId: DEPT_CSE, academicYear: '2026-27', status: 'inactive' })).toEqual({
      departmentId: DEPT_CSE,
      academicYear: '2026-27',
      status: 'inactive',
    });
    expect(parseClassFilters({ departmentId: 'invalid', academicYear: '2026-2027', status: 'deleted' })).toEqual({
      departmentId: null,
      academicYear: null,
      status: 'all',
    });
  });

  it('shows Classes link only to org managers or active primary HoDs', () => {
    const hodWithoutDept = nexusNav(['classes.manage']);
    expect(hodWithoutDept.some((i) => i.href === '/nexus/organisation/classes')).toBe(false);

    const builderHodWithoutRoleGrant = nexusNav(['nexus.access'], false, true);
    expect(builderHodWithoutRoleGrant.some((i) => i.href === '/nexus/organisation/classes')).toBe(true);
    expect(builderHodWithoutRoleGrant.some((i) => i.href === '/nexus/organisation/builder')).toBe(false);
    expect(builderHodWithoutRoleGrant.some((i) => i.href === '/nexus/organisation/people')).toBe(false);

    const regularNav = nexusNav(['nexus.access']);
    expect(regularNav.some((i) => i.href === '/nexus/organisation/classes')).toBe(false);

    const adminNav = nexusNav(['organisation.manage']);
    expect(adminNav.some((i) => i.href === '/nexus/organisation/classes')).toBe(true);
    expect(adminNav.some((i) => i.href === '/nexus/organisation/builder')).toBe(true);
  });
});
