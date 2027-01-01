import { Button, CampusToastForm, ConfirmAction, ItemCard } from '@campuz360/ui';
import { decideJoinAction } from '../app/actions';

export type PendingMembership = {
  id: string;
  profiles?: { display_name?: string | null } | null;
};

export function JoinRequestsPanel({
  communityName,
  pendingRequests,
}: {
  communityName: string;
  pendingRequests: PendingMembership[];
}) {
  if (!pendingRequests.length) return null;

  return (
    <div className="mb-6 space-y-3">
      <h2 className="text-lg font-extrabold">Join requests</h2>
      {pendingRequests.map((joinRequest) => {
        const memberName = joinRequest.profiles?.display_name ?? 'Member';
        return (
          <ItemCard
            key={joinRequest.id}
            accent="#0ea5a4"
            eyebrow="Pending"
            title={memberName}
            actions={
              <div className="flex items-center gap-2">
                <ConfirmAction
                  action={decideJoinAction}
                  fields={{ membershipId: joinRequest.id, decision: 'approve' }}
                  triggerLabel="Approve"
                  triggerAriaLabel={`Approve ${joinRequest.profiles?.display_name ?? 'member'}`}
                  title="Approve join request"
                  description="This lets the person into the community."
                  subject={memberName}
                  subjectMeta={communityName}
                  consequence="They become an active member and can read and post in this community."
                  confirmLabel="Approve member"
                />
                <CampusToastForm
                  action={decideJoinAction}
                  loading="Updating join request..."
                  success={{
                    title: 'Join request declined',
                    description: 'The person stays outside this community.',
                    tone: 'info',
                  }}
                  error={{
                    title: 'Could not update join request',
                    description: 'Please try again in a moment.',
                  }}
                >
                  <input type="hidden" name="membershipId" value={joinRequest.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="danger"
                    aria-label={`Decline ${joinRequest.profiles?.display_name ?? 'member'}`}
                  >
                    Decline
                  </Button>
                </CampusToastForm>
              </div>
            }
          />
        );
      })}
    </div>
  );
}
