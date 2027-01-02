-- AUT-01: Normalized campus-scoped organisational structure, reporting lines,
-- leadership assignments, layout coordinates, cycle prevention, RLS, and grants.

-- 1. Campuses & campus memberships (multi-campus ready; initial MAIN campus seeded)
create table if not exists public.campuses (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists campuses_code_lower_uidx
  on public.campuses (lower(code));

create table if not exists public.campus_memberships (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  is_primary boolean not null default true,
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists campus_memberships_active_uidx
  on public.campus_memberships (campus_id, user_id)
  where valid_to is null;

create unique index if not exists campus_memberships_primary_active_uidx
  on public.campus_memberships (user_id)
  where is_primary = true and valid_to is null;

-- 2. Canonical departments (explicit department_type and has_students)
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  code text not null,
  name text not null,
  description text not null default '',
  department_type text not null check (department_type in ('academic', 'administrative', 'support')),
  has_students boolean not null default false,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  constraint departments_campus_id_id_uq unique (campus_id, id)
);

create unique index if not exists departments_campus_code_uidx
  on public.departments (campus_id, lower(code));

create unique index if not exists departments_campus_name_uidx
  on public.departments (campus_id, lower(name));

-- 3. Classes belonging to a department in the same campus
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  department_id uuid not null,
  code text not null,
  name text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint classes_same_campus_dept_fk
    foreign key (campus_id, department_id)
    references public.departments (campus_id, id)
    on delete restrict
);

create unique index if not exists classes_campus_code_uidx
  on public.classes (campus_id, lower(code));

-- 4. Effective-dated reporting edges (Principal, Dean, or same-campus Department)
create table if not exists public.org_reporting_edges (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  department_id uuid not null,
  parent_type text not null check (parent_type in ('principal', 'dean', 'department')),
  parent_department_id uuid,
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  constraint org_reporting_edges_dept_fk
    foreign key (campus_id, department_id)
    references public.departments (campus_id, id)
    on delete restrict,
  constraint org_reporting_edges_parent_dept_fk
    foreign key (campus_id, parent_department_id)
    references public.departments (campus_id, id)
    on delete restrict,
  constraint org_reporting_edges_no_self_ck
    check (parent_department_id is null or parent_department_id <> department_id),
  constraint org_reporting_edges_parent_match_ck
    check (
      (parent_type = 'department' and parent_department_id is not null)
      or (parent_type in ('principal', 'dean') and parent_department_id is null)
    ),
  constraint org_reporting_edges_effective_ck
    check (effective_to is null or effective_to >= effective_from)
);

create unique index if not exists org_reporting_edges_active_dept_uidx
  on public.org_reporting_edges (department_id)
  where effective_to is null;

-- 5. Effective-dated department leadership assignments (one active primary HoD per dept)
create table if not exists public.department_leadership_assignments (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  department_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role_key text not null check (role_key in ('hod', 'dean', 'principal')),
  is_primary boolean not null default true,
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  constraint dept_leadership_same_campus_dept_fk
    foreign key (campus_id, department_id)
    references public.departments (campus_id, id)
    on delete restrict,
  constraint dept_leadership_effective_ck
    check (effective_to is null or effective_to >= effective_from)
);

create unique index if not exists department_active_primary_hod_uidx
  on public.department_leadership_assignments (department_id)
  where role_key = 'hod' and is_primary = true and effective_to is null;

-- 6. Node visual coordinates only (graph truth lives in normalized tables above)
create table if not exists public.org_node_positions (
  campus_id uuid not null references public.campuses (id) on delete restrict,
  node_key text not null,
  x double precision not null,
  y double precision not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (campus_id, node_key)
);

-- 7. Cycle & inactive-parent prevention trigger for reporting edges
create or replace function public.prevent_org_reporting_cycle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent_status text;
  v_creates_cycle boolean;
