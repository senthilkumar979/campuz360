import { createClient, getUserPermissions } from '@campuz360/auth/server';
import type { CommunityRow } from '../components/CommunityActions';
import type { SphereSort } from '../components/CommunitiesList';

export async function loadCommunitiesDirectory({
  userId,
  q,
  sort,
  dir,
  from,
  to,
}: {
  userId: string;
  q?: string;
  sort: SphereSort;
  dir: 'asc' | 'desc';
  from: number;
  to: number;
}) {
  const supabase = await createClient();
  const buildCommunitiesQuery = (selectClause: string) => {
    let query = supabase
      .from('sphere_communities')
      .select(selectClause, { count: 'exact' })
      .order(sort, { ascending: dir === 'asc' })
      .range(from, to);
    if (q) query = query.ilike('name', `%${q}%`);
    return query;
  };

  const [
    initialCommunitiesResult,
    permissions,
    { data: memberships, error: membershipsError },
  ] = await Promise.all([
    buildCommunitiesQuery('*, sphere_memberships(count)'),
    getUserPermissions(userId),
    supabase.from('sphere_memberships').select('community_id, status').eq('user_id', userId),
  ]);

  let { data: communities, count, error: communitiesError } = initialCommunitiesResult;
  if (communitiesError) {
    const fallback = await buildCommunitiesQuery('*');
    if (!fallback.error) {
      communities = fallback.data;
      count = fallback.count;
      communitiesError = null;
    }
  }

  const membershipStatusByCommunity = new Map(
    (memberships ?? []).map(({ community_id, status }) => [community_id, status]),
  );

  const directoryError = communitiesError ?? membershipsError;

  return {
    communities: ((communities ?? []) as unknown) as CommunityRow[],
    totalCount: count ?? 0,
    permissions,
    membershipStatusByCommunity,
    loadError: directoryError
      ? directoryError.message ||
        (communitiesError
          ? 'Could not load communities. Please try again in a moment.'
          : 'Could not load your community memberships.')
      : null,
  };
}
