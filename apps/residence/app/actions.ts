'use server';

import { revalidatePath } from 'next/cache';
import { maintenanceRequestSchema } from '@campuz360/contracts';
import { createClient, getActiveUser } from '@campuz360/auth/server';
import { campusDateKey, campusFail, campusNowIso, campusOk, richTextToPlain, sanitizeRichText } from '@campuz360/ui';

export async function createBuildingAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const name = String(formData.get('name') ?? '').trim();
  if (!name) return campusFail('Could not add building', 'Enter a building name.');
  const rooms = Number(formData.get('rooms') ?? 0);
  const supabase = await createClient();
  const { data, error } = await supabase.from('residence_buildings').insert({ name }).select('id').single();
  if (error || !data) return campusFail('Could not add building');
  if (rooms > 0) {
    const rows = Array.from({ length: rooms }, (_, i) => ({
      building_id: data.id,
      room_number: String(i + 1).padStart(3, '0'),
      capacity: 1,
    }));
    await supabase.from('residence_rooms').insert(rows);
  }
  revalidatePath('/residence');
  return campusOk('Building added', { description: name });
}

export async function setRoomStatusAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const status = String(formData.get('status'));
  const supabase = await createClient();
  const { error } = await supabase.from('residence_rooms').update({ status }).eq('id', String(formData.get('roomId')));
  if (error) return campusFail('Could not update room status');
  revalidatePath('/residence');
  return campusOk('Room status updated', {
    description: `Status is now ${status}.`,
    tone: status === 'maintenance' ? 'warning' : 'success',
  });
}

export async function allocateAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const roomId = String(formData.get('roomId'));
  const residentId = String(formData.get('residentId'));
  const { data: room } = await supabase.from('residence_rooms').select('*, residence_allocations(count)').eq('id', roomId).single();
  const occupied = room?.residence_allocations?.[0]?.count ?? 0;
  if (!room) return campusFail('Room not found');
  if (room.status === 'maintenance') {
    return campusFail('Room unavailable', 'This room is under maintenance.');
  }
  if (occupied >= (room.capacity ?? 0)) {
    return campusFail('Room full', 'This room has no remaining capacity.');
  }
  const { error } = await supabase.from('residence_allocations').insert({ room_id: roomId, resident_id: residentId });
  if (error) return campusFail('Could not assign resident');
  await supabase.from('residence_rooms').update({ status: 'occupied' }).eq('id', roomId);
  revalidatePath('/residence');
  return campusOk('Resident assigned', { description: `Room ${room.room_number} is now occupied.` });
}

export async function checkInAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase
    .from('residence_allocations')
    .update({ checked_in_at: campusNowIso() })
    .eq('id', String(formData.get('allocationId')));
  if (error) return campusFail('Could not check in');
  revalidatePath('/residence');
  return campusOk('Checked in', { description: 'The resident is marked as checked in.' });
}

export async function checkOutAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const allocationId = String(formData.get('allocationId'));
  const { data: alloc } = await supabase.from('residence_allocations').select('*').eq('id', allocationId).single();
  const { error } = await supabase
    .from('residence_allocations')
    .update({ checked_out_at: campusNowIso(), end_date: campusDateKey() })
    .eq('id', allocationId);
  if (error) return campusFail('Could not check out');
  if (alloc) await supabase.from('residence_rooms').update({ status: 'available' }).eq('id', alloc.room_id);
  revalidatePath('/residence');
  return campusOk('Checked out', { description: 'The room is available again.' });
}

export async function reportMaintenanceAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const description = sanitizeRichText(String(formData.get('description') ?? ''));
  if (richTextToPlain(description).length < 3) return campusFail('Could not report issue', 'Describe the issue in a bit more detail.');
  const parsed = maintenanceRequestSchema.safeParse({
    title: formData.get('title'),
    description,
    location: formData.get('location'),
  });
  if (!parsed.success) return campusFail('Could not report issue', 'Add a title, location, and description.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_maintenance').insert({ resident_id: user.id, ...parsed.data });
  if (error) return campusFail('Could not report issue');
  revalidatePath('/residence/maintenance');
  return campusOk('Issue reported', { description: parsed.data.title });
}

export async function closeTicketAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase
    .from('residence_maintenance')
    .update({ status: 'closed', closed_at: campusNowIso() })
    .eq('id', String(formData.get('id')));
  if (error) return campusFail('Could not close ticket');
  revalidatePath('/residence/maintenance');
  return campusOk('Ticket closed');
}

export async function roomChangeAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const reason = String(formData.get('reason') ?? '').trim();
  if (!reason) return campusFail('Could not submit request', 'Add a reason for the room change.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_change_requests').insert({
    resident_id: user.id,
    reason,
  });
  if (error) return campusFail('Could not submit request');
  revalidatePath('/residence');
  return campusOk('Room change requested', { description: 'Housing staff will review your request.' });
}

export async function buildingAnnouncementAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const title = String(formData.get('title') ?? '').trim();
  const content = String(formData.get('content') ?? '').trim();
  if (!title || !content) return campusFail('Could not publish alert', 'Add a title and message.');
  const supabase = await createClient();
  const { error } = await supabase.from('residence_announcements').insert({
    building_id: String(formData.get('buildingId')),
    author_id: user.id,
    title,
    content,
  });
  if (error) return campusFail('Could not publish alert');
  revalidatePath('/residence');
  return campusOk('Building alert published', {
    share: { from: 'Residence', note: content.slice(0, 120), name: title, href: '/residence' },
  });
}
