-- Sphere: authors and moderators can edit community posts.
grant update (title, body) on table public.sphere_posts to authenticated;

drop policy if exists "posts_update_author_or_mods" on public.sphere_posts;

create policy "posts_update_author_or_mods"
  on public.sphere_posts for update to authenticated
  using (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or exists (
      select 1 from public.sphere_memberships m
      where m.community_id = community_id
        and m.user_id = auth.uid()
        and m.role = 'moderator'
        and m.status = 'active'
    )
  )
  with check (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or exists (
      select 1 from public.sphere_memberships m
      where m.community_id = community_id
        and m.user_id = auth.uid()
        and m.role = 'moderator'
        and m.status = 'active'
    )
  );
