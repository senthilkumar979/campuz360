'use server';

import { revalidatePath } from 'next/cache';
import type { Permission } from '@campuz360/contracts';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { campusDateKey, campusFail, campusNowIso, campusOk, richTextToPlain, sanitizeRichText } from '@campuz360/ui';
import { checkRoomAvailability, isRoomStatus, validateAnnouncementInput, validateBuildingInput, validateMaintenanceInput, validateRoomChangeReason } from '../lib/residence';

async function requirePermissions(required: Permission[]) {
  const user = await getUser();
  if (!user) return { ok: false as const, result: campusFail('Sign in required') };
  const checks = await Promise.all(required.map((perm) => userHasPermission(user.id, perm)));
  if (!checks.some(Boolean)) return { ok: false as const, result: campusFail('Access denied', 'You do not have permission for this action.') };
  return { ok: true as const, user };
}

export async function createBuildingAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const input = validateBuildingInput(formData);
  if (!input.ok) return campusFail('Could not add building', input.error);
  const supabase = await createClient();
  const { data, error } = await supabase.from('residence_buildings').insert({ name: input.name }).select('id').single();
  if (error || !data) return campusFail('Could not add building');
  if (input.rooms > 0) {
    const rows = Array.from({ length: input.rooms }, (_, i) => ({ building_id: data.id, room_number: String(i + 1).padStart(3, '0'), capacity: 1 }));
    const { error: roomError } = await supabase.from('residence_rooms').insert(rows);
    if (roomError) return campusFail('Building added without rooms', 'Could not create the rooms.');
  }
  revalidatePath('/residence');
  return campusOk('Building added', { description: input.name });
}

export async function setRoomStatusAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const roomId = String(formData.get('roomId') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim();
  if (!roomId || !isRoomStatus(status)) return campusFail('Could not update room status', 'Select a valid room status.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_rooms').update({ status }).eq('id', roomId);
  if (error) return campusFail('Could not update room status');
  revalidatePath('/residence');
  return campusOk('Room status updated', { description: `Status is now ${status}.`, tone: status === 'maintenance' ? 'warning' : 'success' });
}

export async function allocateAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const roomId = String(formData.get('roomId') ?? '').trim();
  const residentId = String(formData.get('residentId') ?? '').trim();
  if (!roomId || !residentId) return campusFail('Could not assign resident', 'Select a room and resident.');
  const supabase = await createClient();
  const { data: room } = await supabase.from('residence_rooms').select('id, room_number, status, capacity, residence_allocations(id, checked_out_at)').eq('id', roomId).single();
  const availability = checkRoomAvailability(room);
  if (!availability.ok) return campusFail(availability.title, availability.description);
  const { error } = await supabase.from('residence_allocations').insert({ room_id: roomId, resident_id: residentId });
  if (error) return campusFail('Could not assign resident');
  const { error: roomError } = await supabase.from('residence_rooms').update({ status: 'occupied' }).eq('id', roomId);
  if (roomError) return campusFail('Resident assigned, but room status could not be updated');
  revalidatePath('/residence');
  return campusOk('Resident assigned', { description: `Room ${room!.room_number} is now occupied.` });
}

export async function checkInAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const allocationId = String(formData.get('allocationId') ?? '').trim();
  if (!allocationId) return campusFail('Could not check in', 'Missing allocation.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_allocations').update({ checked_in_at: campusNowIso() }).eq('id', allocationId);
  if (error) return campusFail('Could not check in');
  revalidatePath('/residence');
  return campusOk('Checked in', { description: 'The resident is marked as checked in.' });
}

export async function checkOutAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const allocationId = String(formData.get('allocationId') ?? '').trim();
  if (!allocationId) return campusFail('Could not check out', 'Missing allocation.');
  const supabase = await createClient();
  const { data: alloc, error: allocError } = await supabase.from('residence_allocations').select('id, room_id').eq('id', allocationId).single();
  if (allocError || !alloc) return campusFail('Allocation not found');
  const { error } = await supabase.from('residence_allocations').update({ checked_out_at: campusNowIso(), end_date: campusDateKey() }).eq('id', allocationId);
  if (error) return campusFail('Could not check out');
  const { count: remaining } = await supabase.from('residence_allocations').select('id', { count: 'exact', head: true }).eq('room_id', alloc.room_id).is('checked_out_at', null);
  const becameAvailable = (remaining ?? 0) === 0;
  if (becameAvailable) {
    const { error: roomError } = await supabase.from('residence_rooms').update({ status: 'available' }).eq('id', alloc.room_id);
    if (roomError) return campusFail('Checked out, but room status could not be updated');
  }
  revalidatePath('/residence');
  return campusOk('Checked out', { description: becameAvailable ? 'The room is available again.' : 'The resident is checked out.' });
}

export async function reportMaintenanceAction(formData: FormData) {
  const auth = await requirePermissions(['residence.access', 'residence.admin']);
  if (!auth.ok) return auth.result;
  const input = validateMaintenanceInput(formData, sanitizeRichText, richTextToPlain);
  if (!input.ok) return campusFail('Could not report issue', input.error);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_maintenance').insert({ resident_id: auth.user.id, ...input.data });
  if (error) {
    console.error('[residence:maintenance] insert failed', { code: error.code, message: error.message });
    return campusFail('Could not report issue');
  }
  revalidatePath('/residence/maintenance');
  return campusOk('Issue reported', { description: input.data.title });
}

export async function closeTicketAction(formData: FormData) {
  const auth = await requirePermissions(['residence.maintenance', 'residence.admin']);
  if (!auth.ok) return auth.result;
  const id = String(formData.get('id') ?? '').trim();
  if (!id) return campusFail('Could not close ticket', 'Missing ticket id.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_maintenance').update({ status: 'closed', closed_at: campusNowIso() }).eq('id', id);
  if (error) return campusFail('Could not close ticket');
  revalidatePath('/residence/maintenance');
  return campusOk('Ticket closed');
}

export async function roomChangeAction(formData: FormData) {
  const auth = await requirePermissions(['residence.access', 'residence.admin']);
  if (!auth.ok) return auth.result;
  const input = validateRoomChangeReason(formData);
  if (!input.ok) return campusFail('Could not submit request', input.error);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_change_requests').insert({ resident_id: auth.user.id, reason: input.reason });
  if (error) return campusFail('Could not submit request');
  revalidatePath('/residence');
  revalidatePath('/residence/change-requests');
  return campusOk('Room change requested', { description: 'Housing staff will review your request.' });
}

export async function buildingAnnouncementAction(formData: FormData) {
  const auth = await requirePermissions(['residence.admin']);
  if (!auth.ok) return auth.result;
  const input = validateAnnouncementInput(formData);
  if (!input.ok) return campusFail('Could not publish alert', input.error);
  const supabase = await createClient();
  const { error } = await supabase.from('residence_announcements').insert({ building_id: input.buildingId, author_id: auth.user.id, title: input.title, content: input.content });
  if (error) return campusFail('Could not publish alert');
  revalidatePath('/residence');
  return campusOk('Building alert published', { share: { from: 'Residence', note: input.content.slice(0, 120), name: input.title, href: '/residence' } });
}
