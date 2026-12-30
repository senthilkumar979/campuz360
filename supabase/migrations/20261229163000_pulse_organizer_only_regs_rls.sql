-- Pulse (PLS-05): restrict registration read/update access to the attendee,
-- the event's actual organizer, or a Pulse admin. Users with only
-- `pulse.organize` must not read or modify another organizer's registrations.

drop policy if exists "regs_select" on public.pulse_registrations;

create policy "regs_select" on public.pulse_registrations
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_permission(auth.uid(), 'pulse.admin')
    or exists (
      select 1
      from public.pulse_events e
      where e.id = event_id
        and e.organizer_id = auth.uid()
    )
  );

drop policy if exists "regs_update" on public.pulse_registrations;

create policy "regs_update" on public.pulse_registrations
  for update to authenticated
  using (
    user_id = auth.uid()
    or public.has_permission(auth.uid(), 'pulse.admin')
    or exists (
      select 1
      from public.pulse_events e
      where e.id = event_id
        and e.organizer_id = auth.uid()
    )
  )
  with check (
    (
      user_id = auth.uid()
      and status in ('registered', 'waitlisted', 'cancelled')
    )
    or public.has_permission(auth.uid(), 'pulse.admin')
    or exists (
      select 1
      from public.pulse_events e
      where e.id = event_id
        and e.organizer_id = auth.uid()
    )
  );
