import { revalidatePath } from 'next/cache';
import { communityCreateSchema } from '@campuz360/contracts';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk, richTextToPlain, sanitizeRichText } from '@campuz360/ui';
import {
  existingMembershipMessage,
  formatCommunityValidationError,
  mapSphereDbError,
  parseCommunityId,
} from './sphere-errors';

export async function createCommunity(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not create community', 'You do not have permission to create communities.');
  }
  const rawName = formData.get('name');
  const parsed = communityCreateSchema.safeParse({
    name: typeof rawName === 'string' ? rawName.trim() : rawName,
    description: sanitizeRichText(String(formData.get('description') ?? '')) || undefined,
    isPrivate: formData.get('isPrivate') === 'on',
  });
  if (!parsed.success) {
    return campusFail('Could not create community', formatCommunityValidationError(parsed.error));
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('sphere_communities')
    .insert({
      name: parsed.data.name,
      description: parsed.data.description,
      is_private: parsed.data.isPrivate,
      created_by: user.id,
    })
    .select('id')
    .single();
  if (error || !data) return mapSphereDbError('community', error);
  const { error: membershipError } = await supabase.from('sphere_memberships').insert({
    community_id: data.id,
    user_id: user.id,
    role: 'moderator',
    status: 'active',
  });
  revalidatePath('/sphere');
  if (membershipError) return mapSphereDbError('membership', membershipError);
  return campusOk('Community created', { description: parsed.data.name });
}

export async function joinCommunity(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const communityId = parseCommunityId(formData.get('communityId'));
  if (!communityId) return campusFail('Could not join community', 'Invalid community identifier.');
  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not join community', 'You do not have permission to join communities.');
  }
  const supabase = await createClient();
  const { data: community, error: communityError } = await supabase
    .from('sphere_communities')
    .select('id, is_private')
    .eq('id', communityId)
    .maybeSingle();
  if (communityError) return mapSphereDbError('join', communityError);
  if (!community) return campusFail('Could not join community', 'That community could not be found.');
  const { data: existing, error: existingError } = await supabase
    .from('sphere_memberships')
    .select('id, status')
    .eq('community_id', communityId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (existingError) return mapSphereDbError('join', existingError);
  const nextStatus = community.is_private ? 'pending' : 'active';
  if (existing) {
    if (existing.status !== 'inactive') {
      return campusFail('Could not join community', existingMembershipMessage(existing.status));
    }
    const { data: rejoined, error: rejoinError } = await supabase
      .from('sphere_memberships')
      .update({ status: nextStatus, role: 'member' })
      .eq('id', existing.id).eq('user_id', user.id).eq('status', 'inactive')
      .select('id').maybeSingle();
    if (rejoinError) return mapSphereDbError('join', rejoinError);
    if (!rejoined) return campusFail('Could not join community', 'Please refresh and try again.');
  } else {
    const { error } = await supabase.from('sphere_memberships').insert({
      community_id: communityId,
      user_id: user.id,
      role: 'member',
      status: nextStatus,
    });
    if (error) return mapSphereDbError('join', error);
  }
  revalidatePath('/sphere');
  revalidatePath(`/sphere/communities/${communityId}`);
  if (community.is_private) {
    return campusOk('Join request sent', {
      description: 'A moderator will review your request.',
      tone: 'warning',
    });
  }
  return campusOk('Joined community');
}

export async function createPost(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const communityId = parseCommunityId(formData.get('communityId'));
  if (!communityId) return campusFail('Could not publish post', 'Invalid community identifier.');
  const title = String(formData.get('title') ?? '').trim();
  const body = sanitizeRichText(String(formData.get('body') ?? ''));
  if (!title || !richTextToPlain(body)) return campusFail('Could not publish post', 'Add a title and post content.');
  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not publish post', 'You do not have permission to post in communities.');
  }
  const supabase = await createClient();
  const { data: membership, error: membershipError } = await supabase
    .from('sphere_memberships')
    .select('status')
    .eq('community_id', communityId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (membershipError) return mapSphereDbError('post', membershipError);
  if (membership?.status !== 'active') {
    return campusFail('Could not publish post', 'Join this community before posting.');
  }
  const { data, error } = await supabase
    .from('sphere_posts')
    .insert({ community_id: communityId, author_id: user.id, title, body })
    .select('id')
    .single();
  if (error || !data) return mapSphereDbError('post', error);
  const { data: members } = await supabase
    .from('sphere_memberships')
    .select('user_id')
    .eq('community_id', communityId)
    .eq('status', 'active');
  for (const m of members ?? []) {
    await supabase.rpc('create_notification', {
      p_user_id: m.user_id,
      p_title: 'New community post',
      p_message: title,
      p_link: `/sphere/communities/${communityId}`,
      p_category: 'system',
    });
  }
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Post published', { description: title });
}
