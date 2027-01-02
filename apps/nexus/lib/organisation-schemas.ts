import { z } from 'zod';

export const DEPARTMENT_TYPES = ['academic', 'administrative', 'support'] as const;
export type DepartmentType = (typeof DEPARTMENT_TYPES)[number];

export const DEPARTMENT_STATUSES = ['active', 'inactive'] as const;
export type DepartmentStatus = (typeof DEPARTMENT_STATUSES)[number];

export const REPORTING_PARENT_TYPES = ['principal', 'dean', 'department'] as const;
export type ReportingParentType = (typeof REPORTING_PARENT_TYPES)[number];

export const LEADERSHIP_ROLES = ['hod', 'dean', 'principal'] as const;
export type LeadershipRole = (typeof LEADERSHIP_ROLES)[number];

const departmentCodeSchema = z
  .string()
  .trim()
  .min(2, 'Department code must be at least 2 characters.')
  .max(20, 'Department code must be 20 characters or fewer.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, and underscores.')
  .transform((value) => value.toUpperCase());

const departmentNameSchema = z
  .string()
  .trim()
  .min(2, 'Department name must be at least 2 characters.')
  .max(120, 'Department name must be 120 characters or fewer.');

const departmentDescriptionSchema = z
  .string()
  .trim()
  .max(400, 'Description must be 400 characters or fewer.')
  .default('');

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || z.string().uuid().safeParse(value).success, {
    message: 'Selected department ID is invalid.',
  });

export const departmentCreateSchema = z.object({
  code: departmentCodeSchema,
  name: departmentNameSchema,
  description: departmentDescriptionSchema,
  departmentType: z.enum(DEPARTMENT_TYPES),
  hasStudents: z.boolean(),
  parentType: z.enum(REPORTING_PARENT_TYPES).default('principal'),
  parentDepartmentId: optionalUuidSchema,
}).refine(
  (val) =>
    (val.parentType === 'department' && val.parentDepartmentId !== null) ||
    (val.parentType !== 'department' && val.parentDepartmentId === null),
  { message: 'Choose a parent department when reporting to a department.' },
);

export const departmentUpdateSchema = z.object({
  departmentId: z.string().uuid('Invalid department ID.'),
  code: departmentCodeSchema,
  name: departmentNameSchema,
  description: departmentDescriptionSchema,
  departmentType: z.enum(DEPARTMENT_TYPES),
  hasStudents: z.boolean(),
});

export const departmentStatusSchema = z.object({
  departmentId: z.string().uuid('Invalid department ID.'),
  status: z.enum(DEPARTMENT_STATUSES),
});

export const reportingEdgeSchema = z
  .object({
    departmentId: z.string().uuid('Invalid department ID.'),
    parentType: z.enum(REPORTING_PARENT_TYPES),
    parentDepartmentId: optionalUuidSchema,
  })
  .refine(
    (val) =>
      (val.parentType === 'department' && val.parentDepartmentId !== null) ||
      (val.parentType !== 'department' && val.parentDepartmentId === null),
    { message: 'Choose a parent department when reporting to a department.' },
  )
  .refine((val) => val.parentDepartmentId !== val.departmentId, {
    message: 'A department cannot report to itself.',
  });

export const hodAssignmentSchema = z.object({
  departmentId: z.string().uuid('Invalid department ID.'),
  userId: z.string().uuid('Select a valid campus user.'),
  roleKey: z.enum(LEADERSHIP_ROLES).default('hod'),
});

export const nodePositionSchema = z.object({
  nodeKey: z.string().trim().min(1).max(120),
  x: z.number().finite().min(-2000).max(6000),
  y: z.number().finite().min(-2000).max(6000),
});

export const ORG_BUILDER_ERROR_MESSAGES = {
  invalid_input: 'Please check the entered department details and try again.',
  invalid_parent: 'Select a valid active parent in the same campus.',
  duplicate_department: 'A department with that code or name already exists in this campus.',
  department_not_found: 'The selected department was not found in your campus.',
  reporting_cycle: 'That reporting link would create a cycle in the hierarchy.',
  inactive_parent: 'A department cannot report to an inactive department.',
  hod_conflict: 'Another active primary HoD was assigned concurrently. Please refresh and retry.',
  cross_campus_user: 'The selected user does not belong to this campus.',
  no_campus: 'Your account is not assigned to an active campus yet.',
  permission_denied: 'You do not have permission to manage the campus organisation.',
  audit_failed: 'The change could not be recorded in the audit log. Please try again.',
  action_failed: 'Could not save the organisation change. Please try again.',
} as const;

export const ORG_BUILDER_SUCCESS_MESSAGES = {
  department_created: 'Department created and linked in the hierarchy.',
  department_updated: 'Department details saved.',
  department_deactivated: 'Department deactivated. Historical records were preserved.',
  department_restored: 'Department restored to active status.',
  reporting_updated: 'Reporting relationship updated.',
  hod_assigned: 'Primary HoD assignment saved.',
  position_saved: 'Node position saved.',
} as const;

export type OrgBuilderErrorCode = keyof typeof ORG_BUILDER_ERROR_MESSAGES;
export type OrgBuilderSuccessCode = keyof typeof ORG_BUILDER_SUCCESS_MESSAGES;

export function formatOrganisationLabel(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function getOrgBuilderErrorMessage(code?: string): string | null {
  if (!code || !(code in ORG_BUILDER_ERROR_MESSAGES)) return null;
  return ORG_BUILDER_ERROR_MESSAGES[code as OrgBuilderErrorCode];
}

export function getOrgBuilderSuccessMessage(code?: string): string | null {
  if (!code || !(code in ORG_BUILDER_SUCCESS_MESSAGES)) return null;
  return ORG_BUILDER_SUCCESS_MESSAGES[code as OrgBuilderSuccessCode];
}
