import { Button, CampusToastForm } from '@campuz360/ui';
import { leaveCommunityAction } from '../app/actions';

interface LeaveCommunityFormProps {
  communityId: string;
  communityName: string;
}

export const LeaveCommunityForm = ({ communityId, communityName }: LeaveCommunityFormProps) => (
  <CampusToastForm
    action={leaveCommunityAction}
    className="w-full sm:w-auto"
    loading="Leaving community..."
    success={{ title: 'Left community', description: communityName }}
    error={{ title: 'Could not leave community', description: 'Please try again in a moment.' }}
  >
    <input type="hidden" name="communityId" value={communityId} />
    <Button
      type="submit"
      size="md"
      variant="outline"
      className="w-full sm:w-auto"
      aria-label={`Leave ${communityName}`}
    >
      Leave community
    </Button>
  </CampusToastForm>
);
