import { revalidatePath } from 'next/cache';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { campusFail, campusOk, richTextToPlain, sanitizeRichText } from '@campuz360/ui';
import { canModerateCommunity, ensureActiveMembership, readUuid } from './action-guards';

export async function decideJoin(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const membershipId = readUuid(formData, 'membershipId');
  const decision = formData.get('decision');
  if (decision !== 'approve' && decision !== 'reject') {
    return campusFail('Invalid join-request decision.');
  }

  const supabase = await createClient();
  const { data: request, error: requestError } = await supabase
    .from('sphere_memberships')
    .select('community_id, status')
    .eq('id', membershipId)
    .maybeSingle();
  if (requestError) throw new Error('Could not load the join request.');
  if (!request || request.status !== 'pending') {
    return campusFail('Pending join request not found');
  }
  if (!(await canModerateCommunity(supabase, user.id, request.community_id))) {
    return campusFail('You are not allowed to review this join request.');
  }

  const { data: updatedRequest, error } = await supabase
    .from('sphere_memberships')
    .update({ status: decision === 'approve' ? 'active' : 'rejected' })
    .eq('id', membershipId)
    .eq('community_id', request.community_id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (error) return campusFail('Could not update join request');
  if (!updatedRequest) return campusFail('The join request was already changed.');

  revalidatePath('/sphere');
  revalidatePath(`/sphere/communities/${request.community_id}`);
  return campusOk(decision === 'approve' ? 'Member approved' : 'Join request declined', {
    tone: decision === 'approve' ? 'success' : 'info',
  });
}

export async function updatePost(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const postId = readUuid(formData, 'postId');
  const communityId = readUuid(formData, 'communityId');
  const title = String(formData.get('title') ?? '').trim();
  const body = sanitizeRichText(String(formData.get('body') ?? ''));
  if (!title || !richTextToPlain(body)) {
    return campusFail('Could not save post', 'Add a title and post content.');
  }

  const supabase = await createClient();
  const { data: post, error: postError } = await supabase
    .from('sphere_posts')
    .select('author_id')
    .eq('id', postId)
    .eq('community_id', communityId)
    .maybeSingle();
  if (postError) throw new Error('Could not load the post.');
  if (!post) return campusFail('Post not found');
  if (post.author_id !== user.id && !(await canModerateCommunity(supabase, user.id, communityId))) {
    return campusFail('You cannot edit this post');
  }

  const { error } = await supabase
    .from('sphere_posts')
    .update({ title, body })
    .eq('id', postId)
    .eq('community_id', communityId);
  if (error) return campusFail('Could not save post');
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Post updated', { description: title });
}

export async function commentOnPost(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const postId = readUuid(formData, 'postId');
  const body = String(formData.get('body') ?? '').trim();
  if (!body) return campusFail('Could not add comment', 'Write a comment first.');

  const permissions = await getUserPermissions(user.id);
  if (!permissions.includes('sphere.access')) {
    return campusFail('Could not add comment', 'You do not have permission to comment in communities.');
  }

  const supabase = await createClient();
  const { data: post, error: postError } = await supabase
    .from('sphere_posts')
    .select('community_id')
    .eq('id', postId)
    .maybeSingle();
  if (postError) throw new Error('Could not load the post.');
  if (!post) return campusFail('Post not found or not visible to you');
  await ensureActiveMembership(supabase, user.id, post.community_id);

  const { error } = await supabase.from('sphere_comments').insert({
    post_id: postId,
    author_id: user.id,
    body,
  });
  if (error) return campusFail('Could not add comment');
  revalidatePath(`/sphere/communities/${post.community_id}`);
  return campusOk('Comment posted', { message: { from: 'You', text: body.slice(0, 140) } });
}

export async function deletePost(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const postId = readUuid(formData, 'postId');
  const communityId = readUuid(formData, 'communityId');
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('sphere_posts')
    .delete({ count: 'exact' })
    .eq('id', postId)
    .eq('community_id', communityId);
  if (error) return campusFail('Could not delete post');
  if (count !== 1) return campusFail('Post not found or you are not allowed to delete it.');
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Post deleted');
}

export async function reportPost(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const postId = readUuid(formData, 'postId');
  const reason = String(formData.get('reason') ?? 'spam').trim();
  if (!reason || reason.length > 500) return campusFail('Could not send report');

  const supabase = await createClient();
  const { error } = await supabase.from('sphere_reports').insert({
    post_id: postId,
    reporter_id: user.id,
    reason,
  });
  if (error) return campusFail('Could not send report');
  return campusOk('Report received', {
    tone: 'info',
    description: 'Moderators will review this post.',
  });
}
