import { z } from 'zod';
import { campusFail, type CampusActionFail } from '@campuz360/ui';

export type SphereErrorContext =
  | 'community'
  | 'membership'
  | 'join'
  | 'leave'
  | 'leave_decision'
  | 'post'
  | 'report';

export type SphereDbError = { code?: string | null; message?: string | null } | null | undefined;

const uuidSchema = z.string().uuid();

const ERROR_TITLES: Record<SphereErrorContext, string> = {
  community: 'Could not create community',
  membership: 'Could not finish community setup',
  join: 'Could not join community',
  leave: 'Could not submit leave request',
  leave_decision: 'Could not update leave request',
  post: 'Could not publish post',
  report: 'Could not send report',
};

export function parseSphereUuid(raw: FormDataEntryValue | null): string | null {
  if (typeof raw !== 'string') return null;
  const parsed = uuidSchema.safeParse(raw.trim());
  return parsed.success ? parsed.data : null;
}

export function parseCommunityId(raw: FormDataEntryValue | null): string | null {
  return parseSphereUuid(raw);
}

export function formatCommunityValidationError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Check the community details and try again.';
  const field = issue.path[0];

  if (field === 'name') {
    if (issue.code === 'too_small') return 'Community name must be at least 3 characters.';
    if (issue.code === 'too_big') return 'Community name must be 80 characters or fewer.';
    return 'Enter a valid community name (3 to 80 characters).';
  }

  if (field === 'description') {
    if (issue.code === 'too_big') return 'Community description must be 500 characters or fewer.';
    return 'Enter a valid community description.';
  }

  return issue.message || 'Check the community details and try again.';
}

export function existingMembershipMessage(status: string): string {
  if (status === 'active') return 'You are already a member of this community.';
  if (status === 'pending') return 'Your join request is already pending moderator approval.';
  if (status === 'rejected') return 'Your previous join request was declined.';
  if (status === 'inactive') return 'You previously left this community.';
  return 'You already have a membership record for this community.';
}

export function validateLeaveReason(raw: FormDataEntryValue | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 500) return null;
  return trimmed;
}

const MISSING_PRIVILEGE_RE = /permission denied for (table|relation|schema|sequence)/i;

function isMissingDbPrivilege(error: SphereDbError): boolean {
  return Boolean(error?.message && MISSING_PRIVILEGE_RE.test(error.message));
}

export function mapSphereDbError(
  context: SphereErrorContext,
  error: SphereDbError,
): CampusActionFail {
  const title = ERROR_TITLES[context];
  const code = error?.code ?? '';

  if (code === '23505') {
    if (context === 'community') return campusFail(title, 'A community with this name already exists.');
    if (context === 'leave') {
      return campusFail(title, 'You already have a pending leave request for this community.');
    }
    if (context === 'join' || context === 'membership') {
      return campusFail(title, 'You already have a membership record for this community.');
    }
    return campusFail(title, 'This post conflicts with an existing record.');
  }

  if (code === '42501') {
    if (isMissingDbPrivilege(error)) {
      return campusFail(
        title,
        'Database access is not configured for this action. Please contact an administrator.',
      );
    }
    if (context === 'community') return campusFail(title, 'You do not have permission to create communities.');
    if (context === 'membership') {
      return campusFail(title, 'Community was created, but adding you as moderator was blocked.');
    }
    if (context === 'join') return campusFail(title, 'You do not have permission to join this community.');
    if (context === 'leave') return campusFail(title, 'You do not have permission to leave this community.');
    if (context === 'report') return campusFail(title, 'You do not have permission to report this post.');
    return campusFail(title, 'Join this community before posting.');
  }

  if (code === '23503') {
    if (context === 'community') {
      return campusFail(title, 'Your profile could not be found. Please sign in again.');
    }
    if (context === 'report') {
      return campusFail(title, 'That post could not be found.');
    }
    return campusFail(title, 'That community could not be found.');
  }

  if (code === '22P02') {
    return campusFail(
      title,
      context === 'report' ? 'Invalid post identifier.' : 'Invalid community identifier.',
    );
  }

  return campusFail(title, 'Please try again in a moment.');
}
