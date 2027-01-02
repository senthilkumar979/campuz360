'use client';

import { useId, useState } from 'react';
import {
  Badge,
  Button,
  CampusToastForm,
  DialogFormFooter,
  FormModal,
  Input,
  Label,
} from '@campuz360/ui';
import { leaveCommunityAction } from '../app/actions';

interface LeaveCommunityFormProps {
  communityId: string;
  communityName: string;
  hasPendingLeave?: boolean;
}

export function LeaveCommunityForm({
  communityId,
  communityName,
  hasPendingLeave = false,
}: LeaveCommunityFormProps) {
  const [reason, setReason] = useState('');
  const reasonId = useId();

  if (hasPendingLeave) {
    return <Badge tone="warn">Leave request pending</Badge>;
  }

  return (
    <FormModal
      inline
      icon="none"
      label="Request to leave"
      title={`Leave ${communityName}`}
      description="Provide a reason for leaving. A moderator must approve your request."
    >
      <CampusToastForm
        action={leaveCommunityAction}
        loading="Submitting leave request..."
        success={{
          title: 'Leave request submitted',
          description: `${communityName} · Pending moderator approval`,
          tone: 'warning',
        }}
        error={{ title: 'Could not submit leave request', description: 'Please try again in a moment.' }}
        onSuccess={() => setReason('')}
      >
        <input type="hidden" name="communityId" value={communityId} />
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={reasonId}>Reason for leaving</Label>
            <Input
              id={reasonId}
              name="reason"
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why you want to leave (3–500 characters)"
            />
          </div>
          <DialogFormFooter primary={<Button type="submit">Submit request</Button>} />
        </div>
      </CampusToastForm>
    </FormModal>
  );
}
