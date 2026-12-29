'use server';

import { revalidatePath } from 'next/cache';

import { communityCreateSchema } from '@campuz360/contracts';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { campusFail, campusOk, richTextToPlain, sanitizeRichText } from '@campuz360/ui';
import { createCommunity, createPost, joinCommunity } from '../lib/sphere-mutations';

export async function createCommunityAction(formData: FormData) {
  return createCommunity(formData);
}

export async function joinCommunityAction(formData: FormData) {
  return joinCommunity(formData);
}

export async function decideJoinAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const membershipId = String(formData.get('membershipId'));
  const decision = String(formData.get('decision'));
  const supabase = await createClient();
  const { error } = await supabase.from('sphere_memberships').update({
    status: decision === 'approve' ? 'active' : 'rejected',
  }).eq('id', membershipId);
  if (error) return campusFail('Could not update join request');
  revalidatePath('/sphere');
  return campusOk(decision === 'approve' ? 'Member approved' : 'Join request declined', {
    tone: decision === 'approve' ? 'success' : 'info',
  });
}

export async function createPostAction(formData: FormData) {
  return createPost(formData);
}

export async function updatePostAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const postId = String(formData.get('postId') ?? '');
  const communityId = String(formData.get('communityId') ?? '');
  const title = String(formData.get('title') ?? '').trim();
  const body = sanitizeRichText(String(formData.get('body') ?? ''));
  if (!postId || !communityId || !title || !richTextToPlain(body)) {
    return campusFail('Could not save post', 'Add a title and post content.');
  }
  const supabase = await createClient();
  const { data: post } = await supabase
    .from('sphere_posts')
    .select('author_id, community_id')
    .eq('id', postId)
    .eq('community_id', communityId)
    .maybeSingle();
  if (!post) return campusFail('Post not found');
  if (post.author_id !== user.id) {
    const [{ data: membership }, permissions] = await Promise.all([
      supabase
        .from('sphere_memberships')
        .select('role, status')
        .eq('community_id', communityId)
        .eq('user_id', user.id)
        .maybeSingle(),
      getUserPermissions(user.id),
    ]);
    const canModerate =
      permissions.includes('sphere.moderate') ||
      (membership?.role === 'moderator' && membership.status === 'active');
    if (!canModerate) return campusFail('You cannot edit this post');
  }
  const { error } = await supabase.from('sphere_posts').update({ title, body }).eq('id', postId).eq('community_id', communityId);
  if (error) return campusFail('Could not save post');
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Post updated', { description: title });
}

export async function commentAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const body = String(formData.get('body') ?? '').trim();
  if (!body) return campusFail('Could not add comment', 'Write a comment first.');
  const supabase = await createClient();
  const { error } = await supabase.from('sphere_comments').insert({
    post_id: String(formData.get('postId')),
    author_id: user.id,
    body,
  });
  if (error) return campusFail('Could not add comment');
  revalidatePath(`/sphere/communities/${formData.get('communityId')}`);
  return campusOk('Comment posted', {
    message: { from: 'You', text: body.slice(0, 140) },
  });
}

export async function deletePostAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase.from('sphere_posts').delete().eq('id', String(formData.get('postId')));
  if (error) return campusFail('Could not delete post');
  revalidatePath(`/sphere/communities/${formData.get('communityId')}`);
  return campusOk('Post deleted');
}

export async function reportPostAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase.from('sphere_reports').insert({
    post_id: String(formData.get('postId')),
    reporter_id: user.id,
    reason: String(formData.get('reason') ?? 'spam'),
  });
  if (error) return campusFail('Could not send report');
  return campusOk('Report received', { tone: 'info', description: 'Moderators will review this post.' });
}
