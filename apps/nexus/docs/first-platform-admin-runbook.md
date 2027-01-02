# First platform administrator (operator runbook)

> [!CAUTION] Privileged operation
> For the designated platform operator only. This grants full Campuz Admin capabilities in the selected Supabase environment. Verify the project and account before running it. Use Supabase Studio's SQL Editor while signed in as a trusted project administrator. Never put a `service_role` key in the browser, app configuration, source control, or this runbook.

AUT-05 separates privileged Campuz Admin capabilities from `public.user_roles`. All privileged Nexus administration (`/nexus/directory` admin controls, `/nexus/admin/roles`, `/nexus/admin/orgs`, `/nexus/admin/administrators`, `/nexus/admin/audit`, and `/nexus/api/admin/*`) requires explicit active grants in `public.admin_permission_grants`:

- `manage_admins`
- `manage_users`
- `assign_roles`
- `manage_organisation`
- `view_security_audit`

> [!WARNING] Legacy `platform_admin` role is NOT sufficient
> Granting `platform_admin` in `public.user_roles` (the pre-AUT-05 procedure) **does not** grant access to AUT-05 Nexus admin pages, Server Actions, API routes, or RLS-protected admin tables. Use the one-time AUT-05 bootstrap procedure below as the authoritative setup path.

## 1. Migration ordering

Apply migrations strictly in timestamp order before bootstrapping:

1. Baseline identity & module migrations (`20261114*` through `20261228*`)
2. `20270102124500_nexus_admin_grants.sql` — creates `admin_permission_grants`, `admin_bootstrap_state`, RLS, and RPCs
3. `20270102133000_nexus_admin_rls_enforcement.sql` — replaces legacy `nexus.admin`/`nexus.audit` RLS policies, protects the final active global `manage_admins` holder from suspension, and guards `platform_admin` role assignments
4. `20270102134000_nexus_admin_security_hardening.sql` — blocks direct forgery of `admin.*` audit actions and prevents `p_meta` from overwriting `resource` in `log_admin_security_read`
5. `20270102182000_nexus_revoke_bootstrap_exec.sql` — revokes `EXECUTE` on `bootstrap_initial_admin` from `public`, `anon`, and `authenticated`, restricting it to trusted `service_role` or SQL Editor contexts
6. `20270102182500_nexus_backfill_platform_admin_grants.sql` — idempotently backfills all five global capabilities (with `admin.grant` audit rows) for existing active global `platform_admin` users and locks `admin_bootstrap_state` once initialized (greenfield projects with zero global `platform_admin` users remain ready for bootstrap)

Do **not** leave `20270102133000` applied without also applying `20270102182500` (existing deployments) or completing Step 2 below (greenfield deployments), or administrators will have no active `admin_permission_grants` rows.

## 2. Authoritative one-time bootstrap procedure

1. **Create or identify the target account**: Have the intended administrator sign up through Nexus and confirm email if required. Verify the exact email and **User UID** in Supabase **Authentication → Users**. Verify the account is active:

```sql
select id, email, is_active
from public.profiles
where id = '<USER_UUID>'::uuid;
```

2. **Generate and configure a server-only bootstrap secret**: Generate at least 32 random bytes (e.g. `openssl rand -hex 32`) and set `ADMIN_BOOTSTRAP_SECRET` as a **server-only** environment variable on the Nexus deployment. Never prefix it with `NEXT_PUBLIC_`, commit it, or share it with client code.

3. **Store only the SHA-256 hex digest in the database**: In Supabase Studio's trusted SQL Editor, run:

```sql
update public.admin_bootstrap_state
set secret_hash = encode(extensions.digest(convert_to('<BOOTSTRAP_SECRET>', 'utf8'), 'sha256'), 'hex'),
    updated_at = now()
where id = 1 and completed_at is null;
```

4. **Execute bootstrap once** using either trusted path:
   - **Trusted Supabase SQL Editor (preferred — requires no app key):**

```sql
select public.bootstrap_initial_admin(
  '<USER_UUID>'::uuid,
  '<BOOTSTRAP_SECRET>',
  'Initial platform administrator bootstrap'
);
```

   - **Trusted server API (`POST /nexus/api/admin/bootstrap`):** requires both `ADMIN_BOOTSTRAP_SECRET` and the server-only `SUPABASE_SERVICE_ROLE_KEY` set on the Nexus server runtime (never `NEXT_PUBLIC_`, never in browser bundles). Sign in with an active account and send header `x-bootstrap-secret: <BOOTSTRAP_SECRET>` with JSON body:

```json
{
  "targetUserId": "<USER_UUID>",
  "reason": "Initial platform administrator bootstrap"
}
```

On success (`200`), all five capabilities are inserted into `public.admin_permission_grants`, `completed_at` is set, `secret_hash` is cleared to `null`, and `admin.bootstrap` is recorded in `public.audit_events`. Any replay returns `409 Conflict` or `403 Forbidden`.

