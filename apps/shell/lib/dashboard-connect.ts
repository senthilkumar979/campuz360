import type { Permission } from '@campuz360/contracts';
import { richTextToPlain } from '@campuz360/ui';
import { hasAnyPermission, type DashboardClient } from './dashboard-client';

export const ANNOUNCEMENT_LIMIT = 3;

export interface DashboardAnnouncement {
  id: string;
  title: string;
  excerpt: string;
  audience: string;
  published_at: string;
}

export function canViewAnnouncements(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['connect.access']);
}

export async function getLatestAnnouncements(
  supabase: DashboardClient,
  permissions: readonly Permission[],
): Promise<DashboardAnnouncement[]> {
  if (!canViewAnnouncements(permissions)) return [];
  const { data, error } = await supabase
    .from('connect_announcements')
    .select('id, title, content, audience, published_at')
    .order('published_at', { ascending: false })
    .limit(ANNOUNCEMENT_LIMIT);
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    excerpt: excerpt(richTextToPlain(row.content ?? '')),
    audience: row.audience ?? 'all',
    published_at: row.published_at,
  }));
}

function excerpt(plain: string, max = 110) {
  const trimmed = plain.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max).trimEnd()}…`;
}
