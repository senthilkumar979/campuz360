import type { createClient } from '@campuz360/auth/server';

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export const RECENT_NOTIFICATION_LIMIT = 5;

export interface ShellNotification {
  id: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export async function getUnreadNotificationCount(supabase: ServerSupabaseClient, userId: string) {
  const { count, error } = await supabase
    .from('connect_notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    return 0;
  }

  return count ?? 0;
}

export async function getRecentNotifications(supabase: ServerSupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('connect_notifications')
    .select('id, title, message, link, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(RECENT_NOTIFICATION_LIMIT);

  if (error || !data) {
    return [];
  }

  return data as ShellNotification[];
}

export function notificationHref(link: string | null) {
  if (!link) return '/connect/notifications';
  return link.startsWith('/') ? link : '/connect/notifications';
}
