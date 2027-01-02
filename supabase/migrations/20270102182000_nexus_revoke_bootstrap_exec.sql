-- AUT-05 PR #64 review fix: revoke EXECUTE on bootstrap_initial_admin from authenticated.
-- Bootstrap is now strictly limited to trusted server (service_role) or SQL Editor contexts;
-- signed-in browser/PostgREST clients can no longer call the RPC directly.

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
  v_is_service_role boolean := auth.role() = 'service_role';
  v_is_sql_operator boolean := auth.uid() is null and auth.role() is null;
begin
  if not v_is_service_role and not v_is_sql_operator then
    raise exception 'Trusted server or SQL operator context required' using errcode = '42501';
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
      jsonb_build_object(
        'source',
        case when v_is_service_role then 'bootstrap_server' else 'bootstrap_sql_editor' end
      )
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
    null, p_target_user_id, 'admin.bootstrap',
    jsonb_build_object(
      'capabilities', v_capabilities,
      'reason', v_reason,
      'source',
      case when v_is_service_role then 'bootstrap_server' else 'bootstrap_sql_editor' end
    )
  );

  return v_inserted;
end;
$$;

revoke execute on function public.bootstrap_initial_admin(uuid, text, text) from public, anon, authenticated;
grant execute on function public.bootstrap_initial_admin(uuid, text, text) to service_role;
