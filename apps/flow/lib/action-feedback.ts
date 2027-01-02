import { isLeaveType } from './leave-types';

const FLOW_ACTION_ERRORS: Record<string, string> = {
  past_start_date: 'Leave start date cannot be in the past.',
  invalid_dates: 'Please enter valid start and end dates (end date cannot be before start date).',
  invalid_reason: 'Please provide a valid leave reason (10 to 1,000 characters).',
  invalid_input: 'Please enter valid leave dates and a reason with 10 to 1,000 characters.',
  invalid_leave_request: 'Please enter a start date today or later, valid leave dates, and a reason with 10 to 1,000 characters.',
  invalid_leave_type: 'Choose a valid leave type.',
  permission: 'You do not have permission to perform this action.',
  submit: 'The request could not be fully saved. Refresh your list before retrying.',
  event_write: 'Your leave request was saved as pending, but its submission history could not be recorded. Check your list before retrying.',
  decision: 'The decision could not be fully recorded. Refresh the task list before retrying.',
  attachment_empty: 'The selected file is empty.',
  attachment_size: 'Supporting files must be 5 MiB or smaller.',
  attachment_type: 'Choose a PDF, JPEG, PNG, WebP, or GIF file.',
  attachment_spoofed: 'The file contents do not match the selected file type.',
  attachment_upload: 'The supporting file could not be uploaded. Please try again.',
};

interface ValidationIssue {
  path: readonly (string | number)[];
}

export type LeaveValidationErrorCode =
  | 'past_start_date'
  | 'invalid_dates'
  | 'invalid_reason'
  | 'invalid_input'
  | 'invalid_leave_request'
  | 'invalid_leave_type';

export function flowActionErrorMessage(code?: string): string | null {
  if (!code || !Object.prototype.hasOwnProperty.call(FLOW_ACTION_ERRORS, code)) return null;
  return FLOW_ACTION_ERRORS[code] ?? null;
}

export function leaveRequestModalOpenState(
  currentOpen: boolean,
  errorCode?: string,
  success = false,
): boolean {
  if (success) return false;
  return flowActionErrorMessage(errorCode) ? true : currentOpen;
}

export function leaveValidationErrorCode(
  issues: readonly ValidationIssue[],
): LeaveValidationErrorCode {
  const hasDateIssue = issues.some((issue) =>
    issue.path.some((part) => part === 'dateFrom' || part === 'dateTo'),
  );
  const hasReasonIssue = issues.some((issue) => issue.path.includes('reason'));

  if (hasDateIssue && hasReasonIssue) return 'invalid_input';
  if (hasDateIssue) return 'invalid_dates';
  if (hasReasonIssue) return 'invalid_reason';
  return 'invalid_input';
}

export function leaveRequestFeedbackCode({
  issues,
  dateFrom,
  dateTo,
  reason,
  leaveType,
  today,
}: {
  issues: readonly ValidationIssue[] | null;
  dateFrom: unknown;
  dateTo: unknown;
  reason: unknown;
  leaveType: unknown;
  today: string;
}): LeaveValidationErrorCode | null {
  if (!isLeaveType(leaveType)) return 'invalid_leave_type';

  const parsedCode = issues ? leaveValidationErrorCode(issues) : null;
  const validStart = isValidLeaveDate(dateFrom);
  const validEnd = isValidLeaveDate(dateTo);
  const validReason = typeof reason === 'string' && isValidLeaveReason(reason);
  const isPastStart = validStart && dateFrom < today;
  const isInvalidRange = validStart && validEnd && dateTo < dateFrom;

  if (isPastStart && (parsedCode || !validEnd || isInvalidRange || !validReason)) {
    return 'invalid_leave_request';
  }
  if (isPastStart) return 'past_start_date';
  if (isInvalidRange) return 'invalid_dates';
  if (parsedCode) return parsedCode;
  if (!validStart || !validEnd) return 'invalid_dates';
  if (!validReason) return 'invalid_reason';
  return null;
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidLeaveDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function isValidLeaveReason(value: string): boolean {
  const length = value.trim().length;
  return length >= 10 && length <= 1000;
}
