-- AUT-02: Classes within student-facing departments, dept+year+code uniqueness,
-- scoped Class Incharge role grants (scope_type='class'), HoD-scoped management,
-- eligibility validation (active Professor/HoD), RLS, and atomic audited RPCs.

-- 1. Extend public.classes with AUT-02 columns and approved uniqueness key
alter table public.classes
  add column if not exists academic_year text,
  add column if not exists section text,
  add column if not exists created_by uuid references public.profiles (id) on delete set null,
  add column if not exists updated_by uuid references public.profiles (id) on delete set null;

update public.classes
set academic_year = '2026-27'
where academic_year is null or btrim(academic_year) = '';

alter table public.classes
  alter column academic_year set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'classes_academic_year_format_ck'
  ) then
    alter table public.classes
      add constraint classes_academic_year_format_ck
      check (academic_year ~ '^\d{4}-\d{2}$');
  end if;
end $$;

drop index if exists public.classes_campus_code_uidx;

create unique index if not exists classes_dept_year_code_uidx
  on public.classes (department_id, lower(academic_year), lower(code));

-- 2. Enforce student-facing department constraint at the DB layer
create or replace function public.enforce_class_student_facing_department()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_students boolean;
begin
  select d.has_students into v_has_students
  from public.departments d
  where d.id = new.department_id
    and d.campus_id = new.campus_id;

  if v_has_students is null then
    raise exception 'Department does not belong to the same campus.'
      using errcode = '23503';
  end if;

  if not v_has_students then
    raise exception 'Classes can only be created in student-facing departments.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_class_student_facing on public.classes;
create trigger trg_enforce_class_student_facing
  before insert or update on public.classes
  for each row execute function public.enforce_class_student_facing_department();

-- 3. Extend central public.user_roles for scoped, effective-dated role grants
alter table public.user_roles
  add column if not exists scope_type text,
  add column if not exists scope_id uuid,
  add column if not exists effective_from timestamptz not null default now(),
  add column if not exists effective_to timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_roles_scope_type_ck'
  ) then
    alter table public.user_roles
      add constraint user_roles_scope_type_ck
      check (scope_type is null or scope_type in ('campus', 'department', 'class', 'self'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'user_roles_scope_pair_ck'
  ) then
    alter table public.user_roles
      add constraint user_roles_scope_pair_ck
      check ((scope_type is null) = (scope_id is null));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'user_roles_effective_ck'
  ) then
    alter table public.user_roles
      add constraint user_roles_effective_ck
      check (effective_to is null or effective_to >= effective_from);
  end if;
end $$;

create unique index if not exists user_roles_active_class_incharge_uidx
  on public.user_roles (scope_id)
  where scope_type = 'class' and effective_to is null;

-- Respect effective dates when resolving active role permissions (existing grants start null)
create or replace function public.get_user_permissions(p_user_id uuid)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct p.key), '{}'::text[])
  from public.user_roles ur
  join public.role_permissions rp on rp.role_id = ur.role_id
  join public.permissions p on p.id = rp.permission_id
  join public.profiles pr on pr.id = ur.user_id
  where ur.user_id = p_user_id
    and pr.is_active = true
    and ur.effective_from <= now()
    and ur.effective_to is null;
$$;

revoke execute on function public.get_user_permissions(uuid) from public, anon;
grant execute on function public.get_user_permissions(uuid) to authenticated;

-- 4. Seed AUT-06 class management permission and teacher role rows
insert into public.permissions (key, description)
values ('classes.manage', 'Create, update, and deactivate classes in student-facing departments.')
on conflict (key) do nothing;

insert into public.roles (key, name, description)
values
  ('professor', 'Professor', 'Faculty member eligible for scoped teaching assignments'),
  ('class_incharge', 'Class Incharge', 'Teacher assigned to manage a specific class')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.key in ('platform_admin', 'campus_admin', 'hod')
  and p.key = 'classes.manage'
on conflict do nothing;

-- 5. Authorisation & eligibility helpers (single source of truth for RLS, RPCs, UI)
create or replace function public.can_manage_department_classes(p_user_id uuid, p_department_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.departments d
    where d.id = p_department_id
      and public.user_belongs_to_campus(p_user_id, d.campus_id)
      and (
        public.has_permission(p_user_id, 'organisation.manage')
        or exists (
          select 1
          from public.department_leadership_assignments dla
          where dla.campus_id = d.campus_id
            and dla.department_id = d.id
            and dla.user_id = p_user_id
            and dla.role_key = 'hod'
            and dla.is_primary = true
            and dla.effective_to is null
        )
      )
  );
