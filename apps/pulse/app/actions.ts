'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { campusFail, campusOk } from '@campuz360/ui';
import { canManageEvent } from '../lib/event-auth';
import { fetchRegisteredCounts } from '../lib/event-counts';
import { parsePulseEventInput } from '../lib/event-validation';

const cancelRegistrationSchema = z.object({
  eventId: z.string().uuid(),
});

export async function createEventAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const canOrganize = await userHasPermission(user.id, 'pulse.organize');
  if (!canOrganize) {
    return campusFail('Permission denied', 'You need pulse.organize permission to create events.');
  }
  const parsed = parsePulseEventInput(formData);
  if (!parsed.ok) return campusFail('Could not create event', parsed.message);
  const supabase = await createClient();
  const { error } = await supabase.from('pulse_events').insert({
    organizer_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    location: parsed.data.location,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt,
    capacity: parsed.data.capacity,
  });
  if (error?.code === '42501') {
    return campusFail('Permission denied', 'You need pulse.organize permission to create events.');
  }
  if (error) return campusFail('Could not create event', 'Please try again in a moment.');
  revalidatePath('/pulse');
  return campusOk('Event created', { description: parsed.data.title });
}

export async function registerAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const eventId = String(formData.get('eventId'));
  const supabase = await createClient();
  const { data: event } = await supabase
    .from('pulse_events')
    .select('id, title, capacity')
    .eq('id', eventId)
    .single();
  if (!event) return campusFail('Event not found');
  const countResult = await fetchRegisteredCounts(supabase, [eventId]);
  if (!countResult.ok) return campusFail('Could not register', 'Please try again in a moment.');
  const count = countResult.counts.get(eventId) ?? 0;
  const status = count >= (event.capacity ?? 0) ? 'waitlisted' : 'registered';
  const { data: registration, error } = await supabase
    .from('pulse_registrations')
    .upsert(
      {
        event_id: eventId,
        user_id: user.id,
        status,
      },
      { onConflict: 'event_id,user_id', ignoreDuplicates: true },
    )
    .select('id')
    .maybeSingle();
  if (error?.code === '23505') {
    return campusFail('Already registered', 'You are already registered for this event.');
  }
  if (error) return campusFail('Could not register', 'Please try again in a moment.');
  if (!registration) {
    const { data: existing } = await supabase
      .from('pulse_registrations')
      .select('status')
      .eq('event_id', eventId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (existing?.status === 'cancelled') {
      return campusFail(
        'Cannot re-register',
        'Your previous registration was cancelled. Re-registration is not allowed for this event.',
      );
    }
    return campusFail('Already registered', 'You are already registered for this event.');
  }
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
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const parsed = cancelRegistrationSchema.safeParse({
    eventId: formData.get('eventId'),
  });
  if (!parsed.success) {
    return campusFail('Could not cancel registration', 'Invalid event.');
  }
  const { eventId } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('pulse_cancel_registration', {
    p_event_id: eventId,
  });
  if (error) {
    if (error.code === '42501') {
      return campusFail('Not allowed', 'You do not have permission to cancel this registration.');
    }
    if (error.code === 'P0002') {
      return campusFail('Registration not found', 'You are not registered for this event.');
    }
    if (error.code === 'P0001') {
      return campusFail('Cannot cancel registration', 'Attended registrations cannot be cancelled.');
    }
    return campusFail('Could not cancel registration', 'Please try again in a moment.');
  }
  revalidatePath('/pulse');
  revalidatePath(`/pulse/events/${eventId}`);
  const alreadyCancelled = Boolean(
    data && typeof data === 'object' && 'cancelled' in data && data.cancelled === false,
  );
  if (alreadyCancelled) {
    return campusOk('Registration already cancelled', {
      tone: 'info',
      description: 'No further changes were needed.',
    });
  }
  return campusOk('Registration cancelled', {
    tone: 'info',
    description: 'Your registration has been cancelled successfully. Re-registration is not allowed for this event.',
  });
}

export async function markAttendedAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const registrationId = String(formData.get('registrationId') ?? '').trim();
  if (!registrationId) return campusFail('Could not mark attendance', 'Missing registration.');
  const suppliedEventId = String(formData.get('eventId') ?? '').trim();
  const supabase = await createClient();
  const { data: registration, error: regError } = await supabase
    .from('pulse_registrations')
    .select('id, event_id')
    .eq('id', registrationId)
    .maybeSingle();
  if (regError || !registration) return campusFail('Could not mark attendance', 'Registration not found.');
  if (suppliedEventId && suppliedEventId !== registration.event_id) {
    return campusFail('Could not mark attendance', 'Registration does not belong to this event.');
  }
  const { data: event, error: eventError } = await supabase
    .from('pulse_events')
    .select('id, organizer_id')
    .eq('id', registration.event_id)
    .maybeSingle();
  if (eventError || !event) return campusFail('Could not mark attendance', 'Event not found.');
  const permissions = await getUserPermissions(user.id);
  if (!canManageEvent(event, user.id, permissions)) {
    return campusFail('Not authorized', 'Only the event organizer or a Pulse admin can mark attendance.');
  }
  const { data: updated, error } = await supabase
    .from('pulse_registrations')
    .update({ status: 'attended' })
    .eq('id', registration.id)
    .eq('event_id', registration.event_id)
    .select('id')
    .maybeSingle();
  if (error || !updated) return campusFail('Could not mark attendance');
  revalidatePath(`/pulse/events/${registration.event_id}`);
  return campusOk('Attendance recorded');
}

export async function updateLocationAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const eventId = String(formData.get('eventId') ?? '').trim();
  if (!eventId) return campusFail('Could not update location', 'Missing event.');
  const location = String(formData.get('location') ?? '').trim();
  if (!location) return campusFail('Could not update location', 'Enter a location.');
  const supabase = await createClient();
  const { data: event, error: eventError } = await supabase
    .from('pulse_events')
    .select('id, organizer_id')
    .eq('id', eventId)
    .maybeSingle();
  if (eventError || !event) return campusFail('Could not update location', 'Event not found.');
  const permissions = await getUserPermissions(user.id);
  if (!canManageEvent(event, user.id, permissions)) {
    return campusFail('Not authorized', 'Only the event organizer or a Pulse admin can update the location.');
  }
  const { data: updated, error } = await supabase
    .from('pulse_events')
    .update({ location })
    .eq('id', event.id)
    .select('id')
    .maybeSingle();
  if (error || !updated) return campusFail('Could not update location');
  const { data: regs } = await supabase
    .from('pulse_registrations')
    .select('user_id')
    .eq('event_id', event.id)
    .neq('status', 'cancelled');
  for (const r of regs ?? []) {
    await supabase.rpc('create_notification', {
      p_user_id: r.user_id,
      p_title: 'Event location changed',
      p_message: `New location: ${location}`,
      p_link: `/pulse/events/${event.id}`,
      p_category: 'events',
    });
  }
  revalidatePath(`/pulse/events/${event.id}`);
  return campusOk('Location updated', { description: `New location: ${location}` });
}
