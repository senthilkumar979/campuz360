-- NEX-05: Atomic role revocation RPC with last active platform_admin protection.
-- Intentionally does NOT grant DELETE on public.user_roles to authenticated;
-- revocation goes through public.nexus_revoke_role so permission checks,
-- locking, last-admin protection, and audit logging happen in one transaction.

create or replace function public.nexus_revoke_role(p_user_role_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_target record;
  v_remaining_admins bigint;
begin
  v_actor_id := auth.uid();
  if v_actor_id is null then
    raise exception 'Sign in required'
      using errcode = '42501';
  end if;

  -- get_user_permissions enforces profiles.is_active = true, so suspended admins fail.
  if not coalesce(public.has_permission(v_actor_id, 'nexus.admin'), false) then
    raise exception 'Only Nexus admins can revoke roles.'
      using errcode = '42501';
  end if;

  if p_user_role_id is null then
    raise exception 'Choose a valid role assignment.'
      using errcode = '22023';
  end if;

  -- Serialize concurrent revocations to prevent two admins from removing each other's
  -- last active platform_admin access or deadlocking while locking rows.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.nexus_revoke_role:platform_admin', 0)
  );

  select
    ur.id,
    ur.user_id,
    ur.role_id,
    ur.module_scope,
    ur.org_unit_id,
    r.key as role_key,
    r.name as role_name
  into v_target
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.id = p_user_role_id
  for update of ur;

  if not found then
    raise exception 'Role assignment not found.'
      using errcode = 'P0002';
  end if;

  if v_target.role_key = 'platform_admin' then
    -- Lock all active platform_admin rows (and share-lock their profiles so a
    -- concurrent suspend cannot race with the remaining-admin count).
    perform 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles pr on pr.id = ur.user_id
    where r.key = 'platform_admin'
      and pr.is_active = true
    order by ur.id
    for update of ur
    for share of pr;

    -- Scoped platform_admin assignments and additional rows for the same user count.
    -- Suspended users (profiles.is_active = false) do not count.
    select count(*)
    into v_remaining_admins
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles pr on pr.id = ur.user_id
    where r.key = 'platform_admin'
      and pr.is_active = true
      and ur.id <> v_target.id;

    if v_remaining_admins = 0 then
      raise exception 'You can''t remove the last Platform Admin.'
        using errcode = 'P0001';
    end if;
  end if;

  delete from public.user_roles
  where id = v_target.id;

  if not found then
    raise exception 'Role assignment not found.'
      using errcode = 'P0002';
  end if;

  -- Record audit event in the same transaction so self-revocation still logs safely.
  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    v_target.user_id,
    'role.revoke',
    pg_catalog.jsonb_build_object(
      'userRoleId', v_target.id,
      'roleId', v_target.role_id,
      'roleKey', v_target.role_key,
      'moduleScope', v_target.module_scope,
      'orgUnitId', v_target.org_unit_id
    )
  );

  return pg_catalog.jsonb_build_object(
    'userRoleId', v_target.id,
    'userId', v_target.user_id,
    'roleId', v_target.role_id,
    'roleKey', v_target.role_key,
    'roleName', v_target.role_name,
    'moduleScope', v_target.module_scope,
    'orgUnitId', v_target.org_unit_id
  );
end;
$$;

revoke execute on function public.nexus_revoke_role(uuid) from public, anon;
grant execute on function public.nexus_revoke_role(uuid) to authenticated;
