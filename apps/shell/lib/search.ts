import type { createClient } from '@campuz360/auth/server';
import type { Permission } from '@campuz360/contracts';

export type ShellSearchClient = Awaited<ReturnType<typeof createClient>>;

export interface CommunityResult {
  id: string;
  name: string;
}

export interface EventResult {
  id: string;
  title: string;
}

export interface SearchResults {
  communities: CommunityResult[];
  events: EventResult[];
  canSearchSphere: boolean;
  canSearchPulse: boolean;
}

export function normalizeSearchQuery(raw?: string): string {
  return (raw ?? '').trim();
}

export function sanitizeSearchFilterTerm(query: string): string {
  return query.replace(/[,()*]/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function isUserProfileActive(
  supabase: ShellSearchClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return false;
  return data.is_active === true;
}

export async function searchPermittedModules(
  supabase: ShellSearchClient,
  rawQuery: string,
  permissions: readonly Permission[],
): Promise<SearchResults> {
  const query = normalizeSearchQuery(rawQuery);
  const canSearchSphere = permissions.includes('sphere.access');
  const canSearchPulse = permissions.includes('pulse.access');

  if (!query) {
    return { communities: [], events: [], canSearchSphere, canSearchPulse };
  }

  const filterTerm = sanitizeSearchFilterTerm(query);

  const [communitiesResult, eventsResult] = await Promise.all([
    canSearchSphere
      ? supabase
          .from('sphere_communities')
          .select('id, name')
          .ilike('name', `%${query}%`)
          .limit(10)
      : Promise.resolve({ data: [] as CommunityResult[] }),
    canSearchPulse && filterTerm
      ? supabase
          .from('pulse_events')
          .select('id, title')
          .or(`title.ilike.%${filterTerm}%,description.ilike.%${filterTerm}%`)
          .limit(10)
      : Promise.resolve({ data: [] as EventResult[] }),
  ]);

  return {
    communities: (communitiesResult.data ?? []) as CommunityResult[],
    events: (eventsResult.data ?? []) as EventResult[],
    canSearchSphere,
    canSearchPulse,
  };
}

