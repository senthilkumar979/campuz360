-- Residence (RES-04): add WITH CHECK to maint_update_staff and restrict transitions.
-- Staff (residence.maintenance or residence.admin) may move open/in_progress tickets to in_progress/closed.
-- Public get_user_permissions enforces profiles.is_active = true, blocking suspended staff.

drop policy if exists "maint_update_staff" on public.residence_maintenance;

create policy "maint_update_staff"
  on public.residence_maintenance for update to authenticated
  using (
    (
      public.has_permission(auth.uid(), 'residence.maintenance') is true
      or public.has_permission(auth.uid(), 'residence.admin') is true
    )
    and status in ('open', 'in_progress')
  )
  with check (
    (
      public.has_permission(auth.uid(), 'residence.maintenance') is true
      or public.has_permission(auth.uid(), 'residence.admin') is true
    )
    and status in ('in_progress', 'closed')
  );
