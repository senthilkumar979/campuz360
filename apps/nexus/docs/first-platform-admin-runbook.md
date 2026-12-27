# First platform administrator (operator runbook)

> [!CAUTION] Privileged operation
> For the designated platform operator only. This grants full platform administration in the selected Supabase environment. Verify the project and account before running it. Use Supabase Studio's SQL Editor while signed in as a trusted project administrator. Never put a `service_role` key in the browser, app configuration, source control, or this runbook; the browser does not need one.

Use this one-time MVP procedure after the Nexus identity migrations and role seeds have been applied. It promotes an existing account; it does not create a user or a bootstrap RPC.

## 1. Create or identify the account

Have the intended person sign up through the normal Nexus flow. If the project requires email confirmation, confirm the account first.

In the Supabase dashboard for the correct environment, open **Authentication → Users**. Find the account by its expected email address and copy its **User UID**. Verify the email and environment with the person before continuing. Do not guess, reuse a UUID from another environment, or commit a real UUID to the repository.

## 2. Verify the target and role

In that same project's SQL Editor, replace `<USER_UUID>` below with the copied UUID. Run this check and confirm it returns exactly the intended account:

```sql
select id, email
from auth.users
where id = '<USER_UUID>'::uuid;
```

Confirm the seeded role exists:

```sql
select id, key
from public.roles
where key = 'platform_admin';
```

Each query must return exactly one row. If either returns no row, or the account is not the intended person, stop and resolve that before granting access.

For a fresh signup, check its current assignments; the expected result before promotion is only `user`:

```sql
select r.key
from public.user_roles ur
join public.roles r on r.id = ur.role_id
where ur.user_id = '<USER_UUID>'::uuid;
```

If a fresh account already has another role, verify why before proceeding.

## 3. Grant `platform_admin`

Replace `<USER_UUID>` with the same verified UUID and run this statement in the trusted SQL Editor:

```sql
with target as (
  select '<USER_UUID>'::uuid as user_id
),
admin_role as (
  select id
  from public.roles
  where key = 'platform_admin'
)
insert into public.user_roles (user_id, role_id)
select target.user_id, admin_role.id
from target
cross join admin_role
where not exists (
  select 1
  from public.user_roles existing
  where existing.user_id = target.user_id
    and existing.role_id = admin_role.id
    and existing.org_unit_id is null
    and existing.module_scope is null
)
on conflict do nothing;
```

The assignment is global (no organization or module scope). The `NOT EXISTS` check makes rerunning the procedure safe: the scope columns are nullable, so the table's unique constraint alone does not reliably prevent duplicate global assignments.

## 4. Verify the assignment and permissions

Replace `<USER_UUID>` with the verified UUID. Confirm the query returns exactly one row with `platform_admin`:

```sql
select ur.user_id, u.email, r.key
from public.user_roles ur
join auth.users u on u.id = ur.user_id
join public.roles r on r.id = ur.role_id
where ur.user_id = '<USER_UUID>'::uuid
  and r.key = 'platform_admin'
  and ur.org_unit_id is null
  and ur.module_scope is null;
```

Confirm the seeded role includes the Nexus administrator and audit permissions:

```sql
select p.key
from public.roles r
join public.role_permissions rp on rp.role_id = r.id
join public.permissions p on p.id = rp.permission_id
where r.key = 'platform_admin'
  and p.key in ('nexus.admin', 'nexus.audit')
order by p.key;
```

This must return both `nexus.admin` and `nexus.audit`. If the assignment or permissions do not match, stop and have a project operator investigate; do not try to work around the result in the browser.

## 5. Confirm Nexus access

Ask the promoted person to sign out and back in, open Nexus **Directory**, and confirm they can grant an appropriate role to a test account. Also confirm they can open the audit view. If either check fails, recheck the project, user UUID, assignment, and seeded permissions before making another change.

## Security notes

- Run these statements only in the trusted Supabase administrative context described above. Do not run them from a browser console, client-side code, or an application request.
- Do not add a service-role key to `.env.local`, `NEXT_PUBLIC_*`, the repository, or client bundles. This procedure requires no browser credential.
- Keep `<USER_UUID>` as a placeholder in documentation. Verify the environment-specific UUID immediately before executing the grant.
