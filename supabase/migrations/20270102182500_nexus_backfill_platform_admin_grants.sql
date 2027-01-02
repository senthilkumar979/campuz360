-- AUT-05 PR #64 review fix: backfill explicit admin_permission_grants rows for existing
-- active global platform_admin users so migrating to capability-based RLS does not lock out
-- current administrators (including seeded demo admins).
--
-- Greenfield environments with zero global platform_admin rows insert nothing and keep
-- admin_bootstrap_state open for the one-time bootstrap_initial_admin procedure.
-- Safe to re-run: ON CONFLICT matches idx_admin_grants_active_unique, and audit_events are
-- written only for rows actually inserted by this statement.

with existing_global_admins as (
  select distinct ur.user_id
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join public.profiles pr on pr.id = ur.user_id
  where r.key = 'platform_admin'
    and ur.org_unit_id is null
    and ur.module_scope is null
    and pr.is_active = true
),
capabilities (capability) as (
  values
    ('manage_admins'),
    ('manage_users'),
    ('assign_roles'),
    ('manage_organisation'),
    ('view_security_audit')
),
inserted_grants as (
  insert into public.admin_permission_grants (
    grantor_id, grantee_id, capability, campus_scope, reason, metadata
  )
  select
    null,
    a.user_id,
    c.capability,
    null,
    'Backfill existing active global platform_admin for AUT-05',
    jsonb_build_object(
      'source', 'migration_backfill',
      'migration', '20270102182500_nexus_backfill_platform_admin_grants'
    )
  from existing_global_admins a
  cross join capabilities c
  where not exists (
    select 1
    from public.admin_permission_grants existing
    where existing.grantee_id = a.user_id
      and existing.capability = c.capability
      and existing.campus_scope is null
      and existing.status = 'active'
  )
  on conflict (grantee_id, capability, coalesce(campus_scope, ''))
    where status = 'active'
    do nothing
  returning id, grantee_id, capability
)
insert into public.audit_events (actor_id, target_id, action, meta)
select
  null,
  ig.grantee_id,
  'admin.grant',
  jsonb_build_object(
    'grantId', ig.id,
    'capability', ig.capability,
    'campusScope', null,
    'source', 'migration_backfill',
    'migration', '20270102182500_nexus_backfill_platform_admin_grants'
  )
from inserted_grants ig;

-- If an active global manage_admins holder exists after backfill, lock bootstrap state so
-- one-time bootstrap cannot run on an already-initialized environment.
update public.admin_bootstrap_state
set completed_at = coalesce(completed_at, now()),
    secret_hash = null,
    updated_at = now()
where id = 1
  and completed_at is null
  and exists (
    select 1
    from public.admin_permission_grants g
    join public.profiles pr on pr.id = g.grantee_id
    where g.status = 'active'
      and g.capability = 'manage_admins'
      and g.campus_scope is null
      and g.valid_from <= now()
      and (g.valid_to is null or g.valid_to > now())
      and pr.is_active = true
  );
