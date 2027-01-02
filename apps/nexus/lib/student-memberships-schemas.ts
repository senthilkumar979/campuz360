import { z } from 'zod';
import { ACADEMIC_YEAR_REGEX } from './classes-schemas';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const studentPlacementSchema = z.object({
  studentProfileId: z.string().uuid('Select a valid student.'),
  departmentId: z.string().uuid('Select a valid student-facing department.'),
  classId: z.string().uuid('Select a valid class.'),
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX, 'Use format YYYY-YY (e.g. 2026-27).'),
  validFrom: z.string().trim().regex(DATE_REGEX, 'Use date format YYYY-MM-DD.'),
  reason: z.string().trim().max(300, 'Reason must be 300 characters or fewer.').optional().transform((v) => v || null),
});

export type StudentPlacementInput = z.infer<typeof studentPlacementSchema>;

export interface PlacementClassRef {
  id: string;
  departmentId: string;
  departmentCode: string;
  code: string;
  academicYear: string;
  hasStudents: boolean;
  isActive: boolean;
}

export interface PlacementStudentRef {
  id: string;
  email: string | null;
  displayName: string;
  isActive: boolean;
}

export interface BulkPreviewRow {
  rowNumber: number;
  studentEmail: string;
  departmentCode: string;
  classCode: string;
  academicYear: string;
  validFrom: string;
  reason: string;
  status: 'valid' | 'invalid';
  errors: string[];
  resolved?: StudentPlacementInput;
}

export function parseBulkCsv(raw: string): Array<Record<string, string>> {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const header = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
  const hasHeader = header.includes('student_email') || header.includes('email');
  const dataLines = hasHeader ? lines.slice(1) : lines;
  return dataLines.map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    if (hasHeader) {
      const record: Record<string, string> = {};
      header.forEach((key, idx) => { record[key] = cols[idx] ?? ''; });
      return record;
    }
    return { student_email: cols[0] ?? '', department_code: cols[1] ?? '', class_code: cols[2] ?? '', academic_year: cols[3] ?? '', valid_from: cols[4] ?? '', reason: cols[5] ?? '' };
  });
}

export function validateBulkPlacementCsv(
  raw: string,
  students: PlacementStudentRef[],
  classes: PlacementClassRef[],
  defaultDate: string,
): { rows: BulkPreviewRow[]; validPayloads: StudentPlacementInput[]; invalidCount: number } {
  const parsed = parseBulkCsv(raw);
  const studentByEmail = new Map(students.filter((s) => s.email).map((s) => [s.email!.toLowerCase(), s]));
  const seenKeys = new Set<string>();
  const rows: BulkPreviewRow[] = [];
  const validPayloads: StudentPlacementInput[] = [];

  parsed.forEach((item, index) => {
    const studentEmail = (item.student_email ?? item.email ?? '').trim();
    const departmentCode = (item.department_code ?? item.department ?? '').trim().toUpperCase();
    const classCode = (item.class_code ?? item.class ?? '').trim().toUpperCase();
    const academicYear = (item.academic_year ?? item.year ?? '').trim();
    const validFrom = (item.valid_from ?? '').trim() || defaultDate;
    const reason = (item.reason ?? item.transfer_reason ?? '').trim();
    const errors: string[] = [];

    const student = studentByEmail.get(studentEmail.toLowerCase());
    if (!studentEmail) errors.push('Missing student email.');
    else if (!student) errors.push('Student not found in your campus.');
    else if (!student.isActive) errors.push('Student account is suspended.');

    if (!ACADEMIC_YEAR_REGEX.test(academicYear)) errors.push('Academic year must match YYYY-YY.');
    if (!DATE_REGEX.test(validFrom)) errors.push('Effective date must match YYYY-MM-DD.');

    const matchedClass = classes.find(
      (c) => c.code.toUpperCase() === classCode && c.academicYear === academicYear,
    );
    if (!classCode || !matchedClass) errors.push('Class code not found for this academic year.');
    else {
      if (!matchedClass.hasStudents) errors.push('Department is not student-facing.');
      if (!matchedClass.isActive) errors.push('Class or department is inactive.');
      if (departmentCode && matchedClass.departmentCode.toUpperCase() !== departmentCode) {
        errors.push(`Class ${classCode} does not belong to department ${departmentCode}.`);
      }
    }

    if (student && ACADEMIC_YEAR_REGEX.test(academicYear)) {
      const dupKey = `${student.id}:${academicYear}`;
      if (seenKeys.has(dupKey)) errors.push('Duplicate row for student and academic year.');
      seenKeys.add(dupKey);
    }

    const resolved =
      errors.length === 0 && student && matchedClass
        ? {
            studentProfileId: student.id,
            departmentId: matchedClass.departmentId,
            classId: matchedClass.id,
            academicYear,
            validFrom,
            reason: reason || null,
          }
        : undefined;
    if (resolved) validPayloads.push(resolved);
    rows.push({
      rowNumber: index + 1, studentEmail, departmentCode, classCode, academicYear, validFrom, reason,
      status: errors.length === 0 ? 'valid' : 'invalid', errors, resolved,
    });
  });

  return { rows, validPayloads, invalidCount: rows.filter((r) => r.status === 'invalid').length };
}

export const PLACEMENT_ERROR_MESSAGES = {
  invalid_input: 'Check the student, department, class, academic year, and effective date.',
  dept_class_mismatch: 'The selected class does not belong to the selected department.',
  non_student_department: 'Only student-facing departments can receive student memberships.',
  already_assigned: 'The student already has an active membership for this class/academic year.',
  transfer_reason_required: 'Provide a transfer reason when moving a student to another class.',
  permission_denied: 'You are not authorised to assign students in this department.',
  inactive_target: 'Active memberships require an active student, department, and class.',
  bulk_invalid: 'Fix all invalid rows before committing the bulk batch.',
  no_campus: 'Your account is not assigned to an active campus yet.',
  action_failed: 'Could not save student placement. Please try again.',
} as const;

export const PLACEMENT_SUCCESS_MESSAGES = {
  assigned: 'Student class membership saved.',
  bulk_committed: 'Bulk student placements committed atomically.',
} as const;

export type PlacementErrorCode = keyof typeof PLACEMENT_ERROR_MESSAGES;
export type PlacementSuccessCode = keyof typeof PLACEMENT_SUCCESS_MESSAGES;

export function getPlacementMessage(error?: string, success?: string): { message: string | null; tone: 'error' | 'success' } {
  if (error && error in PLACEMENT_ERROR_MESSAGES) return { message: PLACEMENT_ERROR_MESSAGES[error as PlacementErrorCode], tone: 'error' };
  if (success && success in PLACEMENT_SUCCESS_MESSAGES) return { message: PLACEMENT_SUCCESS_MESSAGES[success as PlacementSuccessCode], tone: 'success' };
  return { message: null, tone: 'success' };
}
