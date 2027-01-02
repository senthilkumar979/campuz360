-- Sphere (SPH-07): require moderator approval for community leave requests.
-- Revoke direct self-deletion, preserve membership history via 'inactive',
-- and enforce atomic leave-request transitions via SECURITY DEFINER RPC.

revoke delete on table public.sphere_memberships from authenticated;
drop policy if exists "memberships_delete_self" on public.sphere_memberships;

alter table public.sphere_memberships
  drop constraint if exists sphere_memberships_status_check;

alter table public.sphere_memberships
  add constraint sphere_memberships_status_check
  check (status in ('active', 'pending', 'rejected', 'inactive'));

-- Restrict direct table updates to pending join-request decisions or self-rejoin from inactive.
drop policy if exists "memberships_update_mods" on public.sphere_memberships;
create policy "memberships_update_mods"
  on public.sphere_memberships for update to authenticated
  using (
    status = 'pending'
    and (
      public.has_permission(auth.uid(), 'sphere.moderate')
      or public.has_permission(auth.uid(), 'sphere.admin')
      or public.sphere_is_active_moderator(sphere_memberships.community_id)
    )
  )
  with check (
    status in ('active', 'rejected')
    and (
      public.has_permission(auth.uid(), 'sphere.moderate')
      or public.has_permission(auth.uid(), 'sphere.admin')
      or public.sphere_is_active_moderator(sphere_memberships.community_id)
    )
  );

grant update (status, role) on public.sphere_memberships to authenticated;

drop policy if exists "memberships_rejoin_self" on public.sphere_memberships;
create policy "memberships_rejoin_self"
  on public.sphere_memberships for update to authenticated
  using (
    user_id = auth.uid()
    and status = 'inactive'
    and public.has_permission(auth.uid(), 'sphere.access')
  )
  with check (
    user_id = auth.uid()
    and role = 'member'
    and status = (
      select case when c.is_private then 'pending' else 'active' end
      from public.sphere_communities c
      where c.id = sphere_memberships.community_id
    )
  );

create table if not exists public.sphere_leave_requests (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.sphere_communities (id) on delete cascade,
  membership_id uuid not null references public.sphere_memberships (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  decision_note text check (decision_note is null or char_length(decision_note) <= 500)
);

create unique index if not exists sphere_leave_requests_one_pending_idx
  on public.sphere_leave_requests (membership_id)
  where (status = 'pending');

alter table public.sphere_leave_requests enable row level security;

grant select on table public.sphere_leave_requests to authenticated;
grant insert (community_id, membership_id, user_id, reason)
  on table public.sphere_leave_requests to authenticated;

drop policy if exists "leave_requests_select" on public.sphere_leave_requests;
create policy "leave_requests_select"
  on public.sphere_leave_requests for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_permission(auth.uid(), 'sphere.moderate')
    or public.has_permission(auth.uid(), 'sphere.admin')
    or public.sphere_is_active_moderator(sphere_leave_requests.community_id)
  );

drop policy if exists "leave_requests_insert_member" on public.sphere_leave_requests;
create policy "leave_requests_insert_member"
  on public.sphere_leave_requests for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.has_permission(auth.uid(), 'sphere.access')
    and exists (
      select 1
      from public.sphere_memberships m
      where m.id = sphere_leave_requests.membership_id
        and m.community_id = sphere_leave_requests.community_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

create or replace function public.sphere_decide_leave_request(
  p_request_id uuid,
  p_decision text,
  p_decision_note text default null
)
returns table (
  request_id uuid,
  community_id uuid,
  requester_id uuid,
  decision text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.sphere_leave_requests%rowtype;
  v_membership public.sphere_memberships%rowtype;
  v_created_by uuid;
  v_note text := nullif(btrim(coalesce(p_decision_note, '')), '');
  v_next_status text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'Invalid leave-request decision' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Decision note must be 500 characters or fewer' using errcode = '22023';
  end if;

  select *
  into v_req
  from public.sphere_leave_requests r
  where r.id = p_request_id
  for update;

  if not found then
    raise exception 'Leave request not found' using errcode = 'P0002';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Leave request has already been decided' using errcode = 'P0001';
  end if;

  if v_req.user_id = v_uid and not public.has_permission(v_uid, 'sphere.admin') then
    raise exception 'You cannot decide your own leave request' using errcode = '42501';
  end if;

  if not (
    public.has_permission(v_uid, 'sphere.moderate')
    or public.has_permission(v_uid, 'sphere.admin')
    or public.sphere_is_active_moderator(v_req.community_id)
  ) then
    raise exception 'You are not allowed to review this leave request' using errcode = '42501';
  end if;

  v_next_status := case when p_decision = 'approve' then 'approved' else 'rejected' end;

  if p_decision = 'approve' then
    select c.created_by into v_created_by
    from public.sphere_communities c
    where c.id = v_req.community_id;

    if v_created_by = v_req.user_id then
      raise exception 'Community creator must transfer ownership before leaving' using errcode = 'P0001';
    end if;

    select * into v_membership
    from public.sphere_memberships m
    where m.id = v_req.membership_id
    for update;

    if not found or v_membership.status <> 'active' then
      raise exception 'Membership is no longer active' using errcode = 'P0001';
    end if;

    if v_membership.role = 'moderator' and not exists (
      select 1
      from public.sphere_memberships m
      where m.community_id = v_req.community_id
        and m.role = 'moderator'
        and m.status = 'active'
        and m.user_id <> v_req.user_id
    ) then
      raise exception 'Assign or transfer moderator duties before leaving' using errcode = 'P0001';
    end if;

    update public.sphere_memberships
    set status = 'inactive'
    where id = v_req.membership_id and status = 'active';
  end if;

  update public.sphere_leave_requests
  set
    status = v_next_status,
    decided_at = now(),
    decided_by = v_uid,
    decision_note = v_note
  where id = v_req.id and status = 'pending';

  if not found then
    raise exception 'Leave request has already been decided' using errcode = 'P0001';
  end if;

  return query
  select v_req.id, v_req.community_id, v_req.user_id, v_next_status;
end;
$$;

revoke all on function public.sphere_decide_leave_request(uuid, text, text) from public, anon;
grant execute on function public.sphere_decide_leave_request(uuid, text, text) to authenticated;
