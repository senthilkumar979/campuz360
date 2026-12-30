-- Residence: block suspended users from reading or submitting room-change requests via RLS.
-- public.has_permission calls public.get_user_permissions, which enforces profiles.is_active = true.
-- Preserves change_req_update_admin (already requires has_permission('residence.admin') is true).

drop policy if exists "change_req_select" on public.residence_change_requests;
create policy "change_req_select"
  on public.residence_change_requests for select to authenticated
  using (
    (
      resident_id = auth.uid()
      and public.has_permission(auth.uid(), 'residence.access') is true
    )
    or public.has_permission(auth.uid(), 'residence.admin') is true
  );

drop policy if exists "change_req_insert" on public.residence_change_requests;
create policy "change_req_insert"
  on public.residence_change_requests for insert to authenticated
  with check (
    resident_id = auth.uid()
    and (
      public.has_permission(auth.uid(), 'residence.access') is true
      or public.has_permission(auth.uid(), 'residence.admin') is true
    )
  );