begin
  if new.effective_to is not null or new.parent_department_id is null then
    return new;
  end if;

  select d.status into v_parent_status
  from public.departments d
  where d.id = new.parent_department_id
    and d.campus_id = new.campus_id;

  if v_parent_status is null then
    raise exception 'Parent department does not belong to the same campus.'
      using errcode = '23514';
  end if;

  if v_parent_status <> 'active' then
    raise exception 'Cannot report to an inactive department.'
      using errcode = '23514';
  end if;

  with recursive ancestors as (
    select
      e.parent_department_id as dept_id,
      array[new.department_id, e.parent_department_id] as visited
    from public.org_reporting_edges e
    where e.department_id = new.parent_department_id
      and e.campus_id = new.campus_id
      and e.effective_to is null
      and e.parent_department_id is not null
    union all
    select
      e.parent_department_id,
      a.visited || e.parent_department_id
    from ancestors a
    join public.org_reporting_edges e
      on e.department_id = a.dept_id
     and e.campus_id = new.campus_id
     and e.effective_to is null
     and e.parent_department_id is not null
    where not (e.parent_department_id = any(a.visited))
  )
  select exists (
    select 1 from ancestors where dept_id = new.department_id
  ) into v_creates_cycle;

  if v_creates_cycle then
    raise exception 'Reporting hierarchy cycle detected.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_org_reporting_cycle on public.org_reporting_edges;
create trigger trg_prevent_org_reporting_cycle
  before insert or update on public.org_reporting_edges
  for each row execute function public.prevent_org_reporting_cycle();

-- 8. Campus membership helper for RLS (active membership + active profile)
create or replace function public.user_belongs_to_campus(p_user_id uuid, p_campus_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.campus_memberships cm
    join public.profiles p on p.id = cm.user_id
    where cm.user_id = p_user_id
      and cm.campus_id = p_campus_id
      and cm.valid_to is null
      and p.is_active = true
  );
$$;

revoke all on function public.user_belongs_to_campus(uuid, uuid) from public, anon;
grant execute on function public.user_belongs_to_campus(uuid, uuid) to authenticated;

-- 9. Enable RLS on all new tables
alter table public.campuses enable row level security;
alter table public.campus_memberships enable row level security;
alter table public.departments enable row level security;
alter table public.classes enable row level security;
alter table public.org_reporting_edges enable row level security;
alter table public.department_leadership_assignments enable row level security;
alter table public.org_node_positions enable row level security;

-- Read policies (campus-scoped)
create policy campuses_select_member
  on public.campuses for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), id));

create policy campus_memberships_select_same_campus
  on public.campus_memberships for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

create policy departments_select_campus
  on public.departments for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

create policy classes_select_campus
  on public.classes for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

create policy org_reporting_edges_select_campus
  on public.org_reporting_edges for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

create policy dept_leadership_select_campus
  on public.department_leadership_assignments for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

create policy org_node_positions_select_campus
  on public.org_node_positions for select to authenticated
  using (public.user_belongs_to_campus(auth.uid(), campus_id));

-- Write policies (organisation.manage + same-campus scope; no DELETE policies)
create policy departments_insert_manager
  on public.departments for insert to authenticated
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy departments_update_manager
  on public.departments for update to authenticated
  using (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  )
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy classes_insert_manager
  on public.classes for insert to authenticated
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy classes_update_manager
  on public.classes for update to authenticated
  using (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  )
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy org_reporting_edges_insert_manager
  on public.org_reporting_edges for insert to authenticated
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy org_reporting_edges_update_manager
  on public.org_reporting_edges for update to authenticated
  using (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  )
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy dept_leadership_insert_manager
  on public.department_leadership_assignments for insert to authenticated
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
    and exists (
      select 1 from public.campus_memberships cm
      where cm.campus_id = department_leadership_assignments.campus_id
        and cm.user_id = department_leadership_assignments.user_id
        and cm.valid_to is null
    )
  );

create policy dept_leadership_update_manager
  on public.department_leadership_assignments for update to authenticated
  using (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  )
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
    and (
      effective_to is not null
      or exists (
        select 1 from public.campus_memberships cm
        where cm.campus_id = department_leadership_assignments.campus_id
          and cm.user_id = department_leadership_assignments.user_id
          and cm.valid_to is null
      )
    )
  );

