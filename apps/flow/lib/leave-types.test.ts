import { describe, expect, it } from 'vitest';
import { isLeaveType, LEAVE_TYPE_OPTIONS, leaveTypeLabel } from './leave-types';

describe('leave type options', () => {
  it('accepts only configured leave type values', () => {
    expect(LEAVE_TYPE_OPTIONS.map((option) => option.value)).toEqual([
      'medical',
      'casual',
      'personal',
      'on_duty',
    ]);
    expect(isLeaveType('medical')).toBe(true);
    expect(isLeaveType('on_duty')).toBe(true);
    expect(isLeaveType('leave')).toBe(false);
    expect(isLeaveType('Medical')).toBe(false);
    expect(isLeaveType(null)).toBe(false);
  });

  it('formats labels without exposing unknown stored values', () => {
    expect(leaveTypeLabel('medical')).toBe('Medical Leave');
    expect(leaveTypeLabel('casual')).toBe('Casual Leave');
    expect(leaveTypeLabel('personal')).toBe('Personal Leave');
    expect(leaveTypeLabel('on_duty')).toBe('On-Duty Leave');
    expect(leaveTypeLabel('legacy-private-value')).toBe('Leave request');
  });
});
