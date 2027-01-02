-- Pulse (PLS-03): atomic waitlist promotion on cancellation and stricter regs_update RLS.
-- Removes self-service UPDATE from pulse_registrations (prevents self-promotion,
-- self-attendance, and direct cancellation bypassing FIFO waitlist promotion).
-- All cancellations go through public.pulse_cancel_registration.

drop policy if exists "regs_update" on public.pulse_registrations;

create policy "regs_update" on public.pulse_registrations
  for update to authenticated
  using (
    public.has_permission(auth.uid(), 'pulse.admin')
    or exists (
      select 1
      from public.pulse_events e
      where e.id = event_id
        and e.organizer_id = auth.uid()
    )
  )
  with check (
    status <> 'cancelled'
    and (
      public.has_permission(auth.uid(), 'pulse.admin')
      or exists (
        select 1
        from public.pulse_events e
        where e.id = event_id
          and e.organizer_id = auth.uid()
      )
    )
  );

create index if not exists idx_pulse_registrations_waitlist_queue
  on public.pulse_registrations (event_id, created_at asc, id asc)
  where status = 'waitlisted';

create or replace function public.pulse_cancel_registration(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_event record;
  v_own_reg record;
  v_occupied_seats bigint;
  v_promoted record;
  v_was_promoted boolean := false;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Sign in required'
      using errcode = '42501';
  end if;

  if p_event_id is null then
    raise exception 'Choose a valid event.'
      using errcode = '22023';
  end if;

  -- get_user_permissions enforces profiles.is_active = true, so suspended users fail.
  if not coalesce(public.has_permission(v_user_id, 'pulse.access'), false) then
    raise exception 'Not allowed.'
      using errcode = '42501';
  end if;

  -- Lock the event row first to serialize concurrent cancellations for the same event
  -- and maintain deterministic FIFO ordering without deadlocks.
  select e.id, e.title, e.capacity
  into v_event
  from public.pulse_events e
  where e.id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  select r.id, r.status
  into v_own_reg
  from public.pulse_registrations r
  where r.event_id = p_event_id
    and r.user_id = v_user_id
  for update;

  if not found then
    raise exception 'Registration not found.'
      using errcode = 'P0002';
  end if;

  if v_own_reg.status = 'attended' then
    raise exception 'Attended registrations cannot be cancelled.'
      using errcode = 'P0001';
  end if;

  -- Idempotent repeat cancel: do not promote or notify again.
  if v_own_reg.status = 'cancelled' then
    return pg_catalog.jsonb_build_object(
      'eventId', p_event_id,
      'cancelled', false,
      'previousStatus', 'cancelled',
      'promoted', false
    );
  end if;

  update public.pulse_registrations
  set status = 'cancelled'
  where id = v_own_reg.id;

  if v_own_reg.status = 'registered' then
    select count(*)
    into v_occupied_seats
    from public.pulse_registrations r
    where r.event_id = p_event_id
      and r.status in ('registered', 'attended');

    if v_occupied_seats < v_event.capacity then
      -- Use FOR UPDATE (not SKIP LOCKED) because the event lock already serializes
      -- cancellations and must never skip an older eligible waitlisted student.
      select r.id, r.user_id
      into v_promoted
      from public.pulse_registrations r
      where r.event_id = p_event_id
        and r.status = 'waitlisted'
      order by r.created_at asc, r.id asc
      limit 1
      for update;

      if found then
        update public.pulse_registrations
        set status = 'registered'
        where id = v_promoted.id;

        v_was_promoted := true;

        -- Notify in the same transaction so notification failures roll back
        -- cancellation and promotion atomically.
        perform public.create_notification(
          v_promoted.user_id,
          'You are off the waitlist',
          pg_catalog.format('A seat opened for %s. You are now registered.', v_event.title),
          pg_catalog.format('/pulse/events/%s', p_event_id),
          'events'
        );
      end if;
    end if;
  end if;

  return pg_catalog.jsonb_build_object(
    'eventId', p_event_id,
    'cancelled', true,
    'previousStatus', v_own_reg.status,
    'promoted', v_was_promoted
  );
end;
$$;

revoke execute on function public.pulse_cancel_registration(uuid) from public, anon;
grant execute on function public.pulse_cancel_registration(uuid) to authenticated;
