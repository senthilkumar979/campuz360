import type { EffectiveGrantStatus } from '@/lib/admin-grants';

export const ADMIN_FLASH_MESSAGES: Record<string, { tone: 'success' | 'error'; text: string }> = {
  grant_created: { tone: 'success', text: 'Admin capability granted and audited.' },
  grant_revoked: { tone: 'success', text: 'Admin capability revoked. Access ends on the next request.' },
  forbidden: { tone: 'error', text: 'Global manage_admins capability is required.' },
  self_grant_blocked: { tone: 'error', text: 'You cannot grant admin capabilities to yourself.' },
  last_admin_protected: {
    tone: 'error',
    text: 'Cannot revoke the final active administrator. See the emergency recovery runbook.',
  },
  duplicate_grant: {
    tone: 'error',
    text: 'An active grant already exists for this account, capability, and scope.',
  },
  confirmation_required: { tone: 'error', text: 'Confirm the checkbox before submitting.' },
  invalid_reason: { tone: 'error', text: 'Provide a reason of at least 5 characters.' },
  invalid_input: { tone: 'error', text: 'Check the selected account, capability, and validity dates.' },
  grant_not_found: { tone: 'error', text: 'The selected admin grant was not found.' },
  action_failed: { tone: 'error', text: 'Could not update administrator privileges. Please try again.' },
};

export const ADMIN_STATUS_BADGE: Record<
  EffectiveGrantStatus,
  { label: string; tone: 'success' | 'warn' | 'default' }
> = {
  active: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'default' },
  expired: { label: 'Expired', tone: 'warn' },
  revoked: { label: 'Revoked', tone: 'warn' },
};