create policy org_node_positions_insert_manager
  on public.org_node_positions for insert to authenticated
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

create policy org_node_positions_update_manager
  on public.org_node_positions for update to authenticated
  using (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  )
  with check (
    public.has_permission(auth.uid(), 'organisation.manage')
    and public.user_belongs_to_campus(auth.uid(), campus_id)
  );

-- 10. Least-privilege table grants (explicit; NO DELETE grants on domain tables)
revoke all on table public.campuses from anon;
revoke all on table public.campus_memberships from anon;
revoke all on table public.departments from anon;
revoke all on table public.classes from anon;
revoke all on table public.org_reporting_edges from anon;
revoke all on table public.department_leadership_assignments from anon;
revoke all on table public.org_node_positions from anon;

grant select on table public.campuses to authenticated;
grant select on table public.campus_memberships to authenticated;
grant select, insert, update on table public.departments to authenticated;
grant select, insert, update on table public.classes to authenticated;
grant select, insert, update on table public.org_reporting_edges to authenticated;
grant select, insert, update on table public.department_leadership_assignments to authenticated;
grant select, insert, update on table public.org_node_positions to authenticated;

-- 11. Seed initial campus, enroll existing active profiles, and seed AUT-06 permission
insert into public.campuses (code, name, is_active)
values ('MAIN', 'Main Campus', true)
on conflict do nothing;

insert into public.campus_memberships (campus_id, user_id, is_primary)
select c.id, p.id, true
from public.campuses c
cross join public.profiles p
where lower(c.code) = 'main'
  and p.is_active = true
  and not exists (
    select 1 from public.campus_memberships cm
    where cm.campus_id = c.id and cm.user_id = p.id and cm.valid_to is null
  );

create or replace function public.enroll_profile_in_default_campus()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_active then
    insert into public.campus_memberships (campus_id, user_id, is_primary)
    select c.id, new.id, true
    from public.campuses c
    where lower(c.code) = 'main'
      and c.is_active = true
      and not exists (
        select 1 from public.campus_memberships cm
        where cm.user_id = new.id and cm.valid_to is null
      )
    limit 1
    on conflict do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.enroll_profile_in_default_campus() from public, anon, authenticated;

drop trigger if exists trg_enroll_profile_in_default_campus on public.profiles;
create trigger trg_enroll_profile_in_default_campus
  after insert on public.profiles
  for each row execute function public.enroll_profile_in_default_campus();

insert into public.permissions (key, description)
values ('organisation.manage', 'Manage canonical campus and organisational hierarchy.')
on conflict (key) do nothing;

insert into public.roles (key, name, description)
values
  ('campus_admin', 'Campuz Admin', 'Manage campus organisation, users, and scoped roles'),
  ('hod', 'Head of Department', 'Lead a department and manage its classes and staff'),
  ('dean', 'Dean', 'Oversee a group of departments'),
  ('principal', 'Principal', 'Institutional head overseeing the campus hierarchy')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.key in ('platform_admin', 'campus_admin')
  and p.key = 'organisation.manage'
on conflict do nothing;

