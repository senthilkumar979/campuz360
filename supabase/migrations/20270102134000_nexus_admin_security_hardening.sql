-- AUT-05 final security hardening follow-up migration.
-- Fixes:
--   1. Active-profile check for auth.uid() inside bootstrap_initial_admin().
--   2. Prevent forged admin.* (and cross-capability) audit_events rows via direct PostgREST INSERT.
--   3. Prevent caller p_meta from overwriting the trusted 'resource' field in log_admin_security_read().
--
-- Architectural decision (bootstrap_initial_admin EXECUTE privilege):
--   EXECUTE is revoked from public, anon, and authenticated (granted to service_role only).
--   Bootstrap runs exclusively from a trusted server (SUPABASE_SERVICE_ROLE_KEY) or
--   trusted Supabase SQL Editor context.

-- 1. Require an active caller profile inside bootstrap_initial_admin() itself.
create or replace function public.bootstrap_initial_admin(
  p_target_user_id uuid,
  p_secret text,
  p_reason text default 'Initial platform administrator bootstrap'
)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_state public.admin_bootstrap_state%rowtype;
  v_reason text := btrim(coalesce(p_reason, 'Initial platform administrator bootstrap'));
  v_capabilities text[] := array[
    'manage_admins',
    'manage_users',
    'assign_roles',
    'manage_organisation',
    'view_security_audit'
  ];
  v_cap text;
  v_inserted integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authenticated server context required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active = true) then
    raise exception 'Active authenticated account required' using errcode = '42501';
  end if;
  if p_secret is null or char_length(p_secret) < 16 then
    raise exception 'Invalid bootstrap secret' using errcode = '42501';
  end if;
  if char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('nexus_admin_bootstrap'));
  perform pg_advisory_xact_lock(hashtext('nexus_admin_permission_grants'));

  select * into v_state from public.admin_bootstrap_state where id = 1 for update;
  if v_state.completed_at is not null then
    raise exception 'Bootstrap has already been completed' using errcode = 'P0001';
  end if;
  if v_state.secret_hash is null then
    raise exception 'Bootstrap is disabled or not configured' using errcode = '42501';
  end if;
  if encode(digest(convert_to(p_secret, 'utf8'), 'sha256'), 'hex') <> lower(v_state.secret_hash) then
    raise exception 'Invalid bootstrap secret' using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.admin_permission_grants g
    join public.profiles pr on pr.id = g.grantee_id
    where g.status = 'active'
      and g.capability = 'manage_admins'
      and g.campus_scope is null
      and g.valid_from <= now()
      and (g.valid_to is null or g.valid_to > now())
      and pr.is_active = true
  ) then
    raise exception 'An active administrator already exists' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_target_user_id and is_active = true) then
    raise exception 'Target account does not exist or is suspended' using errcode = '22023';
  end if;

  foreach v_cap in array v_capabilities loop
    insert into public.admin_permission_grants (
      grantor_id, grantee_id, capability, campus_scope, reason, metadata
    ) values (
      null, p_target_user_id, v_cap, null, v_reason,
      jsonb_build_object('source', 'bootstrap', 'invokedBy', auth.uid())
    );
    v_inserted := v_inserted + 1;
  end loop;

  update public.admin_bootstrap_state
  set completed_at = now(),
      bootstrapped_user_id = p_target_user_id,
      secret_hash = null,
      updated_at = now()
  where id = 1;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    auth.uid(), p_target_user_id, 'admin.bootstrap',
    jsonb_build_object('capabilities', v_capabilities, 'reason', v_reason)
  );

  return v_inserted;
end;
$$;

revoke execute on function public.bootstrap_initial_admin(uuid, text, text) from public, anon, authenticated;
grant execute on function public.bootstrap_initial_admin(uuid, text, text) to service_role;

-- 2. Block direct PostgREST forgery of reserved admin.* actions and bind each
--    legitimate Nexus action to its matching granular admin capability.
drop policy if exists "audit_insert_admin" on public.audit_events;
create policy "audit_insert_admin"
  on public.audit_events for insert to authenticated
  with check (
    actor_id = auth.uid()
    and action not like 'admin.%'
    and (
      (
        action in ('user.suspend', 'user.unsuspend')
        and public.has_admin_capability(auth.uid(), 'manage_users', null)
      )
      or (
        action = 'role.grant'
        and (
          public.has_admin_capability(auth.uid(), 'assign_roles', null)
          or public.has_admin_capability(auth.uid(), 'manage_admins', null)
        )
      )
      or (
        action in ('org.create', 'org.member.assign', 'org.member.remove')
        and public.has_admin_capability(auth.uid(), 'manage_organisation', null)
      )
    )
  );

-- 3. Ensure caller-provided p_meta can never overwrite the trusted 'resource' field
--    or bypass the 120-character truncation in log_admin_security_read().
create or replace function public.log_admin_security_read(
  p_resource text,
  p_meta jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_safe_meta jsonb := case
    when jsonb_typeof(coalesce(p_meta, '{}'::jsonb)) = 'object' then coalesce(p_meta, '{}'::jsonb)
    else jsonb_build_object('rawMeta', p_meta)
  end;
begin
  if v_actor is null or (
    not public._is_admin_capability_active(v_actor, 'manage_admins', null)
    and not public._is_admin_capability_active(v_actor, 'view_security_audit', null)
  ) then
    raise exception 'Privileged admin capability required' using errcode = '42501';
  end if;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor,
    null,
    'admin.security.read',
    v_safe_meta || jsonb_build_object('resource', left(coalesce(p_resource, 'unknown'), 120))
  );
end;
$$;

revoke execute on function public.log_admin_security_read(text, jsonb) from public, anon;
grant execute on function public.log_admin_security_read(text, jsonb) to authenticated;
