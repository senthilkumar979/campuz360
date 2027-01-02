'use client';

import { useState } from 'react';
import {
  Button,
  CampusToastForm,
  ConfirmAction,
  Input,
  ItemCard,
  formatCampusDateTime,
} from '@campuz360/ui';
import { decideLeaveRequestAction } from '../app/actions';

export type PendingLeaveRequest = {
  id: string;
  user_id: string;
  reason: string;
  requested_at: string;
  profiles?: { display_name?: string | null } | null;
};

export function LeaveRequestsPanel({
  communityName,
  pendingLeaveRequests,
}: {
  communityName: string;
  pendingLeaveRequests: PendingLeaveRequest[];
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!pendingLeaveRequests.length) return null;

  return (
    <div className="mb-6 space-y-3">
      <h2 className="text-lg font-extrabold">Leave requests</h2>
      {pendingLeaveRequests.map((req) => {
        const memberName = req.profiles?.display_name ?? 'Member';
        const noteId = `leave-note-${req.id}`;
        return (
          <ItemCard
            key={req.id}
            accent="#0ea5a4"
            eyebrow="Pending leave"
            title={memberName}
            meta={`Requested ${formatCampusDateTime(req.requested_at)}`}
            actions={
              <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Input
                  id={noteId}
                  value={notes[req.id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                  maxLength={500}
                  placeholder="Optional decision note"
                  aria-label={`Decision note for ${memberName}`}
                  className="sm:max-w-xs"
                />
                <div className="flex items-center gap-2">
                  <ConfirmAction
                    action={decideLeaveRequestAction}
                    fields={{ requestId: req.id, decision: 'approve', decisionNote: notes[req.id] ?? '' }}
                    triggerLabel="Approve"
                    triggerAriaLabel={`Approve leave for ${memberName}`}
                    title="Approve leave request"
                    description="This deactivates the member's access while preserving membership history."
                    subject={memberName}
                    subjectMeta={communityName}
                    consequence="They will lose access to private posts and comments in this community."
                    confirmLabel="Approve leave"
                  />
                  <CampusToastForm
                    action={decideLeaveRequestAction}
                    loading="Declining leave request..."
                    success={{
                      title: 'Leave request declined',
                      description: 'The member remains active in this community.',
                      tone: 'info',
                    }}
                    error={{ title: 'Could not update leave request', description: 'Please try again in a moment.' }}
                  >
                    <input type="hidden" name="requestId" value={req.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <input type="hidden" name="decisionNote" value={notes[req.id] ?? ''} />
                    <Button type="submit" size="sm" variant="danger" aria-label={`Decline leave for ${memberName}`}>
                      Decline
                    </Button>
                  </CampusToastForm>
                </div>
              </div>
            }
          >
            <p className="break-words text-sm text-ink">{req.reason}</p>
          </ItemCard>
        );
      })}
    </div>
  );
}
