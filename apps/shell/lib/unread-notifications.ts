import type { createClient } from '@campuz360/auth/server';

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function getUnreadNotificationCount(
  supabase: ServerSupabaseClient,
  userId: string,
) {
  const { count, error } = await supabase
    .from('connect_notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw error;
  }

  return count ?? 0;
}
