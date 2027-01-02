import { revalidatePath } from 'next/cache';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import { mapSphereDbError, parseCommunityId } from './sphere-errors';

export async function leaveCommunity(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const communityId = parseCommunityId(formData.get('communityId'));
  if (!communityId) return campusFail('Could not leave community', 'Invalid community identifier.');
  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not leave community', 'You do not have permission to leave this community.');
  }
  const supabase = await createClient();
  const [{ data: community, error: communityError }, { data: membership, error: membershipError }] =
    await Promise.all([
      supabase
        .from('sphere_communities')
        .select('id, name, created_by')
        .eq('id', communityId)
        .maybeSingle(),
      supabase
        .from('sphere_memberships')
        .select('id, role, status')
        .eq('community_id', communityId)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);
  if (communityError) return mapSphereDbError('leave', communityError);
  if (membershipError) return mapSphereDbError('leave', membershipError);
  if (!community) return campusFail('Could not leave community', 'That community could not be found.');
  if (!membership || membership.status !== 'active') {
    return campusFail('Could not leave community', 'You are not an active member of this community.');
  }
  if (community.created_by === user.id) {
    return campusFail(
      'Could not leave community',
      'You created this community. Transfer ownership before leaving.',
    );
  }
  if (membership.role === 'moderator') {
    const { count, error: modsError } = await supabase
      .from('sphere_memberships')
      .select('id', { count: 'exact', head: true })
      .eq('community_id', communityId)
      .eq('role', 'moderator')
      .eq('status', 'active')
      .neq('user_id', user.id);
    if (modsError) return mapSphereDbError('leave', modsError);
    if ((count ?? 0) === 0) {
      return campusFail(
        'Could not leave community',
        'You are the only moderator. Assign or transfer moderator duties before leaving.',
      );
    }
  }
  const { data: deleted, error: deleteError } = await supabase
    .from('sphere_memberships')
    .delete()
    .eq('community_id', communityId)
    .eq('user_id', user.id)
    .eq('status', 'active')
    .select('id');
  if (deleteError) return mapSphereDbError('leave', deleteError);
  if (!deleted?.length) {
    return campusFail(
      'Could not leave community',
      'Your membership could not be removed. Transfer ownership or moderator duties first, or refresh and try again.',
    );
  }
  revalidatePath('/sphere');
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Left community', { description: community.name });
}
