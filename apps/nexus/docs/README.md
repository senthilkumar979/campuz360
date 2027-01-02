# Nexus — identity & access

> [!STATS]
> - **Port** `3001`
> - **basePath** `/nexus`
> - **Owns** auth UX, profiles, roles, orgs, directory, audit

## Project context

Campuz360 is seven Next.js vertical MFEs composed by **Shell rewrites** (not Module Federation), sharing one **Supabase** Auth + Postgres + RLS project. Nexus is the **identity spine**: every other module trusts Nexus roles/permissions rather than inventing its own user tables.

> [!IMPORTANT] Who signs users in
> Password signup, sign-in, and reset live here. Shell and other MFEs only consume the session.

## What Nexus owns

| Concern | Location |
| --- | --- |
| Login / signup / reset | [`app/login/page.tsx`](../app/login/page.tsx), [`app/actions.ts`](../app/actions.ts) |
| Identity dashboard | [`app/page.tsx`](../app/page.tsx) |
| Profile | [`app/profile/page.tsx`](../app/profile/page.tsx) |
| Directory + grant/suspend | [`app/directory/page.tsx`](../app/directory/page.tsx) |
| Roles / orgs / admins / audit | [`app/admin/*`](../app/admin) |
| Schema + RLS | [`supabase/migrations/*nexus_identity*`](../../../supabase/migrations) |

## Public routes (via Shell)

| Path | Purpose |
| --- | --- |
| `/nexus` | Dashboard — campus sidebar, module hero, counts, module access cards |
| `/nexus/login` | Sign in, create account, forgot password |
| `/nexus/profile` | Display name + phone; **Edit profile** and **Change photo** open those forms |
| `/nexus/directory` | Table of campus users with search, status filter, and column sort; admins open **Grant role**, and can suspend |
| `/nexus/admin/roles` | Role → permission matrix (read) |
| `/nexus/admin/orgs` | Org units; **Create unit** and **Assign member** open those forms |
| `/nexus/admin/administrators` | Manage granular Campuz Admin capability grants (`manage_admins`) separately from academic roles |
| `/nexus/admin/audit` | Sensitive action log |

> [!NOTE] basePath
> Inside the Nexus app, `redirect('/login')` becomes `/nexus/login`. Cross-MFE redirects must use absolute Shell URLs (`shellUrl` from `@campuz360/auth`).

## Data model (prefix: identity tables)

| Table | Role |
| --- | --- |
| `profiles` | 1:1 with `auth.users`; `is_active` for suspension |
| `roles` / `permissions` / `role_permissions` | RBAC catalog |
| `user_roles` | Grants (optional `module_scope`, `org_unit_id`) |
| `admin_permission_grants` | Separate privileged admin capabilities (`manage_admins`, `manage_users`, `assign_roles`, `manage_organisation`, `view_security_audit`) with validity window, scope, reason, and revocation metadata |
| `admin_bootstrap_state` | Single-row lock storing the one-time bootstrap SHA-256 secret hash and completion state (no client access) |
| `org_units` / `org_memberships` | Campus structure |
| `audit_events` | Grants, suspensions, etc. |
| Storage bucket `avatars` | Ready for avatar uploads (UI may still be thin) |

On signup, trigger `handle_new_user` creates a profile and assigns the default **`user`** role (module access + leave submit).

## Permissions Nexus cares about

| Key | Meaning |
| --- | --- |
| `nexus.access` | Enter Nexus |
| `nexus.admin` | Roles, orgs, directory admin actions |
| `nexus.audit` | View audit log |

Default roles: `user`, `module_admin`, `platform_admin` (see migration seed + `@campuz360/contracts` `ROLE_KEYS`).

> [!WARNING] First admin
> The first signup receives only the default `user` role; there is no automatic `platform_admin`. Platform operators must follow the privileged, environment-specific procedure in `apps/nexus/docs/first-platform-admin-runbook.md`. Run it only in a trusted Supabase administrative context. The application and browser never need a `service_role` key.

## Auth rules

> [!STEPS] Server authorization
> 1. `getUser()` from `@campuz360/auth/server` (validates JWT via Supabase)
> 2. Check `userHasPermission` / `has_permission` RPC — **never** authorize from `user_metadata`
> 3. Rely on RLS for table access
> 4. Audit sensitive writes into `audit_events`

## Local development

```bash
pnpm --filter @campuz360/nexus dev   # http://localhost:3001/nexus
# or via Shell rewrite:
# http://localhost:3000/nexus
```

Requires `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see root `.env.example`).

## Toast feedback

Profile save, role grant, suspend, and unsuspend show gooey-toast results. Avatar and org redirects still use safe query codes, rendered as toasts. Login field errors stay inline. Password-reset sent and password-updated also toast.

## Must not

> [!CAUTION] Boundaries
> - No leave / announcement / community / housing / event tables
> - No Module Federation
> - Never ship `service_role` to the client

## Import alias (`@/`)

`apps/nexus/tsconfig.json` maps `@/*` to `./*` (the `apps/nexus/` app root).

- Use `@/` for app-local imports that would traverse two or more parent directories (`../../` or deeper):
  - `import { loadCampusInboxPreview } from '@/lib/inbox-preview';`
  - `import { nexusNav } from '@/lib/nav';`
- Keep short, nearby relative imports (`./` and single `../`) where clearer.
- Never use `@/` to reach another app or bypass `@campuz360/*` workspace packages.
- Preserve existing `'use client'` and `'use server'` module boundaries when migrating imports.
- `apps/nexus/vitest.config.ts` mirrors this alias so Vitest resolves `@/` identically to TypeScript.

## Related reading

- [Architecture](/handbook/architecture)
- [Data & security](/handbook/security)
- [MFE boundaries](/handbook/boundaries)
- Host: [Shell](/handbook/module-shell)
