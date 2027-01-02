-- Sphere (SPH-05): allow moderators to read reported posts and grant least-privilege
-- SELECT on sphere_reports. Active community moderators can read reports only for
-- their own communities; global sphere.moderate and sphere.admin keep full access.
-- reports_insert remains restricted to reporter_id = auth.uid().

grant select on table public.sphere_reports to authenticated;

drop policy if exists "reports_select_mods" on public.sphere_reports;

create policy "reports_select_mods"
  on public.sphere_reports for select to authenticated
  using (
    public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or exists (
      select 1
      from public.sphere_posts p
      where p.id = sphere_reports.post_id
        and public.sphere_is_active_moderator(p.community_id)
    )
  );
