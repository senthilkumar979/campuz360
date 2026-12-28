-- Campuz360 demo seed. Idempotent: safe to re-run.
-- Existing demo rows are skipped; missing rows are inserted.
-- Does not delete existing Auth users or catalog rows.
-- Run with: pnpm db:seed
-- Dummy login: demo01@campuz360.test … demo22@campuz360.test
-- Shared demo password: Campuz360Demo1!

-- ---------------------------------------------------------------------------
-- Auth users (profiles + default user role are created by handle_new_user)
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  email_change_token_current,
  reauthentication_token,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  is_sso_user,
  is_anonymous
)
select
  '00000000-0000-0000-0000-000000000000',
  demo.id,
  'authenticated',
  'authenticated',
  demo.email,
  extensions.crypt('Campuz360Demo1!', extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '',
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', demo.display_name),
  now(),
  now(),
  false,
  false
from (
  values
    ('11111111-1111-4111-8111-000000000001'::uuid, 'demo01@campuz360.test', 'Aisha Rahman'),
    ('11111111-1111-4111-8111-000000000002'::uuid, 'demo02@campuz360.test', 'Ben Okonkwo'),
    ('11111111-1111-4111-8111-000000000003'::uuid, 'demo03@campuz360.test', 'Chen Wei'),
    ('11111111-1111-4111-8111-000000000004'::uuid, 'demo04@campuz360.test', 'Diya Patel'),
    ('11111111-1111-4111-8111-000000000005'::uuid, 'demo05@campuz360.test', 'Emil Johansson'),
    ('11111111-1111-4111-8111-000000000006'::uuid, 'demo06@campuz360.test', 'Fatima Alami'),
    ('11111111-1111-4111-8111-000000000007'::uuid, 'demo07@campuz360.test', 'Grace Mensah'),
    ('11111111-1111-4111-8111-000000000008'::uuid, 'demo08@campuz360.test', 'Hiro Tanaka'),
    ('11111111-1111-4111-8111-000000000009'::uuid, 'demo09@campuz360.test', 'Ines Costa'),
    ('11111111-1111-4111-8111-000000000010'::uuid, 'demo10@campuz360.test', 'Jamal Wright'),
    ('11111111-1111-4111-8111-000000000011'::uuid, 'demo11@campuz360.test', 'Kavya Iyer'),
    ('11111111-1111-4111-8111-000000000012'::uuid, 'demo12@campuz360.test', 'Leo Martins'),
    ('11111111-1111-4111-8111-000000000013'::uuid, 'demo13@campuz360.test', 'Maya Singh'),
    ('11111111-1111-4111-8111-000000000014'::uuid, 'demo14@campuz360.test', 'Noah Berg'),
    ('11111111-1111-4111-8111-000000000015'::uuid, 'demo15@campuz360.test', 'Omar Haddad'),
    ('11111111-1111-4111-8111-000000000016'::uuid, 'demo16@campuz360.test', 'Priya Nair'),
    ('11111111-1111-4111-8111-000000000017'::uuid, 'demo17@campuz360.test', 'Quinn Adler'),
    ('11111111-1111-4111-8111-000000000018'::uuid, 'demo18@campuz360.test', 'Rosa Alvarez'),
    ('11111111-1111-4111-8111-000000000019'::uuid, 'demo19@campuz360.test', 'Samir Khan'),
    ('11111111-1111-4111-8111-000000000020'::uuid, 'demo20@campuz360.test', 'Tess Nguyen'),
    ('11111111-1111-4111-8111-000000000021'::uuid, 'demo21@campuz360.test', 'Uma Krishnan'),
    ('11111111-1111-4111-8111-000000000022'::uuid, 'demo22@campuz360.test', 'Victor Okada')
) as demo(id, email, display_name)
where not exists (
  select 1
  from auth.users existing
  where existing.email = demo.email
     or existing.id = demo.id
)
on conflict (id) do nothing;

insert into auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  gen_random_uuid(),
  u.id,
  jsonb_build_object(
    'sub', u.id::text,
    'email', u.email,
    'email_verified', true,
    'phone_verified', false
  ),
  'email',
  u.id::text,
  now(),
  now(),
  now()
from auth.users u
where u.email like 'demo%@campuz360.test'
  and not exists (
    select 1
    from auth.identities i
    where (i.user_id = u.id and i.provider = 'email')
       or (i.provider = 'email' and i.provider_id = u.id::text)
  )
on conflict do nothing;

update public.profiles p
set
  display_name = demo.display_name,
  phone = demo.phone,
  is_active = demo.is_active,
  updated_at = now()
from auth.users u
join (
  values
    ('demo01@campuz360.test', 'Aisha Rahman', '555-0101', true),
    ('demo02@campuz360.test', 'Ben Okonkwo', '555-0102', true),
    ('demo03@campuz360.test', 'Chen Wei', '555-0103', true),
    ('demo04@campuz360.test', 'Diya Patel', '555-0104', true),
    ('demo05@campuz360.test', 'Emil Johansson', '555-0105', true),
    ('demo06@campuz360.test', 'Fatima Alami', '555-0106', true),
    ('demo07@campuz360.test', 'Grace Mensah', '555-0107', true),
    ('demo08@campuz360.test', 'Hiro Tanaka', '555-0108', true),
    ('demo09@campuz360.test', 'Ines Costa', '555-0109', true),
    ('demo10@campuz360.test', 'Jamal Wright', '555-0110', true),
    ('demo11@campuz360.test', 'Kavya Iyer', '555-0111', true),
    ('demo12@campuz360.test', 'Leo Martins', '555-0112', false),
    ('demo13@campuz360.test', 'Maya Singh', '555-0113', true),
    ('demo14@campuz360.test', 'Noah Berg', '555-0114', true),
    ('demo15@campuz360.test', 'Omar Haddad', '555-0115', true),
    ('demo16@campuz360.test', 'Priya Nair', '555-0116', true),
    ('demo17@campuz360.test', 'Quinn Adler', '555-0117', true),
    ('demo18@campuz360.test', 'Rosa Alvarez', '555-0118', true),
    ('demo19@campuz360.test', 'Samir Khan', '555-0119', true),
    ('demo20@campuz360.test', 'Tess Nguyen', '555-0120', true),
    ('demo21@campuz360.test', 'Uma Krishnan', '555-0121', true),
    ('demo22@campuz360.test', 'Victor Okada', '555-0122', true)
) as demo(email, display_name, phone, is_active)
  on demo.email = u.email
where p.id = u.id
  and (
    p.display_name is distinct from demo.display_name
    or p.phone is distinct from demo.phone
    or p.is_active is distinct from demo.is_active
  );

-- ---------------------------------------------------------------------------
-- Nexus catalog, orgs, extra roles, memberships, audit
-- ---------------------------------------------------------------------------

insert into public.roles (key, name, description)
values
  ('demo_advisor', 'Demo Advisor', 'Demo-only advisor label'),
  ('demo_registrar', 'Demo Registrar', 'Demo-only registrar label'),
  ('demo_club_lead', 'Demo Club Lead', 'Demo-only club lead label'),
  ('demo_resident_assistant', 'Demo Resident Assistant', 'Demo-only RA label'),
  ('demo_event_host', 'Demo Event Host', 'Demo-only event host label'),
  ('demo_librarian', 'Demo Librarian', 'Demo-only librarian label'),
  ('demo_guest', 'Demo Guest', 'Demo-only guest label')
on conflict (key) do nothing;

insert into public.org_units (name, parent_id)
select extra.name, parent.id
from (
  values
    ('School of Engineering', null),
    ('Robotics Club', null),
    ('Housing Office', null),
    ('School of Computing', 'School of Engineering'),
    ('School of Design', null),
    ('Debate Club', 'School of Engineering'),
    ('Photography Club', null),
    ('Student Council', null),
    ('Sports Office', null),
    ('Library Services', null),
    ('School of Arts', null),
    ('Chess Club', null),
    ('Hiking Club', null),
    ('Jazz Ensemble', null),
    ('Film Club', null),
    ('Volunteer Office', null),
    ('Career Center', null),
    ('Health Clinic', null),
    ('International Office', null),
    ('Alumni Office', null)
) as extra(name, parent_name)
left join lateral (
  select ou.id
  from public.org_units ou
  where ou.name = extra.parent_name
  order by ou.created_at
  limit 1
) as parent on true
where not exists (
  select 1 from public.org_units existing where existing.name = extra.name
);

insert into public.user_roles (user_id, role_id, module_scope)
select p.id, r.id, grant_row.module_scope
from (
  values
    ('demo01@campuz360.test', 'platform_admin', null),
    ('demo02@campuz360.test', 'module_admin', 'flow'),
    ('demo03@campuz360.test', 'module_admin', 'connect'),
    ('demo04@campuz360.test', 'module_admin', 'sphere'),
    ('demo05@campuz360.test', 'module_admin', 'residence'),
    ('demo06@campuz360.test', 'module_admin', 'pulse'),
    ('demo07@campuz360.test', 'demo_advisor', null),
    ('demo08@campuz360.test', 'demo_club_lead', null),
    ('demo13@campuz360.test', 'demo_registrar', null),
    ('demo14@campuz360.test', 'demo_librarian', null),
    ('demo15@campuz360.test', 'demo_event_host', null),
    ('demo16@campuz360.test', 'demo_resident_assistant', null),
    ('demo17@campuz360.test', 'demo_guest', null)
) as grant_row(email, role_key, module_scope)
join auth.users u on u.email = grant_row.email
join public.profiles p on p.id = u.id
join public.roles r on r.key = grant_row.role_key
where not exists (
  select 1
  from public.user_roles existing
  where existing.user_id = p.id
    and existing.role_id = r.id
    and existing.org_unit_id is null
    and existing.module_scope is not distinct from grant_row.module_scope
)
on conflict do nothing;

insert into public.org_memberships (user_id, org_unit_id)
select p.id, ou.id
from (
  values
    ('demo01@campuz360.test', 'Student Council'),
    ('demo02@campuz360.test', 'School of Engineering'),
    ('demo03@campuz360.test', 'School of Computing'),
    ('demo04@campuz360.test', 'Robotics Club'),
    ('demo05@campuz360.test', 'Housing Office'),
    ('demo06@campuz360.test', 'Sports Office'),
    ('demo07@campuz360.test', 'Debate Club'),
    ('demo08@campuz360.test', 'Photography Club'),
    ('demo09@campuz360.test', 'Library Services'),
    ('demo10@campuz360.test', 'School of Design'),
    ('demo11@campuz360.test', 'Robotics Club'),
    ('demo12@campuz360.test', 'Housing Office'),
    ('demo13@campuz360.test', 'Career Center'),
    ('demo14@campuz360.test', 'Library Services'),
    ('demo15@campuz360.test', 'Jazz Ensemble'),
    ('demo16@campuz360.test', 'Housing Office'),
    ('demo17@campuz360.test', 'International Office'),
    ('demo18@campuz360.test', 'School of Arts'),
    ('demo19@campuz360.test', 'Chess Club'),
    ('demo20@campuz360.test', 'Health Clinic'),
    ('demo21@campuz360.test', 'Volunteer Office'),
    ('demo22@campuz360.test', 'Alumni Office')
) as membership(email, org_name)
join auth.users u on u.email = membership.email
join public.profiles p on p.id = u.id
join lateral (
  select ou.id
  from public.org_units ou
  where ou.name = membership.org_name
  order by ou.created_at
  limit 1
) as ou on true
on conflict (user_id, org_unit_id) do nothing;

insert into public.audit_events (actor_id, target_id, action, meta)
select actor.id, target.id, event.action, event.meta::jsonb
from (
  values
    ('demo01@campuz360.test', 'demo02@campuz360.test', 'role.grant', '{"role":"module_admin","moduleScope":"flow"}'),
    ('demo01@campuz360.test', 'demo03@campuz360.test', 'role.grant', '{"role":"module_admin","moduleScope":"connect"}'),
    ('demo01@campuz360.test', 'demo04@campuz360.test', 'role.grant', '{"role":"module_admin","moduleScope":"sphere"}'),
    ('demo01@campuz360.test', 'demo05@campuz360.test', 'role.grant', '{"role":"module_admin","moduleScope":"residence"}'),
    ('demo01@campuz360.test', 'demo06@campuz360.test', 'role.grant', '{"role":"module_admin","moduleScope":"pulse"}'),
    ('demo01@campuz360.test', 'demo12@campuz360.test', 'user.suspend', '{"reason":"demo suspension"}'),
    ('demo01@campuz360.test', 'demo07@campuz360.test', 'role.grant', '{"role":"demo_advisor"}'),
    ('demo01@campuz360.test', 'demo08@campuz360.test', 'role.grant', '{"role":"demo_club_lead"}'),
    ('demo01@campuz360.test', 'demo01@campuz360.test', 'role.grant', '{"role":"platform_admin"}'),
    ('demo01@campuz360.test', 'demo09@campuz360.test', 'org.member.add', '{"org":"Library Services"}'),
    ('demo01@campuz360.test', 'demo10@campuz360.test', 'org.member.add', '{"org":"School of Design"}'),
    ('demo01@campuz360.test', 'demo11@campuz360.test', 'org.member.add', '{"org":"Robotics Club"}'),
    ('demo01@campuz360.test', 'demo13@campuz360.test', 'role.grant', '{"role":"demo_registrar"}'),
    ('demo01@campuz360.test', 'demo14@campuz360.test', 'role.grant', '{"role":"demo_librarian"}'),
    ('demo01@campuz360.test', 'demo15@campuz360.test', 'role.grant', '{"role":"demo_event_host"}'),
    ('demo01@campuz360.test', 'demo16@campuz360.test', 'role.grant', '{"role":"demo_resident_assistant"}'),
    ('demo01@campuz360.test', 'demo17@campuz360.test', 'role.grant', '{"role":"demo_guest"}'),
    ('demo01@campuz360.test', 'demo18@campuz360.test', 'org.member.add', '{"org":"School of Arts"}'),
    ('demo01@campuz360.test', 'demo19@campuz360.test', 'org.member.add', '{"org":"Chess Club"}'),
    ('demo01@campuz360.test', 'demo20@campuz360.test', 'org.member.add', '{"org":"Health Clinic"}'),
    ('demo01@campuz360.test', 'demo21@campuz360.test', 'org.member.add', '{"org":"Volunteer Office"}'),
    ('demo01@campuz360.test', 'demo22@campuz360.test', 'org.member.add', '{"org":"Alumni Office"}')
) as event(actor_email, target_email, action, meta)
join auth.users actor_user on actor_user.email = event.actor_email
join public.profiles actor on actor.id = actor_user.id
join auth.users target_user on target_user.email = event.target_email
join public.profiles target on target.id = target_user.id
where not exists (
  select 1
  from public.audit_events existing
  where existing.actor_id = actor.id
    and existing.target_id = target.id
    and existing.action = event.action
    and existing.meta = event.meta::jsonb
);

-- ---------------------------------------------------------------------------
-- Flow
-- ---------------------------------------------------------------------------

insert into public.flow_requests (
  requester_id, type, date_from, date_to, reason, status, current_stage
)
select p.id, 'leave', req.date_from::date, req.date_to::date, req.reason, req.status, req.current_stage
from (
  values
    ('demo07@campuz360.test', '2026-01-12', '2026-01-14', 'Demo leave 01: family visit', 'pending', 'advisor'),
    ('demo08@campuz360.test', '2026-01-20', '2026-01-21', 'Demo leave 02: medical appointment', 'pending', 'advisor'),
    ('demo09@campuz360.test', '2026-02-02', '2026-02-04', 'Demo leave 03: conference travel', 'advisor_approved', 'registrar'),
    ('demo10@campuz360.test', '2026-02-10', '2026-02-11', 'Demo leave 04: campus interview', 'advisor_approved', 'registrar'),
    ('demo11@campuz360.test', '2026-02-16', '2026-02-18', 'Demo leave 05: personal leave', 'completed', 'done'),
    ('demo07@campuz360.test', '2026-03-03', '2026-03-03', 'Demo leave 06: morning appointment', 'completed', 'done'),
    ('demo08@campuz360.test', '2026-03-09', '2026-03-10', 'Demo leave 07: rejected travel', 'rejected', 'done'),
    ('demo09@campuz360.test', '2026-03-16', '2026-03-17', 'Demo leave 08: incomplete documents', 'rejected', 'done'),
    ('demo10@campuz360.test', '2026-03-23', '2026-03-25', 'Demo leave 09: exam preparation', 'pending', 'advisor'),
    ('demo11@campuz360.test', '2026-04-01', '2026-04-02', 'Demo leave 10: sports meet', 'completed', 'done'),
    ('demo02@campuz360.test', '2026-04-08', '2026-04-09', 'Demo leave 11: advisor offsite', 'pending', 'advisor'),
    ('demo01@campuz360.test', '2026-04-15', '2026-04-16', 'Demo leave 12: admin workshop', 'advisor_approved', 'registrar'),
    ('demo13@campuz360.test', '2026-04-22', '2026-04-23', 'Demo leave 13: registrar training', 'pending', 'advisor'),
    ('demo14@campuz360.test', '2026-04-27', '2026-04-28', 'Demo leave 14: library conference', 'advisor_approved', 'registrar'),
    ('demo15@campuz360.test', '2026-05-04', '2026-05-05', 'Demo leave 15: event setup', 'completed', 'done'),
    ('demo16@campuz360.test', '2026-05-11', '2026-05-12', 'Demo leave 16: residence duty swap', 'rejected', 'done'),
    ('demo17@campuz360.test', '2026-05-18', '2026-05-19', 'Demo leave 17: visa appointment', 'pending', 'advisor'),
    ('demo18@campuz360.test', '2026-05-25', '2026-05-26', 'Demo leave 18: studio critique', 'advisor_approved', 'registrar'),
    ('demo19@campuz360.test', '2026-06-01', '2026-06-02', 'Demo leave 19: chess open', 'completed', 'done'),
    ('demo20@campuz360.test', '2026-06-08', '2026-06-09', 'Demo leave 20: clinic volunteer', 'pending', 'advisor'),
    ('demo21@campuz360.test', '2026-06-15', '2026-06-16', 'Demo leave 21: service trip', 'rejected', 'done'),
    ('demo22@campuz360.test', '2026-06-22', '2026-06-23', 'Demo leave 22: alumni panel', 'completed', 'done')
) as req(email, date_from, date_to, reason, status, current_stage)
join auth.users u on u.email = req.email
join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.flow_requests existing where existing.reason = req.reason
);

