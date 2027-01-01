import { announcementSchema, type Permission } from '@campuz360/contracts';
import {
  campusFail,
  richTextToPlain,
  sanitizeRichText,
  type BadgeProps,
  type CampusActionFail,
} from '@campuz360/ui';

const AUDIENCE_LABELS: Record<string, string> = {
  all: 'All campus',
  students: 'Students',
  staff: 'Staff',
};

export type AnnouncementAudience = 'all' | 'students' | 'staff';

const STUDENT_AUDIENCE_PERMISSIONS: readonly Permission[] = ['flow.leave.submit'];
const STAFF_AUDIENCE_PERMISSIONS: readonly Permission[] = [
  'connect.announce',
  'flow.leave.approve',
  'nexus.admin',
];

export interface ValidAnnouncementInput {
  title: string;
  content: string;
  audience: AnnouncementAudience;
}

export type AnnouncementValidationResult =
  | { ok: true; data: ValidAnnouncementInput }
  | { ok: false; error: CampusActionFail };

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

export function canPublishAnnouncement(permissions: readonly Permission[]): boolean {
  return permissions.includes('connect.announce') || permissions.includes('connect.admin');
}

export function visibleAudiencesForUser(
  permissions: readonly Permission[],
): AnnouncementAudience[] {
  if (permissions.includes('connect.admin')) return ['all', 'students', 'staff'];
  const audiences: AnnouncementAudience[] = ['all'];
  if (STUDENT_AUDIENCE_PERMISSIONS.some((p) => permissions.includes(p))) {
    audiences.push('students');
  }
  if (STAFF_AUDIENCE_PERMISSIONS.some((p) => permissions.includes(p))) {
    audiences.push('staff');
  }
  return audiences;
}

export function canViewAnnouncement(
  announcement: { audience?: string | null; author_id?: string | null },
  viewer: { userId: string; permissions: readonly Permission[] },
): boolean {
  if (announcement.author_id && announcement.author_id === viewer.userId) return true;
  const audience = (announcement.audience ?? 'all').toLowerCase();
  return visibleAudiencesForUser(viewer.permissions).includes(audience as AnnouncementAudience);
}

export function buildAudienceSelectFilter(
  userId: string,
  permissions: readonly Permission[],
): string | null {
  if (permissions.includes('connect.admin')) return null;
  const audiences = visibleAudiencesForUser(permissions);
  return `audience.in.(${audiences.join(',')}),author_id.eq.${userId}`;
}

export function validateAnnouncementInput(formData: FormData): AnnouncementValidationResult {
  const title = String(formData.get('title') ?? '').trim();
  const rawContent = String(formData.get('content') ?? '').replace(/&nbsp;|&#160;|\u00a0/gi, ' ');
  const content = sanitizeRichText(rawContent);
  const plain = richTextToPlain(content);
  const rawAudience = String(formData.get('audience') ?? '').trim();
  const audience = rawAudience || 'all';

  if (title.length < 3) {
    return { ok: false, error: campusFail('Could not publish', 'Title must be at least 3 characters.') };
  }
  if (title.length > 120) {
    return { ok: false, error: campusFail('Could not publish', 'Title must be 120 characters or fewer.') };
  }
  if (plain.length < 3) {
    return { ok: false, error: campusFail('Could not publish', 'Announcement content must be at least 3 characters.') };
  }
  if (plain.length > 5000) {
    return { ok: false, error: campusFail('Could not publish', 'Announcement content must be 5000 characters or fewer.') };
  }

  const parsed = announcementSchema.safeParse({ title, content, audience });
  if (!parsed.success) {
    const issueField = parsed.error.issues[0]?.path[0];
    const message =
      issueField === 'audience'
        ? 'Select a valid audience (All, Students, or Staff).'
        : 'Add a valid title and announcement content.';
    return { ok: false, error: campusFail('Could not publish', message) };
  }

  return { ok: true, data: parsed.data };
}

export function mapConnectWriteError(
  error: { code?: string | null },
  action: 'publish' | 'prefs',
): CampusActionFail {
  if (error.code === '42501') {
    return action === 'publish'
      ? campusFail('Permission denied', 'You do not have permission to publish announcements.')
      : campusFail('Permission denied', 'You do not have permission to update these preferences.');
  }
  return action === 'publish'
    ? campusFail('Could not publish', 'Please try again in a moment.')
    : campusFail('Could not save preferences', 'Please try again in a moment.');
}
