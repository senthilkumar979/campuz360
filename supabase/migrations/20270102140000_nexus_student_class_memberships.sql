-- AUT-03: Student department/class memberships with effective dates, history preservation,
-- student-facing department enforcement, RLS, scoped reads, and atomic audited RPCs.
-- Department is intentionally derived via classes.department_id (no duplicate column).

create table if not exists public.student_class_memberships (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  student_profile_id uuid not null references public.profiles (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  academic_year text not null,
  valid_from date not null default current_date,
  valid_to date,
  status text not null default 'active'
    check (status in ('active', 'transferred', 'closed')),
  assigned_by uuid references public.profiles (id) on delete set null,
  transfer_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scm_academic_year_format_ck check (academic_year ~ '^\d{4}-\d{2}$'),
  constraint scm_valid_range_ck check (valid_to is null or valid_to >= valid_from),
  constraint scm_active_open_ck check (status <> 'active' or valid_to is null)
);

-- At most one active membership per student per academic year.
create unique index if not exists student_class_memberships_active_uidx
  on public.student_class_memberships (student_profile_id, academic_year)
  where status = 'active' and valid_to is null;

create index if not exists student_class_memberships_class_active_idx
  on public.student_class_memberships (class_id, academic_year)
  where status = 'active' and valid_to is null;

create index if not exists student_class_memberships_student_idx
  on public.student_class_memberships (student_profile_id, academic_year, valid_from desc);

-- Seed students.assign permission and student role (idempotent).
insert into public.permissions (key, description)
values ('students.assign', 'Assign students to departments and classes.')
on conflict (key) do nothing;

insert into public.roles (key, name, description)
values ('student', 'Student', 'Student with self-scoped academic placement and leave access')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.key in ('platform_admin', 'campus_admin', 'hod')
  and p.key = 'students.assign'
on conflict do nothing;

-- Trigger: enforce active student-facing department, matching campus & academic year,
-- and prevent overlapping active memberships for the same student and academic year.
create or replace function public.enforce_student_class_membership_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class_campus_id uuid;
  v_class_year text;
  v_class_status text;
  v_has_students boolean;
  v_dept_status text;
  v_has_overlap boolean;
begin
  select c.campus_id, c.academic_year, c.status, d.has_students, d.status
    into v_class_campus_id, v_class_year, v_class_status, v_has_students, v_dept_status
  from public.classes c
  join public.departments d on d.id = c.department_id
  where c.id = new.class_id;

  if v_class_campus_id is null then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if v_class_campus_id <> new.campus_id then
    raise exception 'Class does not belong to this campus.' using errcode = '23514';
  end if;

  if v_class_year <> new.academic_year then
    raise exception 'Membership academic year must match the selected class academic year.'
      using errcode = '23514';
  end if;

  if not v_has_students then
    raise exception 'Students can only be assigned to student-facing departments.'
      using errcode = '23514';
  end if;

  if new.status = 'active' then
    if v_dept_status <> 'active' or v_class_status <> 'active' then
      raise exception 'Active memberships require an active department and class.'
        using errcode = '23514';
    end if;

    select exists (
      select 1
      from public.student_class_memberships m
      where m.student_profile_id = new.student_profile_id
        and m.academic_year = new.academic_year
        and m.status = 'active'
        and m.valid_to is null
        and (tg_op = 'INSERT' or m.id <> new.id)
    ) into v_has_overlap;

    if v_has_overlap then
      raise exception 'Student already has an active class membership for this academic year.'
        using errcode = '23505';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_student_class_membership on public.student_class_memberships;
create trigger trg_enforce_student_class_membership
  before insert or update on public.student_class_memberships
  for each row execute function public.enforce_student_class_membership_rules();

-- RLS helpers for student placement authorisation.
create or replace function public.can_assign_student_to_department(p_user_id uuid, p_department_id uuid)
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
        or public.has_permission(p_user_id, 'students.assign')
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

create or replace function public.can_read_student_membership(p_user_id uuid, p_student_profile_id uuid, p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_user_id = p_student_profile_id
    or exists (
      select 1
      from public.classes c
      where c.id = p_class_id
        and public.user_belongs_to_campus(p_user_id, c.campus_id)
        and (
          public.can_assign_student_to_department(p_user_id, c.department_id)
          or exists (
            select 1
            from public.user_roles ur
            where ur.user_id = p_user_id
              and ur.scope_type = 'class'
              and ur.scope_id = c.id
              and ur.effective_from <= now()
              and ur.effective_to is null
          )
        )
    );
$$;

revoke all on function public.can_assign_student_to_department(uuid, uuid) from public, anon;
revoke all on function public.can_read_student_membership(uuid, uuid, uuid) from public, anon;
grant execute on function public.can_assign_student_to_department(uuid, uuid) to authenticated;
grant execute on function public.can_read_student_membership(uuid, uuid, uuid) to authenticated;

-- Enable RLS: SELECT only for authenticated users (students read own; teachers read scoped;
-- admins read campus). ALL writes go through audited SECURITY DEFINER RPCs below.
alter table public.student_class_memberships enable row level security;

drop policy if exists scm_select_authorized on public.student_class_memberships;
create policy scm_select_authorized
  on public.student_class_memberships for select to authenticated
  using (public.can_read_student_membership(auth.uid(), student_profile_id, class_id));

revoke all on table public.student_class_memberships from anon, authenticated;
grant select on table public.student_class_memberships to authenticated;

-- Atomic assign/transfer RPC: validates dept/class match, closes previous active row,
-- creates new active membership, and records an audit event in one transaction.
create or replace function public.assign_or_transfer_student_class(
  p_student_profile_id uuid,
  p_department_id uuid,
  p_class_id uuid,
  p_academic_year text,
  p_valid_from date default current_date,
  p_transfer_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_campus_id uuid;
  v_class_dept_id uuid;
  v_class_year text;
  v_class_status text;
  v_has_students boolean;
  v_dept_status text;
  v_prev_id uuid;
  v_prev_class_id uuid;
  v_new_id uuid;
  v_clean_reason text := nullif(btrim(coalesce(p_transfer_reason, '')), '');
  v_effective_from date := coalesce(p_valid_from, current_date);
begin
  if v_actor_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select c.campus_id, c.department_id, c.academic_year, c.status, d.has_students, d.status
    into v_campus_id, v_class_dept_id, v_class_year, v_class_status, v_has_students, v_dept_status
  from public.classes c
  join public.departments d on d.id = c.department_id
  where c.id = p_class_id;

  if v_class_dept_id is null then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if v_class_dept_id <> p_department_id then
    raise exception 'Selected class does not belong to the selected department.'
      using errcode = '23514';
  end if;

  if not public.can_assign_student_to_department(v_actor_id, v_class_dept_id) then
    raise exception 'Permission denied.' using errcode = '42501';
  end if;

  if not v_has_students then
    raise exception 'Students can only be assigned to student-facing departments.'
      using errcode = '23514';
  end if;

  if v_dept_status <> 'active' or v_class_status <> 'active' then
    raise exception 'Active memberships require an active department and class.'
      using errcode = '23514';
  end if;

  if v_class_year <> p_academic_year then
    raise exception 'Academic year must match the selected class academic year.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.profiles p
    join public.campus_memberships cm on cm.user_id = p.id and cm.campus_id = v_campus_id and cm.valid_to is null
    where p.id = p_student_profile_id and p.is_active = true
  ) then
    raise exception 'Student profile not found or inactive in this campus.'
      using errcode = '23503';
  end if;

  select m.id, m.class_id
    into v_prev_id, v_prev_class_id
  from public.student_class_memberships m
  where m.student_profile_id = p_student_profile_id
    and m.academic_year = p_academic_year
    and m.status = 'active'
    and m.valid_to is null
  for update;

  if v_prev_id is not null and v_prev_class_id = p_class_id then
    raise exception 'Student is already actively assigned to this class for the academic year.'
      using errcode = '23505';
  end if;

  if v_prev_id is not null then
    if v_clean_reason is null then
      raise exception 'Transfer reason is required when transferring a student.'
        using errcode = '23514';
    end if;

    update public.student_class_memberships
    set
      status = 'transferred',
      valid_to = greatest(valid_from, v_effective_from),
      updated_at = now()
    where id = v_prev_id;
  end if;

  insert into public.student_class_memberships (
    campus_id, student_profile_id, class_id, academic_year,
    valid_from, valid_to, status, assigned_by, transfer_reason
  )
  values (
    v_campus_id, p_student_profile_id, p_class_id, p_academic_year,
    v_effective_from, null, 'active', v_actor_id, v_clean_reason
  )
  returning id into v_new_id;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    v_actor_id,
    p_student_profile_id,
    case when v_prev_id is not null then 'student.class.transfer' else 'student.class.assign' end,
    jsonb_build_object(
      'campusId', v_campus_id,
      'membershipId', v_new_id,
      'previousMembershipId', v_prev_id,
      'previousClassId', v_prev_class_id,
      'departmentId', v_class_dept_id,
      'classId', p_class_id,
      'academicYear', p_academic_year,
      'validFrom', v_effective_from,
      'reason', v_clean_reason
    )
  );

  return v_new_id;
end;
$$;

-- All-or-nothing transactional bulk assignment RPC (any error rolls back the entire batch).
create or replace function public.bulk_assign_student_classes(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_count integer := 0;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Bulk batch must be a non-empty array.' using errcode = '22023';
  end if;

  for v_row in select value from jsonb_array_elements(p_rows)
  loop
    perform public.assign_or_transfer_student_class(
      (v_row ->> 'studentProfileId')::uuid,
      (v_row ->> 'departmentId')::uuid,
      (v_row ->> 'classId')::uuid,
      v_row ->> 'academicYear',
      coalesce((v_row ->> 'validFrom')::date, current_date),
      v_row ->> 'reason'
    );
    v_count := v_count + 1;
  end loop;

  insert into public.audit_events (actor_id, target_id, action, meta)
  values (
    auth.uid(),
    null,
    'student.class.bulk_assign',
    jsonb_build_object('count', v_count)
  );

  return v_count;
end;
$$;

revoke all on function public.assign_or_transfer_student_class(uuid, uuid, uuid, text, date, text) from public, anon;
revoke all on function public.bulk_assign_student_classes(jsonb) from public, anon;
grant execute on function public.assign_or_transfer_student_class(uuid, uuid, uuid, text, date, text) to authenticated;
grant execute on function public.bulk_assign_student_classes(jsonb) to authenticated;