insert into public.flow_approval_events (request_id, actor_id, action, stage, comment)
select r.id, r.requester_id, 'submit', 'advisor', 'Demo submit'
from public.flow_requests r
where r.reason like 'Demo leave %'
  and not exists (
    select 1
    from public.flow_approval_events e
    where e.request_id = r.id
      and e.action = 'submit'
  );

insert into public.flow_approval_events (request_id, actor_id, action, stage, comment)
select r.id, approver.id, ev.action, ev.stage, ev.comment
from public.flow_requests r
join (
  values
    ('Demo leave 03: conference travel', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 04: campus interview', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 05: personal leave', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 05: personal leave', 'approve', 'registrar', 'Demo registrar approved'),
    ('Demo leave 06: morning appointment', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 06: morning appointment', 'approve', 'registrar', 'Demo registrar approved'),
    ('Demo leave 07: rejected travel', 'reject', 'advisor', 'Demo advisor rejected'),
    ('Demo leave 08: incomplete documents', 'reject', 'advisor', 'Demo advisor rejected'),
    ('Demo leave 10: sports meet', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 10: sports meet', 'approve', 'registrar', 'Demo registrar approved'),
    ('Demo leave 12: admin workshop', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 14: library conference', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 15: event setup', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 15: event setup', 'approve', 'registrar', 'Demo registrar approved'),
    ('Demo leave 16: residence duty swap', 'reject', 'advisor', 'Demo advisor rejected'),
    ('Demo leave 18: studio critique', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 19: chess open', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 19: chess open', 'approve', 'registrar', 'Demo registrar approved'),
    ('Demo leave 21: service trip', 'reject', 'advisor', 'Demo advisor rejected'),
    ('Demo leave 22: alumni panel', 'approve', 'advisor', 'Demo advisor approved'),
    ('Demo leave 22: alumni panel', 'approve', 'registrar', 'Demo registrar approved')
) as ev(reason, action, stage, comment)
  on ev.reason = r.reason
join auth.users approver_user on approver_user.email = 'demo02@campuz360.test'
join public.profiles approver on approver.id = approver_user.id
where not exists (
  select 1
  from public.flow_approval_events existing
  where existing.request_id = r.id
    and existing.action = ev.action
    and existing.stage = ev.stage
);

-- ---------------------------------------------------------------------------
-- Connect
-- ---------------------------------------------------------------------------

insert into public.connect_announcements (author_id, title, content, audience)
select p.id, ann.title, ann.content, ann.audience
from (
  values
    ('Demo announcement 01: Welcome week', 'Orientation starts Monday in the main hall.', 'all'),
    ('Demo announcement 02: Library hours', 'The library stays open until 22:00 this week.', 'all'),
    ('Demo announcement 03: Student mixer', 'Student mixer is Friday at 18:00.', 'students'),
    ('Demo announcement 04: Staff briefing', 'Staff briefing is Tuesday at 09:00.', 'staff'),
    ('Demo announcement 05: Exam timetable', 'The exam timetable is now published.', 'students'),
    ('Demo announcement 06: Payroll notice', 'Payroll cutoff is the 25th.', 'staff'),
    ('Demo announcement 07: Health clinic', 'Walk-in clinic hours are posted.', 'all'),
    ('Demo announcement 08: Club fair', 'Club fair booths open at noon.', 'students'),
    ('Demo announcement 09: Facilities update', 'Building B water will be off Sunday.', 'all'),
    ('Demo announcement 10: Research seminar', 'Faculty research seminar on Thursday.', 'staff'),
    ('Demo announcement 11: Shuttle change', 'Evening shuttle now leaves at 21:30.', 'all'),
    ('Demo announcement 12: Career fair', 'Career fair registration is open.', 'students'),
    ('Demo announcement 13: Studio hours', 'The art studio stays open until 21:00.', 'students'),
    ('Demo announcement 14: Staff parking', 'Staff parking permits renew next week.', 'staff'),
    ('Demo announcement 15: Blood drive', 'The blood drive is in the student center.', 'all'),
    ('Demo announcement 16: Thesis deadline', 'Thesis uploads close on Friday.', 'students'),
    ('Demo announcement 17: Payroll workshop', 'Payroll workshop is Wednesday at 10:00.', 'staff'),
    ('Demo announcement 18: Lost and found', 'Collect lost items from reception.', 'all'),
    ('Demo announcement 19: Internship board', 'New internship listings are posted.', 'students'),
    ('Demo announcement 20: Faculty meeting', 'Faculty meeting is Thursday at 15:00.', 'staff'),
    ('Demo announcement 21: Weather notice', 'Outdoor sports move indoors if it rains.', 'all'),
    ('Demo announcement 22: Graduation rehearsal', 'Graduation rehearsal attendance is required.', 'students')
) as ann(title, content, audience)
join auth.users u on u.email = 'demo03@campuz360.test'
join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.connect_announcements existing where existing.title = ann.title
);

insert into public.connect_notifications (user_id, title, message, link, category, is_read)
select p.id, note.title, note.message, note.link, note.category, note.is_read
from (
  values
    ('demo01@campuz360.test', 'Demo notice 01', 'Your admin workshop leave was updated.', '/flow', 'workflow', false),
    ('demo02@campuz360.test', 'Demo notice 02', 'A new leave request is waiting.', '/flow/tasks', 'workflow', false),
    ('demo03@campuz360.test', 'Demo notice 03', 'Your announcement was published.', '/connect', 'announcements', true),
    ('demo04@campuz360.test', 'Demo notice 04', 'A join request is pending.', '/sphere', 'system', false),
    ('demo05@campuz360.test', 'Demo notice 05', 'A maintenance ticket was filed.', '/residence/maintenance', 'system', false),
    ('demo06@campuz360.test', 'Demo notice 06', 'Your event is tomorrow.', '/pulse', 'events', false),
    ('demo07@campuz360.test', 'Demo notice 07', 'Leave request submitted.', '/flow', 'workflow', true),
    ('demo08@campuz360.test', 'Demo notice 08', 'Welcome to Campuz360.', '/connect', 'system', false),
    ('demo09@campuz360.test', 'Demo notice 09', 'Club fair starts at noon.', '/connect', 'announcements', false),
    ('demo10@campuz360.test', 'Demo notice 10', 'You were waitlisted for a workshop.', '/pulse', 'events', false),
    ('demo11@campuz360.test', 'Demo notice 11', 'Your leave was approved.', '/flow', 'workflow', true),
    ('demo12@campuz360.test', 'Demo notice 12', 'Account access is paused.', '/nexus', 'system', false),
    ('demo13@campuz360.test', 'Demo notice 13', 'Registrar training leave is waiting.', '/flow', 'workflow', false),
    ('demo14@campuz360.test', 'Demo notice 14', 'A library conference request was updated.', '/flow', 'workflow', true),
    ('demo15@campuz360.test', 'Demo notice 15', 'Your event setup leave was approved.', '/flow', 'workflow', true),
    ('demo16@campuz360.test', 'Demo notice 16', 'A housing ticket needs a follow-up.', '/residence/maintenance', 'system', false),
    ('demo17@campuz360.test', 'Demo notice 17', 'International office hours are posted.', '/connect', 'announcements', false),
    ('demo18@campuz360.test', 'Demo notice 18', 'Studio critique starts at 14:00.', '/pulse', 'events', false),
    ('demo19@campuz360.test', 'Demo notice 19', 'Chess open registration is open.', '/pulse', 'events', false),
    ('demo20@campuz360.test', 'Demo notice 20', 'Clinic volunteer briefing is tomorrow.', '/connect', 'announcements', false),
    ('demo21@campuz360.test', 'Demo notice 21', 'Your service trip leave was declined.', '/flow', 'workflow', true),
    ('demo22@campuz360.test', 'Demo notice 22', 'Alumni panel leave was approved.', '/flow', 'workflow', true)
) as note(email, title, message, link, category, is_read)
join auth.users u on u.email = note.email
join public.profiles p on p.id = u.id
where not exists (
  select 1
  from public.connect_notifications existing
  where existing.user_id = p.id
    and existing.title = note.title
);

insert into public.connect_preferences (
  user_id,
  email_workflow,
  email_announcements,
  email_events,
  inapp_workflow,
  inapp_announcements,
  inapp_events
)
select
  p.id,
  pref.email_workflow,
  pref.email_announcements,
  pref.email_events,
  pref.inapp_workflow,
  pref.inapp_announcements,
  pref.inapp_events
from (
  values
    ('demo01@campuz360.test', true, true, true, true, true, true),
    ('demo02@campuz360.test', true, false, true, true, true, true),
    ('demo03@campuz360.test', false, true, true, true, true, false),
    ('demo04@campuz360.test', true, true, false, true, true, true),
    ('demo05@campuz360.test', true, true, true, false, true, true),
    ('demo06@campuz360.test', false, false, true, true, true, true),
    ('demo07@campuz360.test', true, true, true, true, false, true),
    ('demo08@campuz360.test', true, true, true, true, true, true),
    ('demo09@campuz360.test', false, true, false, true, true, true),
    ('demo10@campuz360.test', true, false, true, true, true, false),
    ('demo11@campuz360.test', true, true, true, true, true, true),
    ('demo12@campuz360.test', false, false, false, true, true, true),
    ('demo13@campuz360.test', true, true, false, true, true, true),
    ('demo14@campuz360.test', true, false, true, true, true, true),
    ('demo15@campuz360.test', false, true, true, true, true, true),
    ('demo16@campuz360.test', true, true, true, false, true, true),
    ('demo17@campuz360.test', true, true, true, true, false, true),
    ('demo18@campuz360.test', false, true, false, true, true, true),
    ('demo19@campuz360.test', true, false, true, true, true, false),
    ('demo20@campuz360.test', true, true, true, true, true, true),
    ('demo21@campuz360.test', false, false, true, true, true, true),
    ('demo22@campuz360.test', true, true, true, true, true, true)
) as pref(
  email,
  email_workflow,
  email_announcements,
  email_events,
  inapp_workflow,
  inapp_announcements,
  inapp_events
)
join auth.users u on u.email = pref.email
join public.profiles p on p.id = u.id
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Sphere
-- ---------------------------------------------------------------------------

insert into public.sphere_communities (name, description, is_private, created_by)
select comm.name, comm.description, comm.is_private, p.id
from (
  values
    ('Demo Community 01: Robotics', 'Build and compete with campus robots.', false, 'demo04@campuz360.test'),
    ('Demo Community 02: Debate', 'Weekly debate practice.', false, 'demo07@campuz360.test'),
    ('Demo Community 03: Photography', 'Photo walks and critiques.', false, 'demo08@campuz360.test'),
    ('Demo Community 04: Chess', 'Casual and ranked chess nights.', false, 'demo09@campuz360.test'),
    ('Demo Community 05: Hiking', 'Weekend trail plans.', false, 'demo10@campuz360.test'),
    ('Demo Community 06: Jazz', 'Campus jazz ensemble.', false, 'demo11@campuz360.test'),
    ('Demo Community 07: Coding Lab', 'Private project studio.', true, 'demo04@campuz360.test'),
    ('Demo Community 08: Film Club', 'Private screening circle.', true, 'demo08@campuz360.test'),
    ('Demo Community 09: Volunteer Hub', 'Service project coordination.', false, 'demo01@campuz360.test'),
    ('Demo Community 10: Design Guild', 'Portfolio reviews.', false, 'demo10@campuz360.test'),
    ('Demo Community 11: Cooking Club', 'Shared campus recipes and potlucks.', false, 'demo13@campuz360.test'),
    ('Demo Community 12: Astronomy', 'Night-sky viewing sessions.', false, 'demo14@campuz360.test'),
    ('Demo Community 13: Theater', 'Campus plays and rehearsals.', false, 'demo15@campuz360.test'),
    ('Demo Community 14: Cycling', 'Group rides around campus.', false, 'demo16@campuz360.test'),
    ('Demo Community 15: Poetry', 'Open-mic and writing circle.', false, 'demo17@campuz360.test'),
    ('Demo Community 16: Makerspace', 'Private workshop for hardware builds.', true, 'demo18@campuz360.test'),
    ('Demo Community 17: Language Exchange', 'Practice partners for new languages.', false, 'demo19@campuz360.test'),
    ('Demo Community 18: Board Games', 'Weekly tabletop nights.', false, 'demo20@campuz360.test'),
    ('Demo Community 19: Sustainability', 'Campus green projects.', false, 'demo21@campuz360.test'),
    ('Demo Community 20: Alumni Mentors', 'Private mentor matching circle.', true, 'demo22@campuz360.test')
) as comm(name, description, is_private, creator_email)
join auth.users u on u.email = comm.creator_email
join public.profiles p on p.id = u.id
on conflict (name) do nothing;

insert into public.sphere_memberships (community_id, user_id, role, status)
select c.id, p.id, mem.role, mem.status
from (
  values
    ('Demo Community 01: Robotics', 'demo04@campuz360.test', 'moderator', 'active'),
    ('Demo Community 01: Robotics', 'demo07@campuz360.test', 'member', 'active'),
    ('Demo Community 01: Robotics', 'demo11@campuz360.test', 'member', 'active'),
    ('Demo Community 02: Debate', 'demo07@campuz360.test', 'moderator', 'active'),
    ('Demo Community 02: Debate', 'demo08@campuz360.test', 'member', 'active'),
    ('Demo Community 03: Photography', 'demo08@campuz360.test', 'moderator', 'active'),
    ('Demo Community 03: Photography', 'demo09@campuz360.test', 'member', 'pending'),
    ('Demo Community 04: Chess', 'demo09@campuz360.test', 'moderator', 'active'),
    ('Demo Community 05: Hiking', 'demo10@campuz360.test', 'moderator', 'active'),
    ('Demo Community 06: Jazz', 'demo11@campuz360.test', 'moderator', 'active'),
    ('Demo Community 07: Coding Lab', 'demo04@campuz360.test', 'moderator', 'active'),
    ('Demo Community 07: Coding Lab', 'demo02@campuz360.test', 'member', 'pending'),
    ('Demo Community 08: Film Club', 'demo08@campuz360.test', 'moderator', 'active'),
    ('Demo Community 09: Volunteer Hub', 'demo01@campuz360.test', 'moderator', 'active'),
    ('Demo Community 10: Design Guild', 'demo10@campuz360.test', 'moderator', 'active'),
    ('Demo Community 10: Design Guild', 'demo03@campuz360.test', 'member', 'rejected'),
    ('Demo Community 11: Cooking Club', 'demo13@campuz360.test', 'moderator', 'active'),
    ('Demo Community 11: Cooking Club', 'demo18@campuz360.test', 'member', 'active'),
    ('Demo Community 12: Astronomy', 'demo14@campuz360.test', 'moderator', 'active'),
    ('Demo Community 13: Theater', 'demo15@campuz360.test', 'moderator', 'active'),
    ('Demo Community 14: Cycling', 'demo16@campuz360.test', 'moderator', 'active'),
    ('Demo Community 14: Cycling', 'demo19@campuz360.test', 'member', 'pending'),
    ('Demo Community 15: Poetry', 'demo17@campuz360.test', 'moderator', 'active'),
    ('Demo Community 16: Makerspace', 'demo18@campuz360.test', 'moderator', 'active'),
    ('Demo Community 16: Makerspace', 'demo13@campuz360.test', 'member', 'pending'),
    ('Demo Community 17: Language Exchange', 'demo19@campuz360.test', 'moderator', 'active'),
    ('Demo Community 18: Board Games', 'demo20@campuz360.test', 'moderator', 'active'),
    ('Demo Community 19: Sustainability', 'demo21@campuz360.test', 'moderator', 'active'),
    ('Demo Community 20: Alumni Mentors', 'demo22@campuz360.test', 'moderator', 'active'),
    ('Demo Community 20: Alumni Mentors', 'demo17@campuz360.test', 'member', 'rejected')
) as mem(community_name, email, role, status)
join public.sphere_communities c on c.name = mem.community_name
join auth.users u on u.email = mem.email
join public.profiles p on p.id = u.id
on conflict (community_id, user_id) do nothing;

insert into public.sphere_posts (community_id, author_id, title, body)
select c.id, p.id, post.title, post.body
from (
  values
    ('Demo Community 01: Robotics', 'demo04@campuz360.test', 'Demo post 01', 'Kickoff meeting is Wednesday.'),
    ('Demo Community 02: Debate', 'demo07@campuz360.test', 'Demo post 02', 'Motion list for this week.'),
    ('Demo Community 03: Photography', 'demo08@campuz360.test', 'Demo post 03', 'Golden hour walk on Friday.'),
    ('Demo Community 04: Chess', 'demo09@campuz360.test', 'Demo post 04', 'Blitz night sign-up is open.'),
    ('Demo Community 05: Hiking', 'demo10@campuz360.test', 'Demo post 05', 'Trail map for Sunday.'),
    ('Demo Community 06: Jazz', 'demo11@campuz360.test', 'Demo post 06', 'Rehearsal moved to room 204.'),
    ('Demo Community 07: Coding Lab', 'demo04@campuz360.test', 'Demo post 07', 'Private lab sprint starts Monday.'),
    ('Demo Community 08: Film Club', 'demo08@campuz360.test', 'Demo post 08', 'This week we watch a campus short.'),
    ('Demo Community 09: Volunteer Hub', 'demo01@campuz360.test', 'Demo post 09', 'Food drive packing on Saturday.'),
    ('Demo Community 10: Design Guild', 'demo10@campuz360.test', 'Demo post 10', 'Bring one portfolio piece.'),
    ('Demo Community 11: Cooking Club', 'demo13@campuz360.test', 'Demo post 11', 'Potluck signup is open.'),
    ('Demo Community 12: Astronomy', 'demo14@campuz360.test', 'Demo post 12', 'Telescope night is Thursday.'),
    ('Demo Community 13: Theater', 'demo15@campuz360.test', 'Demo post 13', 'Auditions start after class.'),
    ('Demo Community 14: Cycling', 'demo16@campuz360.test', 'Demo post 14', 'Meet at the north gate at 07:00.'),
    ('Demo Community 15: Poetry', 'demo17@campuz360.test', 'Demo post 15', 'Bring one original poem.'),
    ('Demo Community 16: Makerspace', 'demo18@campuz360.test', 'Demo post 16', 'Private bench time is booked.'),
    ('Demo Community 17: Language Exchange', 'demo19@campuz360.test', 'Demo post 17', 'Spanish table meets at noon.'),
    ('Demo Community 18: Board Games', 'demo20@campuz360.test', 'Demo post 18', 'Bring a favorite strategy game.'),
    ('Demo Community 19: Sustainability', 'demo21@campuz360.test', 'Demo post 19', 'Campus cleanup starts Saturday.'),
    ('Demo Community 20: Alumni Mentors', 'demo22@campuz360.test', 'Demo post 20', 'Mentor matching notes stay private.')
) as post(community_name, email, title, body)
join public.sphere_communities c on c.name = post.community_name
join auth.users u on u.email = post.email
join public.profiles p on p.id = u.id
where not exists (
  select 1
  from public.sphere_posts existing
  where existing.community_id = c.id
    and existing.title = post.title
);

insert into public.sphere_comments (post_id, author_id, body)
select post.id, p.id, comment.body
from (
  values
    ('Demo post 01', 'demo07@campuz360.test', 'Demo comment 01: I can bring the chassis.'),
    ('Demo post 02', 'demo08@campuz360.test', 'Demo comment 02: Adding a rebuttal note.'),
    ('Demo post 03', 'demo09@campuz360.test', 'Demo comment 03: I will join the walk.'),
    ('Demo post 04', 'demo10@campuz360.test', 'Demo comment 04: Count me in for blitz.'),
    ('Demo post 05', 'demo11@campuz360.test', 'Demo comment 05: Weather looks clear.'),
    ('Demo post 06', 'demo04@campuz360.test', 'Demo comment 06: I can bring a stand.'),
    ('Demo post 07', 'demo02@campuz360.test', 'Demo comment 07: Requesting lab access.'),
    ('Demo post 08', 'demo07@campuz360.test', 'Demo comment 08: Saving a seat.'),
    ('Demo post 09', 'demo05@campuz360.test', 'Demo comment 09: Housing can donate boxes.'),
    ('Demo post 10', 'demo03@campuz360.test', 'Demo comment 10: Happy to review layouts.'),
    ('Demo post 11', 'demo18@campuz360.test', 'Demo comment 11: I can bring dessert.'),
    ('Demo post 12', 'demo19@campuz360.test', 'Demo comment 12: Saving a spot by the lawn.'),
    ('Demo post 13', 'demo20@campuz360.test', 'Demo comment 13: I will help with lights.'),
    ('Demo post 14', 'demo21@campuz360.test', 'Demo comment 14: Count me in for the ride.'),
    ('Demo post 15', 'demo22@campuz360.test', 'Demo comment 15: Looking forward to the reading.'),
    ('Demo post 16', 'demo13@campuz360.test', 'Demo comment 16: Requesting makerspace access.'),
    ('Demo post 17', 'demo14@campuz360.test', 'Demo comment 17: I can host the French table.'),
    ('Demo post 18', 'demo15@campuz360.test', 'Demo comment 18: I will bring Catan.'),
    ('Demo post 19', 'demo16@campuz360.test', 'Demo comment 19: Housing can lend gloves.'),
    ('Demo post 20', 'demo17@campuz360.test', 'Demo comment 20: Requesting a mentor match.')
) as comment(post_title, email, body)
join public.sphere_posts post on post.title = comment.post_title
join auth.users u on u.email = comment.email
join public.profiles p on p.id = u.id
where not exists (
  select 1
  from public.sphere_comments existing
  where existing.post_id = post.id
    and existing.body = comment.body
);

insert into public.sphere_reports (post_id, reporter_id, reason)
select post.id, p.id, report.reason
from (
  values
    ('Demo post 01', 'demo08@campuz360.test', 'Demo report 01: off-topic flyer'),
    ('Demo post 02', 'demo09@campuz360.test', 'Demo report 02: repeated spam'),
    ('Demo post 03', 'demo10@campuz360.test', 'Demo report 03: copyright concern'),
    ('Demo post 04', 'demo11@campuz360.test', 'Demo report 04: harassment'),
    ('Demo post 05', 'demo07@campuz360.test', 'Demo report 05: misleading meetup'),
    ('Demo post 06', 'demo08@campuz360.test', 'Demo report 06: duplicate post'),
    ('Demo post 07', 'demo09@campuz360.test', 'Demo report 07: leaked private notes'),
    ('Demo post 08', 'demo10@campuz360.test', 'Demo report 08: spoiler dump'),
    ('Demo post 09', 'demo11@campuz360.test', 'Demo report 09: unrelated solicitation'),
    ('Demo post 10', 'demo04@campuz360.test', 'Demo report 10: stolen artwork'),
    ('Demo post 11', 'demo14@campuz360.test', 'Demo report 11: off-topic flyer'),
    ('Demo post 12', 'demo15@campuz360.test', 'Demo report 12: repeated spam'),
    ('Demo post 13', 'demo16@campuz360.test', 'Demo report 13: copyright concern'),
    ('Demo post 14', 'demo17@campuz360.test', 'Demo report 14: unsafe meetup'),
    ('Demo post 15', 'demo18@campuz360.test', 'Demo report 15: misleading event'),
    ('Demo post 16', 'demo19@campuz360.test', 'Demo report 16: leaked private notes'),
    ('Demo post 17', 'demo20@campuz360.test', 'Demo report 17: harassment'),
    ('Demo post 18', 'demo21@campuz360.test', 'Demo report 18: duplicate post'),
    ('Demo post 19', 'demo22@campuz360.test', 'Demo report 19: unrelated solicitation'),
    ('Demo post 20', 'demo13@campuz360.test', 'Demo report 20: private data leak')
) as report(post_title, email, reason)
join public.sphere_posts post on post.title = report.post_title
join auth.users u on u.email = report.email
join public.profiles p on p.id = u.id
where not exists (
  select 1
  from public.sphere_reports existing
  where existing.post_id = post.id
    and existing.reason = report.reason
);

-- ---------------------------------------------------------------------------
-- Residence
-- ---------------------------------------------------------------------------

insert into public.residence_buildings (name)
select building.name
from (
  values
    ('Demo Hall 01'),
    ('Demo Hall 02'),
    ('Demo Hall 03'),
    ('Demo Hall 04'),
    ('Demo Hall 05'),
    ('Demo Hall 06'),
    ('Demo Hall 07'),
    ('Demo Hall 08'),
    ('Demo Hall 09'),
    ('Demo Hall 10'),
    ('Demo Hall 11'),
    ('Demo Hall 12'),
    ('Demo Hall 13'),
    ('Demo Hall 14'),
    ('Demo Hall 15'),
    ('Demo Hall 16'),
    ('Demo Hall 17'),
    ('Demo Hall 18'),
    ('Demo Hall 19'),
    ('Demo Hall 20')
) as building(name)
on conflict (name) do nothing;

insert into public.residence_rooms (building_id, room_number, capacity, status)
select b.id, room.room_number, room.capacity, room.status
from (
  values
    ('Demo Hall 01', '101', 1, 'occupied'),
    ('Demo Hall 02', '102', 1, 'occupied'),
    ('Demo Hall 03', '103', 1, 'occupied'),
    ('Demo Hall 04', '104', 1, 'occupied'),
    ('Demo Hall 05', '105', 1, 'occupied'),
    ('Demo Hall 06', '106', 1, 'available'),
    ('Demo Hall 07', '107', 1, 'maintenance'),
    ('Demo Hall 08', '108', 2, 'available'),
    ('Demo Hall 09', '109', 1, 'occupied'),
    ('Demo Hall 10', '110', 1, 'occupied'),
    ('Demo Hall 01', '201', 1, 'available'),
    ('Demo Hall 02', '202', 1, 'available'),
    ('Demo Hall 11', '111', 1, 'occupied'),
    ('Demo Hall 12', '112', 1, 'occupied'),
    ('Demo Hall 13', '113', 1, 'occupied'),
    ('Demo Hall 14', '114', 1, 'occupied'),
    ('Demo Hall 15', '115', 1, 'occupied'),
    ('Demo Hall 16', '116', 1, 'occupied'),
    ('Demo Hall 17', '117', 1, 'available'),
    ('Demo Hall 18', '118', 2, 'available'),
    ('Demo Hall 19', '119', 1, 'maintenance'),
    ('Demo Hall 20', '120', 1, 'occupied'),
    ('Demo Hall 11', '211', 1, 'occupied'),
    ('Demo Hall 12', '212', 1, 'occupied')
) as room(building_name, room_number, capacity, status)
join public.residence_buildings b on b.name = room.building_name
on conflict (building_id, room_number) do nothing;

insert into public.residence_allocations (
  room_id, resident_id, start_date, checked_in_at
)
select r.id, p.id, current_date - 20, now() - interval '18 days'
from (
  values
    ('Demo Hall 01', '101', 'demo01@campuz360.test'),
    ('Demo Hall 02', '102', 'demo02@campuz360.test'),
    ('Demo Hall 03', '103', 'demo03@campuz360.test'),
    ('Demo Hall 04', '104', 'demo04@campuz360.test'),
    ('Demo Hall 05', '105', 'demo05@campuz360.test'),
    ('Demo Hall 06', '106', 'demo06@campuz360.test'),
    ('Demo Hall 08', '108', 'demo07@campuz360.test'),
    ('Demo Hall 09', '109', 'demo08@campuz360.test'),
    ('Demo Hall 10', '110', 'demo09@campuz360.test'),
    ('Demo Hall 01', '201', 'demo10@campuz360.test'),
    ('Demo Hall 02', '202', 'demo11@campuz360.test'),
    ('Demo Hall 11', '111', 'demo13@campuz360.test'),
    ('Demo Hall 12', '112', 'demo14@campuz360.test'),
    ('Demo Hall 13', '113', 'demo15@campuz360.test'),
    ('Demo Hall 14', '114', 'demo16@campuz360.test'),
    ('Demo Hall 15', '115', 'demo17@campuz360.test'),
    ('Demo Hall 16', '116', 'demo18@campuz360.test'),
    ('Demo Hall 18', '118', 'demo19@campuz360.test'),
    ('Demo Hall 20', '120', 'demo20@campuz360.test'),
    ('Demo Hall 11', '211', 'demo21@campuz360.test'),
    ('Demo Hall 12', '212', 'demo22@campuz360.test')
) as alloc(building_name, room_number, email)
join public.residence_buildings b on b.name = alloc.building_name
join public.residence_rooms r on r.building_id = b.id and r.room_number = alloc.room_number
join auth.users u on u.email = alloc.email
join public.profiles p on p.id = u.id
where not exists (
  select 1
  from public.residence_allocations existing
  where existing.room_id = r.id
    and existing.resident_id = p.id
    and existing.checked_out_at is null
);

insert into public.residence_maintenance (
  resident_id, room_id, title, description, location, status, closed_at
)
select p.id, r.id, ticket.title, ticket.description, ticket.location, ticket.status, ticket.closed_at
from (
  values
    ('demo01@campuz360.test', 'Demo Hall 01', '101', 'Demo ticket 01: leaking faucet', 'Drip under the sink.', 'Demo Hall 01 / 101', 'open', null),
    ('demo02@campuz360.test', 'Demo Hall 02', '102', 'Demo ticket 02: heater noise', 'Heater rattles at night.', 'Demo Hall 02 / 102', 'in_progress', null),
    ('demo03@campuz360.test', 'Demo Hall 03', '103', 'Demo ticket 03: window latch', 'Latch does not close.', 'Demo Hall 03 / 103', 'closed', now() - interval '2 days'),
    ('demo04@campuz360.test', 'Demo Hall 04', '104', 'Demo ticket 04: light flicker', 'Desk lamp circuit flickers.', 'Demo Hall 04 / 104', 'open', null),
    ('demo05@campuz360.test', 'Demo Hall 05', '105', 'Demo ticket 05: door closer', 'Door slams shut.', 'Demo Hall 05 / 105', 'in_progress', null),
    ('demo06@campuz360.test', 'Demo Hall 06', '106', 'Demo ticket 06: clogged drain', 'Shower drain is slow.', 'Demo Hall 06 / 106', 'closed', now() - interval '1 day'),
    ('demo07@campuz360.test', 'Demo Hall 08', '108', 'Demo ticket 07: broken shelf', 'Closet shelf collapsed.', 'Demo Hall 08 / 108', 'open', null),
    ('demo08@campuz360.test', 'Demo Hall 09', '109', 'Demo ticket 08: AC remote', 'Remote is unresponsive.', 'Demo Hall 09 / 109', 'in_progress', null),
    ('demo09@campuz360.test', 'Demo Hall 10', '110', 'Demo ticket 09: paint peel', 'Wall paint is peeling.', 'Demo Hall 10 / 110', 'closed', now() - interval '4 days'),
    ('demo10@campuz360.test', 'Demo Hall 01', '201', 'Demo ticket 10: wifi drop', 'Wifi drops in the evening.', 'Demo Hall 01 / 201', 'open', null),
    ('demo13@campuz360.test', 'Demo Hall 11', '111', 'Demo ticket 11: stuck drawer', 'Desk drawer will not open.', 'Demo Hall 11 / 111', 'open', null),
    ('demo14@campuz360.test', 'Demo Hall 12', '112', 'Demo ticket 12: noisy fridge', 'Mini fridge rattles overnight.', 'Demo Hall 12 / 112', 'in_progress', null),
    ('demo15@campuz360.test', 'Demo Hall 13', '113', 'Demo ticket 13: cracked tile', 'Bathroom tile is cracked.', 'Demo Hall 13 / 113', 'closed', now() - interval '3 days'),
    ('demo16@campuz360.test', 'Demo Hall 14', '114', 'Demo ticket 14: blind cord', 'Window blind cord is snapped.', 'Demo Hall 14 / 114', 'open', null),
    ('demo17@campuz360.test', 'Demo Hall 15', '115', 'Demo ticket 15: hot water', 'Tap stays lukewarm.', 'Demo Hall 15 / 115', 'in_progress', null),
    ('demo18@campuz360.test', 'Demo Hall 16', '116', 'Demo ticket 16: outlet spark', 'Desk outlet sparked once.', 'Demo Hall 16 / 116', 'closed', now() - interval '5 days'),
    ('demo19@campuz360.test', 'Demo Hall 18', '118', 'Demo ticket 17: bunk ladder', 'Ladder feels loose.', 'Demo Hall 18 / 118', 'open', null),
    ('demo20@campuz360.test', 'Demo Hall 20', '120', 'Demo ticket 18: mold smell', 'Closet smells musty.', 'Demo Hall 20 / 120', 'in_progress', null),
    ('demo21@campuz360.test', 'Demo Hall 11', '211', 'Demo ticket 19: curtain rail', 'Curtain rail came off the wall.', 'Demo Hall 11 / 211', 'closed', now() - interval '1 day'),
    ('demo22@campuz360.test', 'Demo Hall 12', '212', 'Demo ticket 20: smoke alarm', 'Alarm chirps every hour.', 'Demo Hall 12 / 212', 'open', null)
) as ticket(email, building_name, room_number, title, description, location, status, closed_at)
join auth.users u on u.email = ticket.email
join public.profiles p on p.id = u.id
join public.residence_buildings b on b.name = ticket.building_name
join public.residence_rooms r on r.building_id = b.id and r.room_number = ticket.room_number
where not exists (
  select 1 from public.residence_maintenance existing where existing.title = ticket.title
);

insert into public.residence_announcements (building_id, author_id, title, content)
select b.id, p.id, notice.title, notice.content
from (
  values
    ('Demo Hall 01', 'Demo housing alert 01', 'Quiet hours start at 22:00.'),
    ('Demo Hall 02', 'Demo housing alert 02', 'Laundry room closes at 21:00.'),
    ('Demo Hall 03', 'Demo housing alert 03', 'Fire drill on Thursday morning.'),
    ('Demo Hall 04', 'Demo housing alert 04', 'Bike racks will be cleaned Saturday.'),
    ('Demo Hall 05', 'Demo housing alert 05', 'Hot water maintenance on Sunday.'),
    ('Demo Hall 06', 'Demo housing alert 06', 'Package room lock code changed.'),
    ('Demo Hall 07', 'Demo housing alert 07', 'Floor 107 remains closed for repairs.'),
    ('Demo Hall 08', 'Demo housing alert 08', 'Common room booking is open.'),
    ('Demo Hall 09', 'Demo housing alert 09', 'Recycling pickup moved to Monday.'),
    ('Demo Hall 10', 'Demo housing alert 10', 'Guest policy reminder for exam week.'),
    ('Demo Hall 11', 'Demo housing alert 11', 'Kitchen closes at 23:00 this week.'),
    ('Demo Hall 12', 'Demo housing alert 12', 'Hall meeting is Tuesday evening.'),
    ('Demo Hall 13', 'Demo housing alert 13', 'Elevator inspection on Wednesday.'),
    ('Demo Hall 14', 'Demo housing alert 14', 'Study lounge booking is open.'),
    ('Demo Hall 15', 'Demo housing alert 15', 'Water pressure test on Friday.'),
    ('Demo Hall 16', 'Demo housing alert 16', 'Mailroom hours changed this week.'),
    ('Demo Hall 17', 'Demo housing alert 17', 'Room 117 is ready for allocation.'),
    ('Demo Hall 18', 'Demo housing alert 18', 'Shared room cleaning roster is posted.'),
    ('Demo Hall 19', 'Demo housing alert 19', 'Room 119 remains closed for repairs.'),
    ('Demo Hall 20', 'Demo housing alert 20', 'Quiet hours reminder for midterms.')
) as notice(building_name, title, content)
join public.residence_buildings b on b.name = notice.building_name
join auth.users u on u.email = 'demo05@campuz360.test'
join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.residence_announcements existing where existing.title = notice.title
);

insert into public.residence_change_requests (resident_id, reason, status)
select p.id, req.reason, req.status
from (
  values
    ('demo01@campuz360.test', 'Demo room change 01: closer to labs', 'pending'),
    ('demo02@campuz360.test', 'Demo room change 02: quieter floor', 'pending'),
    ('demo03@campuz360.test', 'Demo room change 03: accessibility', 'approved'),
    ('demo04@campuz360.test', 'Demo room change 04: roommate request', 'rejected'),
    ('demo05@campuz360.test', 'Demo room change 05: medical need', 'approved'),
    ('demo06@campuz360.test', 'Demo room change 06: study group', 'pending'),
    ('demo07@campuz360.test', 'Demo room change 07: heating issue', 'pending'),
    ('demo08@campuz360.test', 'Demo room change 08: larger desk', 'rejected'),
    ('demo09@campuz360.test', 'Demo room change 09: ground floor', 'approved'),
    ('demo10@campuz360.test', 'Demo room change 10: club proximity', 'pending'),
    ('demo13@campuz360.test', 'Demo room change 11: nearer to career center', 'pending'),
    ('demo14@campuz360.test', 'Demo room change 12: quieter study room', 'approved'),
    ('demo15@campuz360.test', 'Demo room change 13: rehearsal storage', 'rejected'),
    ('demo16@campuz360.test', 'Demo room change 14: bike storage', 'pending'),
    ('demo17@campuz360.test', 'Demo room change 15: guest access', 'pending'),
    ('demo18@campuz360.test', 'Demo room change 16: north light', 'approved'),
    ('demo19@campuz360.test', 'Demo room change 17: single room', 'rejected'),
    ('demo20@campuz360.test', 'Demo room change 18: clinic proximity', 'pending'),
    ('demo21@campuz360.test', 'Demo room change 19: volunteer office', 'approved'),
    ('demo22@campuz360.test', 'Demo room change 20: alumni visits', 'pending')
) as req(email, reason, status)
join auth.users u on u.email = req.email
join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.residence_change_requests existing where existing.reason = req.reason
);

-- ---------------------------------------------------------------------------
-- Pulse
-- ---------------------------------------------------------------------------

insert into public.pulse_events (
  organizer_id, title, description, location, starts_at, ends_at, capacity
)
select p.id, ev.title, ev.description, ev.location, ev.starts_at::timestamptz, ev.ends_at::timestamptz, ev.capacity
from (
  values
    ('demo06@campuz360.test', 'Demo event 01: AI Symposium', 'Campus AI talks and demos.', 'Auditorium A', '2026-12-30 10:00:00+05:30', '2026-12-30 16:00:00+05:30', 40),
    ('demo06@campuz360.test', 'Demo event 02: Robotics Expo', 'Student robot showcase.', 'Engineering Lab', '2027-01-06 13:00:00+05:30', '2027-01-06 17:00:00+05:30', 30),
    ('demo06@campuz360.test', 'Demo event 03: Jazz Night', 'Evening concert in the courtyard.', 'Courtyard', '2027-01-09 19:00:00+05:30', '2027-01-09 21:00:00+05:30', 80),
    ('demo06@campuz360.test', 'Demo event 04: Career Fair', 'Employer booths and CV reviews.', 'Sports Hall', '2027-01-13 09:00:00+05:30', '2027-01-13 15:00:00+05:30', 120),
    ('demo06@campuz360.test', 'Demo event 05: Design Critique', 'Portfolio reviews with faculty.', 'Design Studio', '2027-01-16 14:00:00+05:30', '2027-01-16 17:00:00+05:30', 20),
    ('demo06@campuz360.test', 'Demo event 06: Hiking Meetup', 'Day hike briefing and departure.', 'North Gate', '2027-01-18 08:00:00+05:30', '2027-01-18 16:00:00+05:30', 25),
    ('demo06@campuz360.test', 'Demo event 07: Chess Open', 'Campus chess tournament.', 'Library Hall', '2027-01-21 18:00:00+05:30', '2027-01-21 21:00:00+05:30', 16),
    ('demo06@campuz360.test', 'Demo event 08: Volunteer Day', 'Community service briefing.', 'Student Center', '2027-01-24 10:00:00+05:30', '2027-01-24 14:00:00+05:30', 50),
    ('demo06@campuz360.test', 'Demo event 09: Film Screening', 'Short film night.', 'Cinema Room', '2027-01-27 19:30:00+05:30', '2027-01-27 22:00:00+05:30', 8),
    ('demo06@campuz360.test', 'Demo event 10: Research Mixer', 'Lab introductions for new students.', 'Science Atrium', '2027-02-02 16:00:00+05:30', '2027-02-02 18:00:00+05:30', 35),
    ('demo15@campuz360.test', 'Demo event 11: Cooking Night', 'Shared campus recipes and tasting.', 'Hall Kitchen', '2027-02-05 18:00:00+05:30', '2027-02-05 20:00:00+05:30', 24),
    ('demo15@campuz360.test', 'Demo event 12: Star Party', 'Telescope viewing on the lawn.', 'North Lawn', '2027-02-08 20:00:00+05:30', '2027-02-08 22:00:00+05:30', 40),
    ('demo15@campuz360.test', 'Demo event 13: Theater Night', 'Student one-act performances.', 'Black Box', '2027-02-11 19:00:00+05:30', '2027-02-11 21:30:00+05:30', 60),
    ('demo15@campuz360.test', 'Demo event 14: Campus Ride', 'Group cycle around the ring road.', 'North Gate', '2027-02-14 07:00:00+05:30', '2027-02-14 09:00:00+05:30', 20),
    ('demo15@campuz360.test', 'Demo event 15: Poetry Open Mic', 'Student readings and discussion.', 'Library Hall', '2027-02-17 18:30:00+05:30', '2027-02-17 20:30:00+05:30', 30),
    ('demo15@campuz360.test', 'Demo event 16: Maker Demo', 'Hardware prototypes and walkthroughs.', 'Makerspace', '2027-02-20 14:00:00+05:30', '2027-02-20 17:00:00+05:30', 18),
    ('demo15@campuz360.test', 'Demo event 17: Language Cafe', 'Conversation tables for new speakers.', 'Student Center', '2027-02-23 12:00:00+05:30', '2027-02-23 14:00:00+05:30', 28),
    ('demo15@campuz360.test', 'Demo event 18: Board Game Night', 'Strategy games and snacks.', 'Common Room', '2027-02-26 18:00:00+05:30', '2027-02-26 21:00:00+05:30', 16),
    ('demo15@campuz360.test', 'Demo event 19: Cleanup Drive', 'Campus sustainability clean-up.', 'South Quad', '2027-03-01 09:00:00+05:30', '2027-03-01 12:00:00+05:30', 45),
    ('demo15@campuz360.test', 'Demo event 20: Alumni Mentors', 'Mentor matching for final-year students.', 'Career Center', '2027-03-04 16:00:00+05:30', '2027-03-04 18:00:00+05:30', 22)
) as ev(email, title, description, location, starts_at, ends_at, capacity)
join auth.users u on u.email = ev.email
join public.profiles p on p.id = u.id
where not exists (
  select 1 from public.pulse_events existing where existing.title = ev.title
);

insert into public.pulse_registrations (event_id, user_id, status)
select e.id, p.id, reg.status
from (
  values
    ('Demo event 01: AI Symposium', 'demo07@campuz360.test', 'registered'),
    ('Demo event 01: AI Symposium', 'demo08@campuz360.test', 'registered'),
    ('Demo event 02: Robotics Expo', 'demo04@campuz360.test', 'attended'),
    ('Demo event 03: Jazz Night', 'demo11@campuz360.test', 'registered'),
    ('Demo event 04: Career Fair', 'demo09@campuz360.test', 'registered'),
    ('Demo event 05: Design Critique', 'demo10@campuz360.test', 'waitlisted'),
    ('Demo event 06: Hiking Meetup', 'demo08@campuz360.test', 'cancelled'),
    ('Demo event 07: Chess Open', 'demo09@campuz360.test', 'registered'),
    ('Demo event 08: Volunteer Day', 'demo01@campuz360.test', 'registered'),
    ('Demo event 09: Film Screening', 'demo07@campuz360.test', 'waitlisted'),
    ('Demo event 09: Film Screening', 'demo10@campuz360.test', 'registered'),
    ('Demo event 10: Research Mixer', 'demo02@campuz360.test', 'attended'),
    ('Demo event 11: Cooking Night', 'demo13@campuz360.test', 'registered'),
    ('Demo event 12: Star Party', 'demo14@campuz360.test', 'registered'),
    ('Demo event 13: Theater Night', 'demo15@campuz360.test', 'attended'),
    ('Demo event 14: Campus Ride', 'demo16@campuz360.test', 'registered'),
    ('Demo event 15: Poetry Open Mic', 'demo17@campuz360.test', 'waitlisted'),
    ('Demo event 16: Maker Demo', 'demo18@campuz360.test', 'registered'),
    ('Demo event 17: Language Cafe', 'demo19@campuz360.test', 'cancelled'),
    ('Demo event 18: Board Game Night', 'demo20@campuz360.test', 'registered'),
    ('Demo event 19: Cleanup Drive', 'demo21@campuz360.test', 'registered'),
    ('Demo event 20: Alumni Mentors', 'demo22@campuz360.test', 'attended')
) as reg(event_title, email, status)
join public.pulse_events e on e.title = reg.event_title
join auth.users u on u.email = reg.email
join public.profiles p on p.id = u.id
on conflict (event_id, user_id) do nothing;
