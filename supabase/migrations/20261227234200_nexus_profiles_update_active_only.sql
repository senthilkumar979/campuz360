-- NEX-03: Require active profile for self-updates on public.profiles.
-- Column-level grants live in 20261226215500_nexus_grant_dml_privileges.sql
-- and is_active protection trigger lives in 20261226201000_nexus_protect_profile_is_active.sql.

drop policy if exists "profiles_update_own" on public.profiles;

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (
    (id = auth.uid() and is_active = true)
    or public.has_permission(auth.uid(), 'nexus.admin')
  )
  with check (
    (id = auth.uid() and is_active = true)
    or public.has_permission(auth.uid(), 'nexus.admin')
  );
