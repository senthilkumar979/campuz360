import { Button, CampusToastForm } from '@campuz360/ui';
import { decideRoomChangeAction } from '../app/change-requests/actions';

interface ChangeRequestActionsProps {
  requestId: string;
  residentName: string;
}

export const ChangeRequestActions = ({ requestId, residentName }: ChangeRequestActionsProps) => (
  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
    <CampusToastForm
      action={decideRoomChangeAction}
      className="w-full sm:w-auto"
      loading="Approving request..."
      success={{ title: 'Request approved' }}
      error={{ title: 'Could not approve request', description: 'Please try again in a moment.' }}
    >
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="decision" value="approve" />
      <Button type="submit" size="sm" className="w-full sm:w-auto" aria-label={`Approve request from ${residentName}`}>
        Approve
      </Button>
    </CampusToastForm>
    <CampusToastForm
      action={decideRoomChangeAction}
      className="w-full sm:w-auto"
      loading="Rejecting request..."
      success={{ title: 'Request rejected' }}
      error={{ title: 'Could not reject request', description: 'Please try again in a moment.' }}
    >
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="decision" value="reject" />
      <Button type="submit" size="sm" variant="danger" className="w-full sm:w-auto" aria-label={`Reject request from ${residentName}`}>
        Reject
      </Button>
    </CampusToastForm>
  </div>
);
