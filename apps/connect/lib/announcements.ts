import type { BadgeProps } from '@campuz360/ui';

const AUDIENCE_LABELS: Record<string, string> = {
  all: 'All campus',
  students: 'Students',
  staff: 'Staff',
};

export function announcementAudienceLabel(audience: string | null | undefined) {
  const key = (audience ?? 'all').toLowerCase();
  return AUDIENCE_LABELS[key] ?? audience ?? 'All campus';
}

export function announcementAudienceTone(audience: string | null | undefined): BadgeProps['tone'] {
  const key = (audience ?? 'all').toLowerCase();
  if (key === 'students') return 'accent';
  if (key === 'staff') return 'warn';
  return 'default';
}

export function announcementExcerpt(plain: string, max = 140) {
  const trimmed = plain.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max).trimEnd()}…`;
}