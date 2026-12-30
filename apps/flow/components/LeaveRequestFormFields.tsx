'use client';

import { useFormStatus } from 'react-dom';
import { Button, Input, Label } from '@campuz360/ui';
import { ActionError } from './ActionError';
import { flowActionErrorMessage } from '../lib/action-feedback';
import { LEAVE_TYPE_OPTIONS } from '../lib/leave-types';
import {
  FLOW_ATTACHMENT_ACCEPT,
  MAX_FLOW_ATTACHMENT_SIZE_MIB,
} from '../lib/attachment';

interface LeaveRequestFormFieldsProps {
  feedbackCode?: string;
  leaveType: string;
  dateFrom: string;
  dateTo: string;
  reason: string;
  onLeaveTypeChange: (value: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
}

export function LeaveRequestFormFields({
  feedbackCode,
  leaveType,
  dateFrom,
  dateTo,
  reason,
  onLeaveTypeChange,
  onDateFromChange,
  onDateToChange,
  onReasonChange,
  onCancel,
}: LeaveRequestFormFieldsProps) {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor="leave-type">Leave type</Label>
        <select
          id="leave-type"
          name="leaveType"
          required
          value={leaveType}
          aria-invalid={feedbackCode === 'invalid_leave_type' || undefined}
          onChange={(event) => onLeaveTypeChange(event.target.value)}
          className="flex h-10 w-full rounded-xl border border-line/80 bg-white px-3 py-2 text-sm text-ink transition focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <option value="">Select a leave type</option>
          {LEAVE_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="leave-from">Leave start date</Label>
        <Input
          id="leave-from"
          name="dateFrom"
          type="date"
          required
          value={dateFrom}
          onChange={(event) => onDateFromChange(event.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="leave-to">Leave end date</Label>
        <Input
          id="leave-to"
          name="dateTo"
          type="date"
          required
          value={dateTo}
          onChange={(event) => onDateToChange(event.target.value)}
        />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="leave-reason">Leave reason</Label>
        <Input
          id="leave-reason"
          name="reason"
          required
          placeholder="Reason is required"
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
        />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="leave-attachment">Supporting file (optional)</Label>
        <Input
          id="leave-attachment"
          name="attachment"
          type="file"
          accept={FLOW_ATTACHMENT_ACCEPT}
          aria-describedby="leave-attachment-help"
        />
        <p id="leave-attachment-help" className="text-xs text-mut">
          PDF, JPEG, PNG, WebP, or GIF. Max {MAX_FLOW_ATTACHMENT_SIZE_MIB} MiB.
        </p>
      </div>
      <div className="md:col-span-2">
        <ActionError message={flowActionErrorMessage(feedbackCode)} />
      </div>
      <LeaveRequestFormFooter onCancel={onCancel} />
    </>
  );
}

function LeaveRequestFormFooter({ onCancel }: { onCancel: () => void }) {
  const { pending } = useFormStatus();

  return (
    <div className="-mx-6 -mb-5 mt-3 flex items-center justify-between gap-3 border-t border-line bg-bg/50 px-6 py-4 md:col-span-2">
      <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" disabled={pending}>
        {pending ? 'Submitting...' : 'Submit'}
      </Button>
    </div>
  );
}