$$;

create or replace function public.is_eligible_class_incharge(p_user_id uuid, p_campus_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.user_belongs_to_campus(p_user_id, p_campus_id)
    and (
      exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = p_user_id
          and r.key in ('professor', 'hod')
          and ur.effective_from <= now()
          and ur.effective_to is null
      )
      or exists (
        select 1
        from public.department_leadership_assignments dla
        where dla.campus_id = p_campus_id
          and dla.user_id = p_user_id
          and dla.role_key = 'hod'
          and dla.effective_to is null
      )
    );
$$;

create or replace function public.get_eligible_class_incharge_teachers(p_campus_id uuid)
returns table (user_id uuid, display_name text, email text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct p.id, coalesce(nullif(btrim(p.display_name), ''), p.email, 'Campus teacher'), p.email
  from public.profiles p
  where public.user_belongs_to_campus(auth.uid(), p_campus_id)
    and (
      public.has_permission(auth.uid(), 'organisation.manage')
      or exists (
        select 1
        from public.department_leadership_assignments dla
        where dla.campus_id = p_campus_id
          and dla.user_id = auth.uid()
          and dla.role_key = 'hod'
          and dla.is_primary = true
          and dla.effective_to is null
      )
    )
    and public.is_eligible_class_incharge(p.id, p_campus_id)
  order by 2, 3;
$$;

revoke all on function public.can_manage_department_classes(uuid, uuid) from public, anon;
revoke all on function public.is_eligible_class_incharge(uuid, uuid) from public, anon;
revoke all on function public.get_eligible_class_incharge_teachers(uuid) from public, anon;
grant execute on function public.can_manage_department_classes(uuid, uuid) to authenticated;
grant execute on function public.is_eligible_class_incharge(uuid, uuid) to authenticated;
grant execute on function public.get_eligible_class_incharge_teachers(uuid) to authenticated;

-- 6. Tighten classes RLS policies for Campuz Admin + scoped HoD (no DELETE)
drop policy if exists classes_insert_manager on public.classes;
drop policy if exists classes_update_manager on public.classes;

create policy classes_insert_manager
  on public.classes for insert to authenticated
  with check (public.can_manage_department_classes(auth.uid(), department_id));

create policy classes_update_manager
  on public.classes for update to authenticated
  using (public.can_manage_department_classes(auth.uid(), department_id))
  with check (public.can_manage_department_classes(auth.uid(), department_id));

drop policy if exists user_roles_select_class_scope on public.user_roles;
create policy user_roles_select_class_scope
  on public.user_roles for select to authenticated
  using (
    scope_type = 'class'
    and exists (
      select 1 from public.classes c
      where c.id = user_roles.scope_id
        and public.can_manage_department_classes(auth.uid(), c.department_id)
    )
  );

-- 7. Atomic security-definer RPCs (writes + audit_events commit/rollback together)
create or replace function public.create_class(
  p_department_id uuid,
  p_code text,
  p_name text,
  p_academic_year text,
  p_section text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_has_students boolean;
  v_class_id uuid;
begin
  if v_actor_id is null or not public.can_manage_department_classes(v_actor_id, p_department_id) then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  select d.campus_id, d.has_students into v_campus_id, v_has_students
  from public.departments d
  where d.id = p_department_id;

  if v_campus_id is null then
    raise exception 'Department not found.' using errcode = 'P0002';
  end if;

  if not v_has_students then
    raise exception 'Classes can only be created in student-facing departments.' using errcode = '23514';
  end if;

  insert into public.classes (
    campus_id, department_id, code, name, academic_year, section, status, created_by, updated_by
  )
  values (
    v_campus_id, p_department_id, p_code, p_name, p_academic_year, nullif(btrim(coalesce(p_section, '')), ''), 'active', v_actor_id, v_actor_id
  )
  returning id into v_class_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id, null, 'class.create',
    jsonb_build_object(
      'campusId', v_campus_id, 'departmentId', p_department_id, 'classId', v_class_id,
      'code', p_code, 'name', p_name, 'academicYear', p_academic_year, 'section', p_section
    )
  );

  return v_class_id;
end;
$$;

create or replace function public.update_class(
  p_class_id uuid,
  p_code text,
  p_name text,
  p_academic_year text,
  p_section text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_department_id uuid;
begin
  select c.campus_id, c.department_id into v_campus_id, v_department_id
  from public.classes c
  where c.id = p_class_id;

  if v_department_id is null then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_department_classes(v_actor_id, v_department_id) then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  update public.classes
  set
    code = p_code,
    name = p_name,
    academic_year = p_academic_year,
    section = nullif(btrim(coalesce(p_section, '')), ''),
    updated_by = v_actor_id,
    updated_at = now()
  where id = p_class_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id, null, 'class.update',
    jsonb_build_object(
      'campusId', v_campus_id, 'departmentId', v_department_id, 'classId', p_class_id,
      'code', p_code, 'name', p_name, 'academicYear', p_academic_year, 'section', p_section
    )
  );

  return p_class_id;
end;
$$;

create or replace function public.set_class_status(
  p_class_id uuid,
  p_status text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_department_id uuid;
begin
  if p_status not in ('active', 'inactive') then
    raise exception 'Invalid class status.' using errcode = '23514';
  end if;

  select c.campus_id, c.department_id into v_campus_id, v_department_id
  from public.classes c
  where c.id = p_class_id;

  if v_department_id is null then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_department_classes(v_actor_id, v_department_id) then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  update public.classes
  set status = p_status, updated_by = v_actor_id, updated_at = now()
  where id = p_class_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id, null,
    case when p_status = 'inactive' then 'class.deactivate' else 'class.restore' end,
    jsonb_build_object('campusId', v_campus_id, 'departmentId', v_department_id, 'classId', p_class_id, 'status', p_status)
  );

  return p_class_id;
end;
$$;

create or replace function public.assign_class_incharge(
  p_class_id uuid,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_department_id uuid;
  v_role_id uuid;
  v_now timestamptz := now();
  v_existing_grant_id uuid;
  v_existing_user_id uuid;
  v_grant_id uuid;
begin
  select c.campus_id, c.department_id into v_campus_id, v_department_id
  from public.classes c
  where c.id = p_class_id;

  if v_department_id is null then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_department_classes(v_actor_id, v_department_id) then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  if not public.is_eligible_class_incharge(p_user_id, v_campus_id) then
    raise exception 'Selected user must be an active same-campus Professor or HoD.' using errcode = '23514';
  end if;

  select ur.id, ur.user_id into v_existing_grant_id, v_existing_user_id
  from public.user_roles ur
  where ur.scope_type = 'class'
    and ur.scope_id = p_class_id
    and ur.effective_to is null
  limit 1;

  -- No-op when the same teacher is already the active Class Incharge (avoids duplicate history)
  if v_existing_user_id = p_user_id then
    return v_existing_grant_id;
  end if;

  select r.id into v_role_id
  from public.roles r
  where r.key = 'class_incharge';

  if v_role_id is null then
    raise exception 'Class Incharge role is not configured.' using errcode = 'P0002';
  end if;

  update public.user_roles
  set effective_to = v_now
  where scope_type = 'class'
    and scope_id = p_class_id
    and effective_to is null;

  insert into public.user_roles (
    user_id, role_id, scope_type, scope_id, effective_from
  )
  values (
    p_user_id, v_role_id, 'class', p_class_id, v_now
  )
  returning id into v_grant_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id, p_user_id, 'class.incharge.assign',
    jsonb_build_object('campusId', v_campus_id, 'departmentId', v_department_id, 'classId', p_class_id, 'scopeType', 'class', 'scopeId', p_class_id)
  );

  return v_grant_id;
end;
$$;

revoke all on function public.create_class(uuid, text, text, text, text) from public, anon;
revoke all on function public.update_class(uuid, text, text, text, text) from public, anon;
revoke all on function public.set_class_status(uuid, text) from public, anon;
revoke all on function public.assign_class_incharge(uuid, uuid) from public, anon;
grant execute on function public.create_class(uuid, text, text, text, text) to authenticated;
grant execute on function public.update_class(uuid, text, text, text, text) to authenticated;
grant execute on function public.set_class_status(uuid, text) to authenticated;
grant execute on function public.assign_class_incharge(uuid, uuid) to authenticated;
