'use server';

import { revalidatePath } from 'next/cache';
import { leaveRequestSchema } from '@campuz360/contracts';
import { createClient, getUser, getUserPermissions,getActiveUser } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import { canApproveFlow, resolveDecisionTransition } from '../lib/decide';

export async function submitLeaveAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required', 'Sign in to submit a leave request.');
  const parsed = leaveRequestSchema.safeParse({
    dateFrom: formData.get('dateFrom'),
    dateTo: formData.get('dateTo'),
    reason: formData.get('reason'),
  });
  if (!parsed.success) return campusFail('Could not submit leave', 'Add the dates and a reason.');

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('flow_requests')
    .insert({
      requester_id: user.id,
      date_from: parsed.data.dateFrom,
      date_to: parsed.data.dateTo,
      reason: parsed.data.reason,
      status: 'pending',
      current_stage: 'advisor',
    })
    .select('id')
    .single();
  if (error || !data) return campusFail('Could not submit leave', 'Please try again in a moment.');

  await supabase.from('flow_approval_events').insert({
    request_id: data.id,
    actor_id: user.id,
    action: 'submit',
    stage: 'advisor',
  });

  await supabase.rpc('create_notification', {
    p_user_id: user.id,
    p_title: 'Leave request submitted',
    p_message: 'Your leave request is pending advisor approval.',
    p_link: `/flow/requests/${data.id}`,
    p_category: 'workflow',
  });

  revalidatePath('/flow');
  revalidatePath('/flow/tasks');
  return campusOk('Leave request submitted', {
    description: 'Your request is pending advisor approval.',
  });
}

export async function decideRequestAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const permissions = await getUserPermissions(user.id);
  if (!canApproveFlow(permissions)) {
    return campusFail('Not authorized', 'Only approvers can decide leave requests.');
  }
  const id = String(formData.get('requestId') ?? '').trim();
  const decision = String(formData.get('decision') ?? '').trim();
  const comment = String(formData.get('comment') ?? '').trim();
  if (!id || (decision !== 'approve' && decision !== 'reject')) {
    return campusFail('Invalid decision request');
  }

  const supabase = await createClient();
  const { data: req } = await supabase
    .from('flow_requests')
    .select('id, requester_id, status, current_stage')
    .eq('id', id)
    .single();
  if (!req) return campusFail('Request not found');

  const transition = resolveDecisionTransition(req, decision);
  if (!transition) {
    return campusFail('Request cannot be decided', 'This request is no longer awaiting that action.');
  }

  const { data: updated, error: updateError } = await supabase
    .from('flow_requests')
    .update({ status: transition.nextStatus, current_stage: transition.nextStage })
    .eq('id', id)
    .eq('status', req.status)
    .eq('current_stage', req.current_stage)
    .select('id')
    .maybeSingle();
  if (updateError || !updated) {
    return campusFail('Could not update request', 'Please refresh and try again.');
  }

  const { error: eventError } = await supabase.from('flow_approval_events').insert({
    request_id: id,
    actor_id: user.id,
    action: transition.eventAction,
    stage: transition.eventStage,
    comment,
  });
  if (eventError) {
    return campusFail('Could not record decision history', 'Please contact an administrator.');
  }

  await supabase.rpc('create_notification', {
    p_user_id: req.requester_id,
    p_title: 'Leave request updated',
    p_message: `Your request was ${transition.eventAction === 'reject' ? 'rejected' : 'approved'}.`,
    p_link: `/flow/requests/${id}`,
    p_category: 'workflow',
  });

  revalidatePath('/flow');
  revalidatePath('/flow/tasks');
  revalidatePath(`/flow/requests/${id}`);
  return campusOk(transition.eventAction === 'reject' ? 'Leave request rejected' : 'Leave request approved', {
    description:
      transition.eventAction === 'reject' ? 'The requester will see the rejection.' : 'The request moved to the next stage.',
    tone: transition.eventAction === 'reject' ? 'warning' : 'success',
  });
}
