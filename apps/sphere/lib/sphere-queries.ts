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
  let query = supabase
    .from('sphere_communities')
    .select('*, sphere_memberships(count)', { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .range(from, to);
  if (q) query = query.ilike('name', `%${q}%`);

  const [
    { data: communities, count, error: communitiesError },
    permissions,
    { data: memberships, error: membershipsError },
  ] = await Promise.all([
    query,
    getUserPermissions(userId),
    supabase.from('sphere_memberships').select('community_id, status').eq('user_id', userId),
  ]);
  if (communitiesError) throw new Error('Could not load communities.');
  if (membershipsError) throw new Error('Could not load your community memberships.');

  const membershipStatusByCommunity = new Map(
    (memberships ?? []).map(({ community_id, status }) => [community_id, status]),
  );

  return {
    communities: (communities ?? []) as CommunityRow[],
    totalCount: count ?? 0,
    permissions,
    membershipStatusByCommunity,
  };
}