5. **Verify access and disable bootstrap env**:
   - Confirm the target account can open `/nexus/admin/administrators`, `/nexus/admin/roles`, `/nexus/admin/orgs`, `/nexus/admin/audit`, and `/nexus/directory` admin controls.
   - Immediately remove `ADMIN_BOOTSTRAP_SECRET` (and `SUPABASE_SERVICE_ROLE_KEY`, if temporarily set for bootstrap) from the Nexus deployment environment (`POST /nexus/api/admin/bootstrap` returns `404` when `ADMIN_BOOTSTRAP_SECRET` is unset).

> [!IMPORTANT] Bootstrap privilege boundary
> `EXECUTE` on `public.bootstrap_initial_admin` is **revoked from `public`, `anon`, and `authenticated`**, and granted only to `service_role` (plus direct SQL Editor sessions where `auth.uid()` and `auth.role()` are `NULL`). Signed-in browser or PostgREST clients cannot call it directly.

## 3. Emergency last-admin recovery (break-glass)

Both `revoke_admin_capability` and `protect_profile_is_active()` atomically prevent revoking or suspending the final active global `manage_admins` holder under `pg_advisory_xact_lock`. If the final administrator still loses access (for example, account deletion, external lockout, or departure), a trusted Supabase project operator restores access in the SQL Editor:

```sql
insert into public.admin_permission_grants (
  grantor_id, grantee_id, capability, campus_scope, reason, metadata
) values (
  null, '<RECOVERY_USER_UUID>'::uuid, 'manage_admins', null,
  'Break-glass recovery: <INCIDENT_TICKET>',
  jsonb_build_object('source', 'break_glass_sql_editor')
);

insert into public.audit_events (actor_id, target_id, action, meta)
values (
  null, '<RECOVERY_USER_UUID>'::uuid, 'admin.grant',
  jsonb_build_object(
    'capability', 'manage_admins',
    'source', 'break_glass_sql_editor',
    'reason', 'Break-glass recovery: <INCIDENT_TICKET>'
  )
);
```

Verify the recovered account is active (`profiles.is_active = true`) and then grant any remaining capabilities (`manage_users`, `assign_roles`, `manage_organisation`, `view_security_audit`) through `/nexus/admin/administrators` or follow-up peer-reviewed grants.

## 4. Safe backout & recovery considerations

- **Do not** disable RLS, drop `protect_profile_is_active()`, drop `trg_protect_platform_admin_role_assignment`, or restore blanket `nexus.admin` write access as a quick rollback — that re-introduces privilege escalation and last-admin lockout risks.
- If a bad deployment occurs after migrating:
  - Prefer **forward fixes** (a new migration) and keep `public.admin_permission_grants` + RLS enabled.
  - If all active admins are mistakenly revoked or suspended, use the break-glass SQL procedure in Section 3 with a ticket reference and verify `audit_events` captures the recovery.
  - If bootstrap failed mid-setup before `completed_at` was set, verify `select completed_at, secret_hash is not null as has_secret from public.admin_bootstrap_state where id = 1;` and rotate the secret before retrying. Never reuse a leaked bootstrap secret.

## 5. Legacy `platform_admin` role in `public.user_roles` (reference only)

Pre-AUT-05 apps or older migrations may still inspect `public.roles.key = 'platform_admin'` in `public.user_roles`. Do **not** assume assigning it grants Nexus AUT-05 capabilities. In Nexus, only a global `manage_admins` holder (or trusted SQL Editor operator) can assign or remove `platform_admin` role rows.

## 6. MFA policy & compensating controls

- If an administrator has a verified MFA factor enrolled in Supabase Auth, `requireAdminCapability` enforces `aal2` on every privileged page, Server Action, and API route.
- Where MFA enrollment UI is not yet enabled, compensating controls apply: fresh server-side `getUser()` and Postgres capability resolution on every request, no reliance on `user_metadata`, explicit confirmation plus required reason on every grant/revoke, self-grant block, atomic last-admin protection (revoke and suspend), capability-bound `audit_events` RLS blocking `admin.*` forgery, and single-use bootstrap locking.

## 7. Known separate cross-MFE issue (not changed by AUT-05)

Baseline migration `20261114165636_0001_nexus_identity.sql` defines `profiles_select_authenticated` and `user_roles_select_authenticated` with `USING (true)`. Any authenticated user can query `profiles.email` and `user_roles` directly via PostgREST even though `/nexus/directory` hides them in the UI. Before tightening those policies:

1. Audit all seven MFEs (`shell`, `nexus`, `flow`, `connect`, `sphere`, `residence`, `pulse`) for direct `profiles` and `user_roles` reads (for example author names, assignee pickers, inbox previews, and search).
2. Agree with mentors on column-level separation or a public directory projection (`id`, `display_name`, `is_active`) vs admin-only `email` and role visibility.
3. Ship the change in a dedicated cross-MFE migration with integration tests across all apps.
