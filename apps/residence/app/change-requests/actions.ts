'use server';

import { revalidatePath } from 'next/cache';
import { createClient, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import { getActiveResidentUser } from '../../lib/active-user';
import { changeRequestDecisionSchema, resolveChangeRequestStatus } from '../../lib/change-requests';

export async function decideRoomChangeAction(formData: FormData) {
  const user = await getActiveResidentUser();
  if (!user) return campusFail('Sign in required');

  const isAdmin = await userHasPermission(user.id, 'residence.admin');
  if (!isAdmin) {
    return campusFail('Not allowed', 'Only housing admins can decide room-change requests.');
  }

  const parsed = changeRequestDecisionSchema.safeParse({
    requestId: formData.get('requestId'),
    decision: formData.get('decision'),
  });
  if (!parsed.success) {
    return campusFail('Invalid request', 'Choose approve or reject for a valid room-change request.');
  }

  const supabase = await createClient();
  const { data: requestRow, error: fetchError } = await supabase
    .from('residence_change_requests')
    .select('id, status')
    .eq('id', parsed.data.requestId)
    .maybeSingle();

  if (fetchError || !requestRow) {
    return campusFail('Request not found', 'This room-change request could not be loaded.');
  }

  const nextStatus = resolveChangeRequestStatus(requestRow.status, parsed.data.decision);
  if (!nextStatus) {
    return campusFail('Already decided', 'Only pending room-change requests can be updated.');
  }

  const { data: updated, error: updateError } = await supabase
    .from('residence_change_requests')
    .update({ status: nextStatus })
    .eq('id', parsed.data.requestId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (updateError || !updated) {
    return campusFail('Could not update request', 'Please refresh and try again.');
  }

  revalidatePath('/residence/change-requests');
  revalidatePath('/residence');

  return nextStatus === 'approved'
    ? campusOk('Request approved', {
        description: 'Status updated. Room allocation remains a separate step on Housing.',
      })
    : campusOk('Request rejected', {
        description: 'The resident can see the updated status.',
        tone: 'warning',
      });
}
