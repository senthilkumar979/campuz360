'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { submitLeaveAction } from '../app/actions';
import { leaveRequestFeedbackCode, todayIsoDate } from '../lib/action-feedback';
import { isLeaveType } from '../lib/leave-types';
import { LeaveRequestFormFields } from './LeaveRequestFormFields';

interface LeaveRequestFormProps {
  errorCode?: string;
  success: boolean;
  resetKey: number;
  onCancel: () => void;
}

export function LeaveRequestForm({
  errorCode,
  success,
  resetKey,
  onCancel,
}: LeaveRequestFormProps) {
  const [feedbackCode, setFeedbackCode] = useState(errorCode);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reason, setReason] = useState('');
  const [leaveType, setLeaveType] = useState('');
  const previousResetKey = useRef(resetKey);
  const clearForm = useCallback(() => {
    setDateFrom('');
    setDateTo('');
    setReason('');
    setLeaveType('');
  }, []);

  useEffect(() => {
    setFeedbackCode(success ? undefined : errorCode);
    if (success) clearForm();
  }, [clearForm, errorCode, success]);

  useEffect(() => {
    if (previousResetKey.current === resetKey) return;
    previousResetKey.current = resetKey;
    setFeedbackCode(undefined);
    clearForm();
  }, [clearForm, resetKey]);

  const clearValidationFeedbackIfFixed = (
    nextDateFrom: string,
    nextDateTo: string,
    nextReason: string,
    nextLeaveType: string,
  ) => {
    if (feedbackCode === 'invalid_leave_type' && isLeaveType(nextLeaveType)) {
      setFeedbackCode(undefined);
      return;
    }
    if (
      !feedbackCode ||
      ![
        'past_start_date',
        'invalid_dates',
        'invalid_reason',
        'invalid_input',
        'invalid_leave_request',
        'invalid_leave_type',
      ].includes(feedbackCode)
    ) {
      return;
    }

    const remainingError = leaveRequestFeedbackCode({
      issues: null,
      dateFrom: nextDateFrom,
      dateTo: nextDateTo,
      reason: nextReason,
      leaveType: nextLeaveType,
      today: todayIsoDate(),
    });
    if (!remainingError) setFeedbackCode(undefined);
  };

  return (
    <form action={submitLeaveAction} className="grid gap-3 md:grid-cols-2">
      <LeaveRequestFormFields
        feedbackCode={feedbackCode}
        leaveType={leaveType}
        dateFrom={dateFrom}
        dateTo={dateTo}
        reason={reason}
        onLeaveTypeChange={(value) => {
          setLeaveType(value);
          clearValidationFeedbackIfFixed(dateFrom, dateTo, reason, value);
        }}
        onDateFromChange={(value) => {
          setDateFrom(value);
          clearValidationFeedbackIfFixed(value, dateTo, reason, leaveType);
        }}
        onDateToChange={(value) => {
          setDateTo(value);
          clearValidationFeedbackIfFixed(dateFrom, value, reason, leaveType);
        }}
        onReasonChange={(value) => {
          setReason(value);
          clearValidationFeedbackIfFixed(dateFrom, dateTo, value, leaveType);
        }}
        onCancel={onCancel}
      />
    </form>
  );
}
