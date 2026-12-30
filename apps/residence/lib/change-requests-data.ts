import type { createClient } from '@campuz360/auth/server';
import type { ChangeRequestFilter } from './change-requests';

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export interface ChangeRequestRow {
  id: string;
  resident_id: string;
  reason: string;
  status: string;
  created_at: string;
}

export interface LoadChangeRequestsParams {
  userId: string;
  isAdmin: boolean;
  statusFilter: ChangeRequestFilter;
  from: number;
  to: number;
}

export interface LoadChangeRequestsResult {
  requests: ChangeRequestRow[];
  totalCount: number;
  hasError: boolean;
  residentNames: Map<string, string>;
}

export async function loadChangeRequests(
  supabase: SupabaseServerClient,
  { userId, isAdmin, statusFilter, from, to }: LoadChangeRequestsParams,
): Promise<LoadChangeRequestsResult> {
  let query = supabase
    .from('residence_change_requests')
    .select('id, resident_id, reason, status, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (isAdmin) {
    if (statusFilter === 'pending') query = query.eq('status', 'pending');
  } else {
    query = query.eq('resident_id', userId);
  }

  const { data, count, error } = await query;
  if (error) {
    console.error('[residence:change-requests] select failed', { code: error.code, message: error.message });
    return { requests: [], totalCount: 0, hasError: true, residentNames: new Map() };
  }

  const requests = (data ?? []) as ChangeRequestRow[];
  const residentNames = new Map<string, string>();

  if (isAdmin && requests.length > 0) {
    const residentIds = Array.from(new Set(requests.map((row) => row.resident_id)));
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, display_name')
      .in('id', residentIds);

    if (profilesError) {
      console.error('[residence:change-requests] profiles select failed', {
        code: profilesError.code,
        message: profilesError.message,
      });
    } else {
      for (const profile of profiles ?? []) {
        const name = typeof profile.display_name === 'string' ? profile.display_name.trim() : '';
        if (name) residentNames.set(profile.id, name);
      }
    }
  }

  return { requests, totalCount: count ?? requests.length, hasError: false, residentNames };
}
