'use server';

import { revalidatePath } from 'next/cache';
import { eventCreateSchema } from '@campuz360/contracts';
import { createClient, getActiveUser } from '@campuz360/auth/server';
import { campusDateTimeLocalToZoneIso, campusFail, campusOk, sanitizeRichText } from '@campuz360/ui';

export async function createEventAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const parsed = eventCreateSchema.safeParse({
    title: formData.get('title'),
    description: sanitizeRichText(String(formData.get('description') ?? '')),
    location: formData.get('location'),
    startsAt: formData.get('startsAt'),
    endsAt: formData.get('endsAt'),
    capacity: Number(formData.get('capacity')),
  });
  if (!parsed.success) return campusFail('Could not create event', 'Check the title, schedule, and capacity.');
  const startsAt = campusDateTimeLocalToZoneIso(parsed.data.startsAt);
  const endsAt = campusDateTimeLocalToZoneIso(parsed.data.endsAt);
  if (!startsAt || !endsAt) return campusFail('Could not create event', 'Use valid start and end times.');
  const supabase = await createClient();
  const { error } = await supabase.from('pulse_events').insert({
    organizer_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    location: parsed.data.location,
    starts_at: startsAt,
    ends_at: endsAt,
    capacity: parsed.data.capacity,
  });
  if (error) return campusFail('Could not create event', 'Please try again in a moment.');
  revalidatePath('/pulse');
  return campusOk('Event created', { description: parsed.data.title });
}

export async function registerAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const eventId = String(formData.get('eventId'));
  const supabase = await createClient();
  const { data: event } = await supabase.from('pulse_events').select('*, pulse_registrations(count)').eq('id', eventId).single();
  if (!event) return campusFail('Event not found');
  const count = event.pulse_registrations?.[0]?.count ?? 0;
  const status = count >= (event.capacity ?? 0) ? 'waitlisted' : 'registered';
  const { error } = await supabase.from('pulse_registrations').upsert({
    event_id: eventId,
    user_id: user.id,
    status,
  });
  if (error) return campusFail('Could not register', 'Please try again in a moment.');
  await supabase.rpc('create_notification', {
    p_user_id: user.id,
    p_title: status === 'registered' ? 'You are registered' : 'Waitlisted',
    p_message: `Event: ${event.title}`,
    p_link: `/pulse/events/${eventId}`,
    p_category: 'events',
  });
  revalidatePath('/pulse');
  revalidatePath(`/pulse/events/${eventId}`);
  if (status === 'waitlisted') {
    return campusOk('Waitlisted', {
      description: `${event.title} is full. You are on the waiting list.`,
      tone: 'warning',
    });
  }
  return campusOk('You are registered', { description: event.title });
}

export async function cancelRegistrationAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase
    .from('pulse_registrations')
    .update({ status: 'cancelled' })
    .eq('event_id', String(formData.get('eventId')))
    .eq('user_id', user.id);
  if (error) return campusFail('Could not cancel registration');
  revalidatePath('/pulse');
  return campusOk('Registration cancelled', { tone: 'info', description: 'You can register again if seats remain.' });
}

export async function markAttendedAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { error } = await supabase
    .from('pulse_registrations')
    .update({ status: 'attended' })
    .eq('id', String(formData.get('registrationId')));
  if (error) return campusFail('Could not mark attendance');
  revalidatePath(`/pulse/events/${formData.get('eventId')}`);
  return campusOk('Attendance recorded');
}

export async function updateLocationAction(formData: FormData) {
  const user = await getActiveUser();
  if (!user) return campusFail('Sign in required');
  const eventId = String(formData.get('eventId'));
  const location = String(formData.get('location'));
  if (!location.trim()) return campusFail('Could not update location', 'Enter a location.');
  const supabase = await createClient();
  const { error } = await supabase.from('pulse_events').update({ location }).eq('id', eventId);
  if (error) return campusFail('Could not update location');
  const { data: regs } = await supabase.from('pulse_registrations').select('user_id').eq('event_id', eventId).neq('status', 'cancelled');
  for (const r of regs ?? []) {
    await supabase.rpc('create_notification', {
      p_user_id: r.user_id,
      p_title: 'Event location changed',
      p_message: `New location: ${location}`,
      p_link: `/pulse/events/${eventId}`,
      p_category: 'events',
    });
  }
  revalidatePath(`/pulse/events/${eventId}`);
  return campusOk('Location updated', { description: `New location: ${location}` });
}
