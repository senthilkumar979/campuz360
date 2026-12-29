import { describe, expect, it } from 'vitest';
import {
  flowActionErrorMessage,
  isValidLeaveDate,
  isValidLeaveReason,
  leaveRequestFeedbackCode,
  leaveRequestModalOpenState,
  leaveValidationErrorCode,
  todayIsoDate,
} from './action-feedback';
import { leaveRequestSchema } from '@campuz360/contracts';

function requestErrorCode(input: {
  dateFrom: string;
  dateTo: string;
  reason: string;
  today: string;
  leaveType?: unknown;
}) {
  const normalizedReason = input.reason.trim();
  const parsed = leaveRequestSchema.safeParse({
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    reason: normalizedReason,
  });
  return leaveRequestFeedbackCode({
    issues: parsed.success ? null : parsed.error.issues,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    reason: normalizedReason,
    leaveType: input.leaveType ?? 'casual',
    today: input.today,
  });
}

describe('Flow action feedback', () => {
  it('maps validation codes to clear field-specific messages', () => {
    expect(flowActionErrorMessage('past_start_date')).toBe('Leave start date cannot be in the past.');
    expect(flowActionErrorMessage('invalid_reason')).toContain('10 to 1,000 characters');
    expect(flowActionErrorMessage('invalid_leave_type')).toContain('valid leave type');
    expect(flowActionErrorMessage('invalid_dates')).toContain('valid start and end dates');
    expect(flowActionErrorMessage('invalid_input')).toContain('valid leave dates');
    expect(flowActionErrorMessage('decision')).toContain('decision could not be fully recorded');
    expect(flowActionErrorMessage('event_write')).toContain('saved as pending');
  });

  it('maps validation issue paths without exposing issue details', () => {
    expect(leaveValidationErrorCode([{ path: ['reason'] }])).toBe('invalid_reason');
    expect(leaveValidationErrorCode([{ path: ['dateTo'] }])).toBe('invalid_dates');
    expect(leaveValidationErrorCode([{ path: ['reason'] }, { path: ['dateFrom'] }])).toBe('invalid_input');
    expect(leaveValidationErrorCode([{ path: [] }])).toBe('invalid_input');
  });

  it('keeps the modal open for feedback and closes it only on success', () => {
    expect(leaveRequestModalOpenState(false, 'invalid_reason')).toBe(true);
    expect(leaveRequestModalOpenState(true)).toBe(true);
    expect(leaveRequestModalOpenState(true, 'past_start_date', true)).toBe(false);
  });

  it('does not expose arbitrary query values', () => {
    expect(flowActionErrorMessage('database detail')).toBeNull();
    expect(flowActionErrorMessage('toString')).toBeNull();
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidLeaveDate('2026-02-28')).toBe(true);
    expect(isValidLeaveDate('2026-02-30')).toBe(false);
    expect(isValidLeaveDate('2026-2-03')).toBe(false);
  });

  it('requires a leave reason with at least 10 non-padding characters', () => {
    expect(isValidLeaveReason('123456789')).toBe(false);
    expect(isValidLeaveReason('1234567890')).toBe(true);
    expect(isValidLeaveReason('    123456789    ')).toBe(false);
    expect(isValidLeaveReason('x'.repeat(1000))).toBe(true);
    expect(isValidLeaveReason('x'.repeat(1001))).toBe(false);
    expect(requestErrorCode({
      dateFrom: '2026-12-29',
      dateTo: '2026-12-30',
      reason: '123456789',
      today: '2026-12-28',
    })).toBe('invalid_reason');
  });

  it('rejects a past start date using calendar-date comparison', () => {
    expect(requestErrorCode({
      dateFrom: '2026-12-27',
      dateTo: '2026-12-29',
      reason: 'Valid leave reason',
      today: '2026-12-28',
    })).toBe('past_start_date');
    expect(todayIsoDate(new Date(2026, 11, 28, 0, 15))).toBe('2026-12-28');
  });

  it('accepts a valid request with today or a future start date', () => {
    expect(requestErrorCode({
      dateFrom: '2026-12-28',
      dateTo: '2026-12-30',
      reason: 'Valid leave reason',
      today: '2026-12-28',
    })).toBeNull();
  });

  it('maps end-before-start and combined validation failures', () => {
    expect(requestErrorCode({
      dateFrom: '2026-12-30',
      dateTo: '2026-12-29',
      reason: 'Valid leave reason',
      today: '2026-12-28',
    })).toBe('invalid_dates');
    expect(requestErrorCode({
      dateFrom: '2026-12-27',
      dateTo: '2026-12-29',
      reason: 'Too short',
      today: '2026-12-28',
    })).toBe('invalid_leave_request');
  });

  it('requires a leave type from the allowlist', () => {
    expect(requestErrorCode({
      dateFrom: '2026-12-29',
      dateTo: '2026-12-30',
      reason: 'Valid leave reason',
      leaveType: '',
      today: '2026-12-28',
    })).toBe('invalid_leave_type');
    expect(requestErrorCode({
      dateFrom: '2026-12-29',
      dateTo: '2026-12-30',
      reason: 'Valid leave reason',
      leaveType: 'unlisted',
      today: '2026-12-28',
    })).toBe('invalid_leave_type');
  });
});
