import { z } from 'zod';
import { DEPARTMENT_STATUSES, type DepartmentStatus } from './organisation-schemas';

export const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{2}$/;

const classCodeSchema = z
  .string()
  .trim()
  .min(2, 'Class code must be at least 2 characters.')
  .max(24, 'Class code must be 24 characters or fewer.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Class code may only contain letters, numbers, hyphens, and underscores.')
  .transform((value) => value.toUpperCase());

const classNameSchema = z
  .string()
  .trim()
  .min(2, 'Class name must be at least 2 characters.')
  .max(120, 'Class name must be 120 characters or fewer.');

const academicYearSchema = z
  .string()
  .trim()
  .regex(ACADEMIC_YEAR_REGEX, 'Use academic year format YYYY-YY (e.g. 2026-27).');

const sectionSchema = z
  .string()
  .trim()
  .max(24, 'Section must be 24 characters or fewer.')
  .optional()
  .transform((value) => (value ? value.toUpperCase() : null));

export const classCreateSchema = z.object({
  departmentId: z.string().uuid('Select a valid student-facing department.'),
  code: classCodeSchema,
  name: classNameSchema,
  academicYear: academicYearSchema,
  section: sectionSchema,
});

export const classUpdateSchema = z.object({
  classId: z.string().uuid('Invalid class ID.'),
  code: classCodeSchema,
  name: classNameSchema,
  academicYear: academicYearSchema,
  section: sectionSchema,
});

export const classStatusSchema = z.object({
  classId: z.string().uuid('Invalid class ID.'),
  status: z.enum(DEPARTMENT_STATUSES),
});

export const classInchargeSchema = z.object({
  classId: z.string().uuid('Invalid class ID.'),
  userId: z.string().uuid('Select an eligible Professor or HoD.'),
});

export interface ClassFilters {
  departmentId: string | null;
  academicYear: string | null;
  status: 'all' | DepartmentStatus;
}

const uuidCheck = z.string().uuid();

export function parseClassFilters(params: {
  departmentId?: string | string[];
  academicYear?: string | string[];
  status?: string | string[];
}): ClassFilters {
  const rawDept = Array.isArray(params.departmentId) ? params.departmentId[0] : params.departmentId;
  const rawYear = Array.isArray(params.academicYear) ? params.academicYear[0] : params.academicYear;
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;

  const trimmedDept = rawDept?.trim() ?? '';
  const trimmedYear = rawYear?.trim() ?? '';
  return {
    departmentId: uuidCheck.safeParse(trimmedDept).success ? trimmedDept : null,
    academicYear: trimmedYear && ACADEMIC_YEAR_REGEX.test(trimmedYear) ? trimmedYear : null,
    status: rawStatus === 'active' || rawStatus === 'inactive' ? rawStatus : 'all',
  };
}

export const CLASS_ERROR_MESSAGES = {
  invalid_input: 'Please check the class details and try again.',
  duplicate_class: 'A class with that code already exists in this department and academic year.',
  non_student_department: 'Classes can only be created in student-facing departments.',
  ineligible_teacher: 'Only active same-campus users with a Professor or HoD role can be assigned as Class Incharge.',
  class_not_found: 'The selected class was not found in your authorised scope.',
  permission_denied: 'You do not have permission to manage classes in this department.',
  no_campus: 'Your account is not assigned to an active campus yet.',
  action_failed: 'Could not save the class change. Please try again.',
} as const;

export const CLASS_SUCCESS_MESSAGES = {
  class_created: 'Class created.',
  class_updated: 'Class details saved.',
  class_deactivated: 'Class deactivated. Linked student and history records were preserved.',
  class_restored: 'Class restored to active status.',
  incharge_assigned: 'Class Incharge assignment saved for this class.',
} as const;

export type ClassErrorCode = keyof typeof CLASS_ERROR_MESSAGES;
export type ClassSuccessCode = keyof typeof CLASS_SUCCESS_MESSAGES;

export function getClassErrorMessage(code?: string): string | null {
  if (!code || !(code in CLASS_ERROR_MESSAGES)) return null;
  return CLASS_ERROR_MESSAGES[code as ClassErrorCode];
}

export function getClassSuccessMessage(code?: string): string | null {
  if (!code || !(code in CLASS_SUCCESS_MESSAGES)) return null;
  return CLASS_SUCCESS_MESSAGES[code as ClassSuccessCode];
}
