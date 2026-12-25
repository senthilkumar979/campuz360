import { z } from 'zod';

export const createOrgSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Unit name must be at least 2 characters.')
    .max(120, 'Unit name must be 120 characters or fewer.'),
  parentId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : null))
    .refine((value) => value === null || z.string().uuid().safeParse(value).success, {
      message: 'Selected parent unit is invalid.',
    }),
});

export const assignMemberSchema = z.object({
  orgId: z.string().uuid('Invalid organisational unit.'),
  userId: z.string().uuid('Invalid user.'),
});

export const removeMemberSchema = z.object({
  membershipId: z.string().uuid('Invalid membership.'),
  orgId: z.string().uuid('Invalid organisational unit.'),
});

export const ORG_ERROR_MESSAGES = {
  invalid_org_name: 'Unit name must be between 2 and 120 characters.',
  invalid_parent: 'The selected parent unit ID is invalid.',
  parent_not_found: 'The selected parent unit no longer exists.',
  invalid_member: 'Please select a valid unit and user.',
  org_not_found: 'The selected organisational unit no longer exists.',
  user_not_found: 'The selected user profile no longer exists.',
  duplicate_member: 'This user is already a member of this organisational unit.',
  membership_not_found: 'Membership was not found or has already been removed.',
  permission_denied: 'Database permission denied (check RLS policies and table grants for authenticated).',
  action_failed: 'Could not save the change. Please try again.',
} as const;

export const ORG_SUCCESS_MESSAGES = {
  org_created: 'Organisational unit created.',
  member_assigned: 'Member assigned to unit.',
  member_removed: 'Member removed from unit.',
} as const;

export const ORG_FLASH_COOKIE = 'nexus_orgs_flash';

export type OrgErrorCode = keyof typeof ORG_ERROR_MESSAGES;
export type OrgSuccessCode = keyof typeof ORG_SUCCESS_MESSAGES;

export function getOrgErrorMessage(code?: string): string | null {
  if (!code || !(code in ORG_ERROR_MESSAGES)) return null;
  return ORG_ERROR_MESSAGES[code as OrgErrorCode];
}

export function getOrgSuccessFlash(
  raw?: string,
): { message: string; nonce: string } | null {
  if (!raw) return null;
  const [code, nonce] = raw.split(':');
  if (!code || !(code in ORG_SUCCESS_MESSAGES)) return null;
  return {
    message: ORG_SUCCESS_MESSAGES[code as OrgSuccessCode],
    nonce: nonce || code,
  };
}
