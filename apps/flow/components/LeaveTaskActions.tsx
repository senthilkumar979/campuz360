'use client';

import { useId } from 'react';
import { Button, CampusToastForm, ConfirmAction, Input, type CampusFormAction } from '@campuz360/ui';

interface LeaveTaskActionsProps {
  requestId: string;
  requester: string;
  formAction: CampusFormAction;
}

export const LeaveTaskActions = ({ requestId, requester, formAction }: LeaveTaskActionsProps) => {
  const commentId = useId();

  return (
    <div className="mt-4 space-y-3 border-t border-line/60 pt-4">
      <Input
        id={commentId}
        aria-label={`Comment on ${requester} leave request`}
        placeholder="Optional comment for the requester"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CampusToastForm
          action={formAction}
          loading="Rejecting leave request..."
          success={{ title: 'Leave request rejected', description: 'The requester will see the rejection.', tone: 'warning' }}
          error={{ title: 'Could not reject request', description: 'Please try again in a moment.' }}
        >
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="decision" value="reject" />
          <input type="hidden" name="comment" value="" />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            onClick={(event) => {
              const source = document.getElementById(commentId);
              const form = event.currentTarget.form;
              const hidden = form?.elements.namedItem('comment');
              if (source instanceof HTMLInputElement && hidden instanceof HTMLInputElement) hidden.value = source.value;
            }}
          >
            Reject
          </Button>
        </CampusToastForm>
        <ConfirmAction
          action={formAction}
          fields={{ requestId, decision: 'approve', comment: '' }}
          fieldSources={{ comment: commentId }}
          triggerLabel="Approve"
          triggerAriaLabel={`Approve ${requester} leave request`}
          title="Approve leave request"
          description="This records your approval for the current stage."
          subject={requester}
          subjectMeta="Leave request"
          consequence="The request moves to the next stage, or completes if this is the final approval."
          confirmLabel="Approve request"
        />
      </div>
    </div>
  );
};
