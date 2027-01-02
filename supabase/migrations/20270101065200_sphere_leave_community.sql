-- Sphere (SPH-04): allow active non-creator members to leave a community
-- by deleting their own membership row. Sole moderators are blocked until
-- another active moderator exists. Existing posts_select RLS hides private
-- community posts as soon as the active membership row is removed.

grant delete on table public.sphere_memberships to authenticated;

drop policy if exists "memberships_delete_self" on public.sphere_memberships;

create policy "memberships_delete_self"
  on public.sphere_memberships for delete to authenticated
  using (
    user_id = auth.uid()
    and status = 'active'
    and public.has_permission(auth.uid(), 'sphere.access')
    and not exists (
      select 1
      from public.sphere_communities c
      where c.id = sphere_memberships.community_id
        and c.created_by = auth.uid()
    )
    and (
      role <> 'moderator'
      or exists (
        select 1
        from public.sphere_memberships m
        where m.community_id = sphere_memberships.community_id
          and m.role = 'moderator'
          and m.status = 'active'
          and m.user_id <> auth.uid()
      )
    )
  );
