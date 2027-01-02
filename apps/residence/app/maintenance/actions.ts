'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { campusFail, campusNowIso, campusOk } from '@campuz360/ui';
import {
  canManageMaintenance,
  maintenanceStatusUpdateSchema,
  resolveTicketTransition,
} from '@/lib/maintenance';

export async function updateTicketStatusAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');

  const permissions = await getUserPermissions(user.id);
  if (!canManageMaintenance(permissions)) {
    return campusFail('Access denied', 'Only maintenance staff can update ticket status.');
  }

  const parsed = maintenanceStatusUpdateSchema.safeParse({
    id: formData.get('id'),
    status: formData.get('status'),
  });
  if (!parsed.success) {
    return campusFail('Invalid request', 'Choose a valid ticket and status.');
  }

  const supabase = await createClient();
  const { data: ticket, error: fetchError } = await supabase
    .from('residence_maintenance')
    .select('id, status')
    .eq('id', parsed.data.id)
    .maybeSingle();

  if (fetchError || !ticket) {
    return campusFail('Ticket not found', 'This maintenance ticket could not be loaded.');
  }

  const nextStatus = resolveTicketTransition(ticket.status, parsed.data.status);
  if (!nextStatus) {
    return campusFail('Invalid status change', 'This ticket cannot move to the selected status.');
  }

  const patch =
    nextStatus === 'closed'
      ? { status: 'closed' as const, closed_at: campusNowIso() }
      : { status: 'in_progress' as const };

  const { data: updated, error: updateError } = await supabase
    .from('residence_maintenance')
    .update(patch)
    .eq('id', parsed.data.id)
    .eq('status', ticket.status)
    .select('id')
    .maybeSingle();

  if (updateError || !updated) {
    if (updateError) {
      console.error('[residence:maintenance] status update failed', {
        code: updateError.code,
        message: updateError.message,
      });
    }
    return campusFail('Could not update ticket', 'Please refresh and try again.');
  }

  revalidatePath('/residence/maintenance');
  return nextStatus === 'in_progress'
    ? campusOk('Ticket in progress', { description: 'The resident can now see this update.' })
    : campusOk('Ticket closed');
}
