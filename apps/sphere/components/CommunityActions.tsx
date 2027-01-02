import Link from 'next/link';
import { Badge, Button, CampusToastForm } from '@campuz360/ui';
import { joinCommunityAction } from '../app/actions';

export type CommunityRow = {
  id: string;
  name: string;
  description: string | null;
  is_private: boolean;
  created_at?: string;
  sphere_memberships?: { count: number }[];
};

export function MembershipStatusBadge({ status }: { status?: string | null }) {
  if (status === 'pending') return <Badge tone="warn">Request pending</Badge>;
  if (status === 'active') return <Badge tone="success">Joined</Badge>;
  if (status === 'rejected') return <Badge tone="warn">Request declined</Badge>;
  if (status === 'inactive') return <Badge tone="warn">Left community</Badge>;
  return null;
}

export function CommunityActions({
  community,
  membershipStatus,
}: {
  community: CommunityRow;
  membershipStatus?: string | null;
}) {
  const hasStatus =
    membershipStatus === 'pending' ||
    membershipStatus === 'active' ||
    membershipStatus === 'rejected';
  return (
    <>
      <Button asChild size="sm">
        <Link href={`/communities/${community.id}`}>Open</Link>
      </Button>
      {hasStatus ? (
        <MembershipStatusBadge status={membershipStatus} />
      ) : (
        <CampusToastForm
          action={joinCommunityAction}
          loading="Joining community..."
          success={{
            title: community.is_private ? 'Join request sent' : 'Joined community',
            description: community.is_private
              ? 'A moderator will review your request.'
              : community.name,
            tone: community.is_private ? 'warning' : 'success',
          }}
          error={{
            title: 'Could not join community',
            description: 'Please try again in a moment.',
          }}
        >
          <input type="hidden" name="communityId" value={community.id} />
          <Button type="submit" size="sm" variant="outline">
            {community.is_private ? 'Request to join' : 'Join'}
          </Button>
        </CampusToastForm>
      )}
    </>
  );
}