-- 12. Atomic RPCs (implicit single transaction per call; rolls back all writes on any error)
create or replace function public.create_department_with_edge(
  p_code text,
  p_name text,
  p_description text,
  p_department_type text,
  p_has_students boolean,
  p_parent_type text,
  p_parent_department_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_parent_status text;
  v_dept_id uuid;
begin
  if v_actor_id is null or not public.has_permission(v_actor_id, 'organisation.manage') then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  select cm.campus_id into v_campus_id
  from public.campus_memberships cm
  join public.campuses c on c.id = cm.campus_id and c.is_active = true
  where cm.user_id = v_actor_id and cm.valid_to is null
  order by cm.is_primary desc
  limit 1;

  if v_campus_id is null then
    raise exception 'No active campus membership.' using errcode = '22023';
  end if;

  if p_parent_type = 'department' then
    if p_parent_department_id is null then
      raise exception 'Parent department is required.' using errcode = '23514';
    end if;
    select d.status into v_parent_status
    from public.departments d
    where d.id = p_parent_department_id and d.campus_id = v_campus_id;
    if v_parent_status is null then
      raise exception 'Parent department not found in campus.' using errcode = '23503';
    end if;
    if v_parent_status <> 'active' then
      raise exception 'Cannot report to an inactive department.' using errcode = '23514';
    end if;
  end if;

  insert into public.departments (
    campus_id, code, name, description, department_type, has_students, status, created_by, updated_by
  )
  values (
    v_campus_id, p_code, p_name, coalesce(p_description, ''), p_department_type, p_has_students, 'active', v_actor_id, v_actor_id
  )
  returning id into v_dept_id;

  insert into public.org_reporting_edges (
    campus_id, department_id, parent_type, parent_department_id, created_by
  )
  values (
    v_campus_id, v_dept_id, p_parent_type,
    case when p_parent_type = 'department' then p_parent_department_id else null end,
    v_actor_id
  );

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    null,
    'department.create',
    jsonb_build_object(
      'campusId', v_campus_id,
      'departmentId', v_dept_id,
      'code', p_code,
      'name', p_name,
      'departmentType', p_department_type,
      'hasStudents', p_has_students,
      'parentType', p_parent_type,
      'parentDepartmentId', p_parent_department_id
    )
  );

  return v_dept_id;
end;
$$;

create or replace function public.update_department_reporting_parent(
  p_department_id uuid,
  p_parent_type text,
  p_parent_department_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_now timestamptz := now();
  v_edge_id uuid;
begin
  if v_actor_id is null or not public.has_permission(v_actor_id, 'organisation.manage') then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  select cm.campus_id into v_campus_id
  from public.campus_memberships cm
  join public.campuses c on c.id = cm.campus_id and c.is_active = true
  where cm.user_id = v_actor_id and cm.valid_to is null
  order by cm.is_primary desc
  limit 1;

  if v_campus_id is null then
    raise exception 'No active campus membership.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.departments d
    where d.id = p_department_id and d.campus_id = v_campus_id
  ) then
    raise exception 'Department not found in campus.' using errcode = 'P0002';
  end if;

  update public.org_reporting_edges
  set effective_to = v_now
  where campus_id = v_campus_id
    and department_id = p_department_id
    and effective_to is null;

  insert into public.org_reporting_edges (
    campus_id, department_id, parent_type, parent_department_id, effective_from, created_by
  )
  values (
    v_campus_id, p_department_id, p_parent_type,
    case when p_parent_type = 'department' then p_parent_department_id else null end,
    v_now, v_actor_id
  )
  returning id into v_edge_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    null,
    'department.reporting.update',
    jsonb_build_object(
      'campusId', v_campus_id,
      'departmentId', p_department_id,
      'parentType', p_parent_type,
      'parentDepartmentId', p_parent_department_id
    )
  );

  return v_edge_id;
end;
$$;

create or replace function public.assign_department_primary_hod(
  p_department_id uuid,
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
  v_now timestamptz := now();
  v_assignment_id uuid;
begin
  if v_actor_id is null or not public.has_permission(v_actor_id, 'organisation.manage') then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  select cm.campus_id into v_campus_id
  from public.campus_memberships cm
  join public.campuses c on c.id = cm.campus_id and c.is_active = true
  where cm.user_id = v_actor_id and cm.valid_to is null
  order by cm.is_primary desc
  limit 1;

  if v_campus_id is null then
    raise exception 'No active campus membership.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.departments d
    where d.id = p_department_id and d.campus_id = v_campus_id
  ) then
    raise exception 'Department not found in campus.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.campus_memberships cm
    where cm.campus_id = v_campus_id and cm.user_id = p_user_id and cm.valid_to is null
  ) then
    raise exception 'User does not belong to this campus.' using errcode = '23503';
  end if;

  update public.department_leadership_assignments
  set effective_to = v_now
  where campus_id = v_campus_id
    and department_id = p_department_id
    and role_key = 'hod'
    and is_primary = true
    and effective_to is null;

  insert into public.department_leadership_assignments (
    campus_id, department_id, user_id, role_key, is_primary, effective_from, created_by
  )
  values (
    v_campus_id, p_department_id, p_user_id, 'hod', true, v_now, v_actor_id
  )
  returning id into v_assignment_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    p_user_id,
    'department.hod.assign',
    jsonb_build_object('campusId', v_campus_id, 'departmentId', p_department_id)
  );

  return v_assignment_id;
