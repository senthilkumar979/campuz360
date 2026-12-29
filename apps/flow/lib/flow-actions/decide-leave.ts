import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, userHasPermission } from '@campuz360/auth/server';
import { revalidatePath } from 'next/cache';
import { getFlowActiveUser } from './active-user';
import { revalidateFlowPaths } from './shared';

export async function decideLeave(formData: FormData): Promise<void> {
  const user = await getFlowActiveUser();
  if (!user) {
    revalidateFlowPaths();
    redirect(shellUrl(NEXUS_LOGIN_PATH));
  }
  const canApprove =
    (await userHasPermission(user.id, 'flow.leave.approve')) ||
    (await userHasPermission(user.id, 'flow.admin'));
  if (!canApprove) {
    revalidateFlowPaths();
    redirect('/tasks?decisionError=permission');
  }

  const id = String(formData.get('requestId') ?? '');
  const decision = String(formData.get('decision') ?? '');
  const comment = String(formData.get('comment') ?? '');
  if (!id || (decision !== 'approve' && decision !== 'reject')) {
    revalidateFlowPaths();
    redirect('/tasks?decisionError=decision');
  }

  const supabase = await createClient();
  const { data: req, error: requestError } = await supabase
    .from('flow_requests')
    .select('id, requester_id, status, current_stage')
    .eq('id', id)
    .single();
  if (requestError || !req) {
    console.error('[flow:decision] flow_requests read failed', {
      code: requestError?.code ?? 'missing_row',
      message: requestError?.message ?? 'Request row was not found',
    });
    revalidateFlowPaths();
    redirect('/tasks?decisionError=decision');
  }

  const currentStage = req.current_stage;
  const currentStatus = req.status;
  if (
    !(
      (currentStage === 'advisor' && currentStatus === 'pending') ||
      (currentStage === 'registrar' && currentStatus === 'advisor_approved')
    )
  ) {
    revalidateFlowPaths();
    redirect('/tasks?decisionError=decision');
  }

  let nextStatus: string;
  let nextStage: string;
  let eventAction: 'approve' | 'reject';
  const eventStage = currentStage;
  if (decision === 'reject') {
    nextStatus = 'rejected';
    nextStage = 'done';
    eventAction = 'reject';
  } else if (currentStage === 'advisor') {
    nextStatus = 'advisor_approved';
    nextStage = 'registrar';
    eventAction = 'approve';
  } else {
    nextStatus = 'completed';
    nextStage = 'done';
    eventAction = 'approve';
  }

  const { data: updated, error: updateError } = await supabase
    .from('flow_requests')
    .update({ status: nextStatus, current_stage: nextStage })
    .eq('id', id)
    .eq('current_stage', currentStage)
    .eq('status', currentStatus)
    .select('id')
    .single();
  if (updateError || !updated) {
    console.error('[flow:decision] flow_requests update failed', {
      code: updateError?.code ?? 'missing_row',
      message: updateError?.message ?? 'Update returned no request row',
    });
    revalidateFlowPaths();
    redirect('/tasks?decisionError=decision');
  }

  const { error: eventError } = await supabase.from('flow_approval_events').insert({
    request_id: id,
    actor_id: user.id,
    action: eventAction,
    stage: eventStage,
    comment,
  });
  if (eventError) {
    console.error('[flow:decision] flow_approval_events insert failed', {
      code: eventError.code,
      message: eventError.message,
    });
    revalidateFlowPaths();
    redirect('/tasks?decisionError=decision');
  }

  const { error: notificationError } = await supabase.rpc('create_notification', {
    p_user_id: req.requester_id,
    p_title: 'Leave request updated',
    p_message: `Your request was ${decision === 'reject' ? 'rejected' : 'approved'}.`,
    p_link: `/flow/requests/${id}`,
    p_category: 'workflow',
  });
  if (notificationError) {
    console.error('[flow:decision] notification failed', {
      code: notificationError.code,
      message: notificationError.message,
    });
  }

  revalidateFlowPaths();
  revalidatePath(`/flow/requests/${id}`);
}
