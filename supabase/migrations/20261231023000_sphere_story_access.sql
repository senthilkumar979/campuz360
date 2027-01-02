create or replace function public.sphere_is_active_moderator(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sphere_memberships m
    where m.community_id = p_community_id
      and m.user_id = auth.uid()
      and m.role = 'moderator'
      and m.status = 'active'
  );
$$;

revoke all on function public.sphere_is_active_moderator(uuid) from public, anon;
grant execute on function public.sphere_is_active_moderator(uuid) to authenticated;

drop policy if exists "communities_update_mods" on public.sphere_communities;
create policy "communities_update_mods"
  on public.sphere_communities for update to authenticated
  using (
    created_by = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_communities.id)
  )
  with check (
    created_by = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_communities.id)
  );

drop policy if exists "memberships_select" on public.sphere_memberships;
create policy "memberships_select"
  on public.sphere_memberships for select to authenticated
  using (
    status = 'active'
    or user_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_memberships.community_id)
  );

drop policy if exists "memberships_insert" on public.sphere_memberships;
create policy "memberships_insert"
  on public.sphere_memberships for insert to authenticated
  with check (
    (
      user_id = auth.uid()
      and role = 'member'
      and status = (
        select case when c.is_private then 'pending' else 'active' end
        from public.sphere_communities c
        where c.id = sphere_memberships.community_id
      )
    )
    or (
      user_id = auth.uid()
      and role = 'moderator'
      and status = 'active'
      and exists (
        select 1
        from public.sphere_communities c
        where c.id = sphere_memberships.community_id
          and c.created_by = auth.uid()
      )
    )
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
  );

drop policy if exists "memberships_update_mods" on public.sphere_memberships;
create policy "memberships_update_mods"
  on public.sphere_memberships for update to authenticated
  using (
    public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_memberships.community_id)
  )
  with check (
    public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_memberships.community_id)
  );

revoke update on public.sphere_memberships from public, anon, authenticated;
grant update (status) on public.sphere_memberships to authenticated;

drop policy if exists "posts_select" on public.sphere_posts;
create policy "posts_select"
  on public.sphere_posts for select to authenticated
  using (
    exists (
      select 1
      from public.sphere_communities c
      where c.id = sphere_posts.community_id
        and (
          not c.is_private
          or exists (
            select 1
            from public.sphere_memberships m
            where m.community_id = c.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    )
  );

drop policy if exists "posts_insert" on public.sphere_posts;
create policy "posts_insert"
  on public.sphere_posts for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from public.sphere_memberships m
      where m.community_id = sphere_posts.community_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

drop policy if exists "posts_update_author_or_mods" on public.sphere_posts;
create policy "posts_update_author_or_mods"
  on public.sphere_posts for update to authenticated
  using (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_posts.community_id)
  )
  with check (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_posts.community_id)
  );

drop policy if exists "posts_delete_mods" on public.sphere_posts;
create policy "posts_delete_mods"
  on public.sphere_posts for delete to authenticated
  using (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_posts.community_id)
  );

drop policy if exists "comments_select" on public.sphere_comments;
create policy "comments_select"
  on public.sphere_comments for select to authenticated
  using (
    exists (
      select 1
      from public.sphere_posts p
      join public.sphere_communities c on c.id = p.community_id
      where p.id = sphere_comments.post_id
        and (
          not c.is_private
          or exists (
            select 1
            from public.sphere_memberships m
            where m.community_id = c.id
              and m.user_id = auth.uid()
              and m.status = 'active'
          )
        )
    )
  );

drop policy if exists "comments_insert" on public.sphere_comments;
create policy "comments_insert"
  on public.sphere_comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from public.sphere_posts p
      join public.sphere_memberships m on m.community_id = p.community_id
      where p.id = sphere_comments.post_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

drop policy if exists "comments_delete_mods" on public.sphere_comments;
create policy "comments_delete_mods"
  on public.sphere_comments for delete to authenticated
  using (
    author_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or exists (
      select 1
      from public.sphere_posts p
      where p.id = sphere_comments.post_id
        and public.sphere_is_active_moderator(p.community_id)
    )
  );

grant select on table public.sphere_comments to authenticated;
grant insert (post_id, author_id, body) on table public.sphere_comments to authenticated;
grant delete on table public.sphere_posts to authenticated;
grant insert (post_id, reporter_id, reason) on table public.sphere_reports to authenticated;
