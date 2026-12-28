import { createClient } from '@campuz360/auth/server';
import type { CampusNotificationPreview } from '@campuz360/ui';

const RECENT_NOTIFICATION_LIMIT = 5;

export async function loadCampusInboxPreview(userId: string) {
  const supabase = await createClient();
  const [unreadResult, recentResult] = await Promise.all([
    supabase
      .from('connect_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false),
    supabase
      .from('connect_notifications')
      .select('id, title, message, link, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(RECENT_NOTIFICATION_LIMIT),
  ]);

  return {
    unreadCount: unreadResult.count ?? 0,
    notifications: (recentResult.data ?? []) as CampusNotificationPreview[],
    signedIn: true,
  };
}
