-- CON-02: Tighten connect_announcements SELECT RLS to respect audience.
-- Existing announcements_insert policy (connect.announce or connect.admin, author_id = auth.uid()) is kept unchanged.

drop policy if exists "announcements_select" on public.connect_announcements;

create policy "announcements_select"
  on public.connect_announcements
  for select
  to authenticated
  using (
    audience = 'all'
    or author_id = auth.uid()
    or public.has_permission(auth.uid(), 'connect.admin')
    or (
      audience = 'students'
      and public.has_permission(auth.uid(), 'flow.leave.submit')
    )
    or (
      audience = 'staff'
      and (
        public.has_permission(auth.uid(), 'connect.announce')
        or public.has_permission(auth.uid(), 'flow.leave.approve')
        or public.has_permission(auth.uid(), 'nexus.admin')
      )
    )
  );
