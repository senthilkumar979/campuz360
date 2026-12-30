import { Button, CampusToastForm } from '@campuz360/ui';
import { decideRoomChangeAction } from '../app/change-requests/actions';

interface ChangeRequestActionsProps {
  requestId: string;
  residentName: string;
}

export const ChangeRequestActions = ({ requestId, residentName }: ChangeRequestActionsProps) => (
  <>
    <CampusToastForm
      action={decideRoomChangeAction}
      loading="Approving request..."
      success={{ title: 'Request approved' }}
      error={{ title: 'Could not approve request', description: 'Please try again in a moment.' }}
    >
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="decision" value="approve" />
      <Button type="submit" size="sm" aria-label={`Approve request from ${residentName}`}>
        Approve
      </Button>
    </CampusToastForm>
    <CampusToastForm
      action={decideRoomChangeAction}
      loading="Rejecting request..."
      success={{ title: 'Request rejected' }}
      error={{ title: 'Could not reject request', description: 'Please try again in a moment.' }}
    >
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="decision" value="reject" />
      <Button type="submit" size="sm" variant="danger" aria-label={`Reject request from ${residentName}`}>
        Reject
      </Button>
    </CampusToastForm>
  </>
);
