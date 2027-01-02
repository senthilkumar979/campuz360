import { revalidatePath } from 'next/cache';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import { mapSphereDbError, parseSphereUuid } from './sphere-errors';

export interface CommunityReport {
  id: string;
  post_id: string;
  reporter_id: string;
  reason: string;
  created_at: string;
  profiles?: { display_name?: string | null } | null;
  sphere_posts?: { id: string; title: string; community_id: string } | null;
}

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function loadCommunityReports(
  supabase: Awaited<ReturnType<typeof createClient>>,
  communityId: string,
): Promise<CommunityReport[]> {
  const { data, error } = await supabase
    .from('sphere_reports')
    .select(
      'id, post_id, reporter_id, reason, created_at, profiles:reporter_id(display_name), sphere_posts!inner(id, title, community_id)',
    )
    .eq('sphere_posts.community_id', communityId)
    .order('created_at', { ascending: false });

  if (error) throw new Error('Could not load community reports.');
  return (data ?? []).map((row) => ({
    id: row.id,
    post_id: row.post_id,
    reporter_id: row.reporter_id,
    reason: row.reason,
    created_at: row.created_at,
    profiles: unwrapRelation(row.profiles),
    sphere_posts: unwrapRelation(row.sphere_posts),
  }));
}

export async function submitPostReport(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');

  const postId = parseSphereUuid(formData.get('postId'));
  if (!postId) return campusFail('Could not send report', 'Invalid post identifier.');

  const reason = String(formData.get('reason') ?? 'spam').trim();
  if (!reason || reason.length > 500) {
    return campusFail('Could not send report', 'Provide a reason between 1 and 500 characters.');
  }

  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not send report', 'You do not have permission to report posts.');
  }

  const supabase = await createClient();
  const { data: post, error: postError } = await supabase
    .from('sphere_posts')
    .select('id, community_id')
    .eq('id', postId)
    .maybeSingle();
  if (postError) return mapSphereDbError('report', postError);
  if (!post) return campusFail('Could not send report', 'Post not found or not visible to you.');

  const { error } = await supabase.from('sphere_reports').insert({
    post_id: postId,
    reporter_id: user.id,
    reason,
  });
  if (error) return mapSphereDbError('report', error);

  revalidatePath(`/sphere/communities/${post.community_id}`);
  return campusOk('Report received', {
    tone: 'info',
    description: 'Moderators will review this post.',
  });
}
