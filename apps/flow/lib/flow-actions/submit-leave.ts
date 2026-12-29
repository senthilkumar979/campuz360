import { redirect } from 'next/navigation';
import { leaveRequestSchema } from '@campuz360/contracts';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, userHasPermission } from '@campuz360/auth/server';
import { leaveRequestFeedbackCode, todayIsoDate } from '../action-feedback';
import { isLeaveType } from '../leave-types';
import { getFlowActiveUser } from './active-user';
import { revalidateFlowPaths } from './shared';

export async function submitLeave(formData: FormData): Promise<void> {
  const dateFrom = formData.get('dateFrom');
  const dateTo = formData.get('dateTo');
  const reason = formData.get('reason');
  const leaveType = formData.get('leaveType');
  const parsed = leaveRequestSchema.safeParse({
    dateFrom,
    dateTo,
    reason: typeof reason === 'string' ? reason.trim() : reason,
  });
  const validationError = leaveRequestFeedbackCode({
    issues: parsed.success ? null : parsed.error.issues,
    dateFrom,
    dateTo,
    reason: typeof reason === 'string' ? reason.trim() : reason,
    leaveType,
    today: todayIsoDate(),
  });
  if (validationError) {
    revalidateFlowPaths();
    redirect(`/?leaveError=${validationError}`);
  }
  if (!parsed.success) {
    revalidateFlowPaths();
    redirect('/?leaveError=invalid_leave_request');
  }
  if (!isLeaveType(leaveType)) {
    revalidateFlowPaths();
    redirect('/?leaveError=invalid_leave_type');
  }

  const user = await getFlowActiveUser();
  if (!user) {
    revalidateFlowPaths();
    redirect(shellUrl(NEXUS_LOGIN_PATH));
  }
  if (!(await userHasPermission(user.id, 'flow.leave.submit'))) {
    revalidateFlowPaths();
    redirect('/?leaveError=permission');
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('flow_requests')
    .insert({
      requester_id: user.id,
      type: leaveType,
      date_from: parsed.data.dateFrom,
      date_to: parsed.data.dateTo,
      reason: parsed.data.reason,
      status: 'pending',
      current_stage: 'advisor',
    })
    .select('id')
    .single();
  if (error || !data) {
    console.error('[flow:submit] flow_requests insert failed', {
      code: error?.code ?? 'missing_row',
      message: error?.message ?? 'Insert returned no request row',
    });
    revalidateFlowPaths();
    redirect('/?leaveError=submit');
  }

  const { error: eventError } = await supabase.from('flow_approval_events').insert({
    request_id: data.id,
    actor_id: user.id,
    action: 'submit',
    stage: 'advisor',
  });
  if (eventError) {
    console.error('[flow:submit] flow_approval_events insert failed', {
      code: eventError.code,
      message: eventError.message,
    });
    revalidateFlowPaths();
    redirect('/?leaveError=event_write');
  }

  const { error: notificationError } = await supabase.rpc('create_notification', {
    p_user_id: user.id,
    p_title: 'Leave request submitted',
    p_message: 'Your leave request is pending advisor approval.',
    p_link: `/flow/requests/${data.id}`,
    p_category: 'workflow',
  });
  if (notificationError) {
    console.error('[flow:submit] notification failed', {
      code: notificationError.code,
      message: notificationError.message,
    });
  }

  revalidateFlowPaths();
  redirect('/?leaveSuccess=1');
}
