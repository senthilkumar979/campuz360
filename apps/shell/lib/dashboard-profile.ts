import type { DashboardClient } from './dashboard-client';

export interface DashboardProfile {
  displayName: string;
  email: string | null;
}

export async function getDashboardProfile(
  supabase: DashboardClient,
  userId: string,
  fallbackEmail?: string | null,
): Promise<DashboardProfile> {
  const { data, error } = await supabase.from('profiles').select('display_name, email').eq('id', userId).maybeSingle();
  const email = data?.email ?? fallbackEmail ?? null;
  const displayName = data?.display_name?.trim() || email || 'there';
  if (error || !data) return { displayName, email };
  return { displayName, email: data.email ?? email };
}
