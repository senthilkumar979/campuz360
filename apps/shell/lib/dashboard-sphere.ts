import type { Permission } from '@campuz360/contracts';
import { hasAnyPermission, type DashboardClient } from './dashboard-client';

export const COMMUNITY_LIMIT = 4;

export interface DashboardCommunity {
  id: string;
  name: string;
  role: string;
}

export function canViewCommunities(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['sphere.access']);
}

export async function getMyCommunities(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
): Promise<DashboardCommunity[]> {
  if (!canViewCommunities(permissions)) return [];
  const { data, error } = await supabase
    .from('sphere_memberships')
    .select('role, sphere_communities(id, name)')
    .eq('user_id', userId)
    .eq('status', 'active')
    .limit(COMMUNITY_LIMIT);
  if (error || !data) return [];
  return data.map(toCommunity).filter((item): item is DashboardCommunity => Boolean(item));
}

function toCommunity(row: {
  role: string;
  sphere_communities: { id: string; name: string } | { id: string; name: string }[] | null;
}): DashboardCommunity | null {
  const community = Array.isArray(row.sphere_communities) ? row.sphere_communities[0] : row.sphere_communities;
  if (!community) return null;
  return { id: community.id, name: community.name, role: row.role };
}