end;
$$;

create or replace function public.update_department(
  p_department_id uuid,
  p_code text,
  p_name text,
  p_description text,
  p_department_type text,
  p_has_students boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_dept_id uuid;
begin
  if v_actor_id is null or not public.has_permission(v_actor_id, 'organisation.manage') then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  select cm.campus_id into v_campus_id
  from public.campus_memberships cm
  join public.campuses c on c.id = cm.campus_id and c.is_active = true
  where cm.user_id = v_actor_id and cm.valid_to is null
  order by cm.is_primary desc
  limit 1;

  if v_campus_id is null then
    raise exception 'No active campus membership.' using errcode = '22023';
  end if;

  update public.departments
  set
    code = p_code,
    name = p_name,
    description = coalesce(p_description, ''),
    department_type = p_department_type,
    has_students = p_has_students,
    updated_by = v_actor_id,
    updated_at = now()
  where id = p_department_id and campus_id = v_campus_id
  returning id into v_dept_id;

  if v_dept_id is null then
    raise exception 'Department not found in campus.' using errcode = 'P0002';
  end if;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    null,
    'department.update',
    jsonb_build_object(
      'campusId', v_campus_id,
      'departmentId', v_dept_id,
      'code', p_code,
      'name', p_name,
      'departmentType', p_department_type,
      'hasStudents', p_has_students
    )
  );

  return v_dept_id;
end;
$$;

create or replace function public.set_department_status(
  p_department_id uuid,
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
  v_dept_id uuid;
begin
  if v_actor_id is null or not public.has_permission(v_actor_id, 'organisation.manage') then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  if p_status not in ('active', 'inactive') then
    raise exception 'Invalid department status.' using errcode = '23514';
  end if;

  select cm.campus_id into v_campus_id
  from public.campus_memberships cm
  join public.campuses c on c.id = cm.campus_id and c.is_active = true
  where cm.user_id = v_actor_id and cm.valid_to is null
  order by cm.is_primary desc
  limit 1;

  if v_campus_id is null then
    raise exception 'No active campus membership.' using errcode = '22023';
  end if;

  update public.departments
  set status = p_status, updated_by = v_actor_id, updated_at = now()
  where id = p_department_id and campus_id = v_campus_id
  returning id into v_dept_id;

  if v_dept_id is null then
    raise exception 'Department not found in campus.' using errcode = 'P0002';
  end if;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    null,
    case when p_status = 'inactive' then 'department.deactivate' else 'department.restore' end,
    jsonb_build_object('campusId', v_campus_id, 'departmentId', v_dept_id, 'status', p_status)
  );

  return v_dept_id;
end;
$$;

revoke all on function public.create_department_with_edge(text, text, text, text, boolean, text, uuid) from public, anon;
revoke all on function public.update_department(uuid, text, text, text, text, boolean) from public, anon;
revoke all on function public.set_department_status(uuid, text) from public, anon;
revoke all on function public.update_department_reporting_parent(uuid, text, uuid) from public, anon;
revoke all on function public.assign_department_primary_hod(uuid, uuid) from public, anon;
grant execute on function public.create_department_with_edge(text, text, text, text, boolean, text, uuid) to authenticated;
grant execute on function public.update_department(uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.set_department_status(uuid, text) to authenticated;
grant execute on function public.update_department_reporting_parent(uuid, text, uuid) to authenticated;
grant execute on function public.assign_department_primary_hod(uuid, uuid) to authenticated;
