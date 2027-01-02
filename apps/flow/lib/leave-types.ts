export const LEAVE_TYPE_OPTIONS = [
  { value: 'medical', label: 'Medical Leave' },
  { value: 'casual', label: 'Casual Leave' },
  { value: 'personal', label: 'Personal Leave' },
  { value: 'on_duty', label: 'On-Duty Leave' },
] as const;

export type LeaveType = (typeof LEAVE_TYPE_OPTIONS)[number]['value'];

export function isLeaveType(value: unknown): value is LeaveType {
  return LEAVE_TYPE_OPTIONS.some((option) => option.value === value);
}

export function leaveTypeLabel(value: unknown): string {
  return LEAVE_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? 'Leave request';
}
