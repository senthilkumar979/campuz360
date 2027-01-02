import { revalidatePath } from 'next/cache';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import {
  mapSphereDbError,
  parseCommunityId,
  parseSphereUuid,
  validateLeaveReason,
} from './sphere-errors';

async function notifyLeaveUpdate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  title: string,
  message: string,
  communityId: string,
) {
  const { error } = await supabase.rpc('create_notification', {
    p_user_id: userId,
    p_title: title,
    p_message: message,
    p_link: `/sphere/communities/${communityId}`,
    p_category: 'system',
  });
  if (error) {
    console.error('[sphere:leave] notification failed', { code: error.code, message: error.message });
  }
}

export async function leaveCommunity(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const communityId = parseCommunityId(formData.get('communityId'));
  if (!communityId) return campusFail('Could not submit leave request', 'Invalid community identifier.');
  const reason = validateLeaveReason(formData.get('reason'));
  if (!reason) {
    return campusFail('Could not submit leave request', 'Provide a reason between 3 and 500 characters.');
  }
  if (!(await userHasPermission(user.id, 'sphere.access'))) {
    return campusFail('Could not submit leave request', 'You do not have permission to request leaving.');
  }

  const supabase = await createClient();
  const [{ data: community, error: communityError }, { data: membership, error: membershipError }] =
    await Promise.all([
      supabase.from('sphere_communities').select('id, name, created_by').eq('id', communityId).maybeSingle(),
      supabase
        .from('sphere_memberships')
        .select('id, role, status')
        .eq('community_id', communityId)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);
  if (communityError) return mapSphereDbError('leave', communityError);
  if (membershipError) return mapSphereDbError('leave', membershipError);
  if (!community) return campusFail('Could not submit leave request', 'That community could not be found.');
  if (!membership || membership.status !== 'active') {
    return campusFail('Could not submit leave request', 'You are not an active member of this community.');
  }
  if (community.created_by === user.id) {
    return campusFail(
      'Could not submit leave request',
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
        'Could not submit leave request',
        'You are the only moderator. Assign or transfer moderator duties before leaving.',
      );
    }
  }

  const { error: insertError } = await supabase.from('sphere_leave_requests').insert({
    community_id: communityId,
    membership_id: membership.id,
    user_id: user.id,
    reason,
  });
  if (insertError) return mapSphereDbError('leave', insertError);

  await notifyLeaveUpdate(
    supabase,
    user.id,
    'Leave request submitted',
    `Your request to leave ${community.name} is pending moderator review.`,
    communityId,
  );
  revalidatePath('/sphere');
  revalidatePath(`/sphere/communities/${communityId}`);
  return campusOk('Leave request submitted', {
    description: `${community.name} · Pending moderator approval`,
    tone: 'warning',
  });
}

export async function decideLeaveRequest(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const requestId = parseSphereUuid(formData.get('requestId'));
  if (!requestId) return campusFail('Could not update leave request', 'Invalid leave request identifier.');
  const decision = formData.get('decision');
  if (decision !== 'approve' && decision !== 'reject') {
    return campusFail('Could not update leave request', 'Invalid leave-request decision.');
  }
  const rawNote = formData.get('decisionNote');
  const decisionNote = typeof rawNote === 'string' ? rawNote.trim() : '';
  if (decisionNote.length > 500) {
    return campusFail('Could not update leave request', 'Decision note must be 500 characters or fewer.');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('sphere_decide_leave_request', {
    p_request_id: requestId,
    p_decision: decision,
    p_decision_note: decisionNote || null,
  });
  if (error) {
    const msg = error.message || '';
    if (error.code === 'P0001' || error.code === 'P0002' || error.code === '42501') {
      return campusFail('Could not update leave request', msg || 'You cannot decide this leave request.');
    }
    return mapSphereDbError('leave_decision', error);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return campusFail('Could not update leave request', 'Leave request was not updated.');
  const approved = decision === 'approve';
  await notifyLeaveUpdate(
    supabase,
    row.requester_id,
    approved ? 'Leave request approved' : 'Leave request declined',
    approved ? 'Your community leave request was approved.' : 'Your leave request was declined; membership remains active.',
    row.community_id,
  );
  revalidatePath('/sphere');
  revalidatePath(`/sphere/communities/${row.community_id}`);
  return campusOk(approved ? 'Leave request approved' : 'Leave request declined', { tone: approved ? 'success' : 'info' });
}
