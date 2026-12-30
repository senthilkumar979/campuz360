# Mobile API & RLS authorization matrix (SHL-12)

Reviewed against `@campuz360/auth`, `@campuz360/contracts`, `supabase/config.toml`, and all 16 migrations in `supabase/migrations/`.

## 1. Authoritative identity & permission checks

- **Identity (web server):** `@campuz360/auth/server` exports `createClient`, `getUser`, `getUserPermissions`, `userHasPermission`, and `hasSupabaseEnv`. `getUser()` calls `supabase.auth.getUser()` to validate the JWT with Supabase Auth. Never trust unverified `getSession()` or `user_metadata`.
- **Suspension checks:** `@campuz360/auth/server` does not export `isUserActive`, `getActiveUser`, or `requireActiveUser` on current `main`. Apps query `profiles.is_active` directly for UX gating (e.g., `isUserProfileActive()` in `apps/shell/lib/search.ts`). Keep RLS / `has_permission(auth.uid(), ...)` as the security boundary.
- **Permissions:** Canonical catalog is `PERMISSIONS` (19 keys) and `ROLE_KEYS` (`user`, `module_admin`, `platform_admin`) in `packages/contracts/src/permissions.ts`. Module nav keys live in `MODULES` (`packages/contracts/src/modules.ts`).
- **Database enforcement:** `public.get_user_permissions(p_user_id)` and `public.has_permission(p_user_id, p_permission)` are `SECURITY DEFINER` functions that join `public.profiles` and require `pr.is_active = true`. Existing RLS policies generally call `has_permission(auth.uid(), ...)`, where Postgres supplies `auth.uid()` (not a caller-provided ID). That is distinct from **direct client RPC calls**, which accept an arbitrary `p_user_id` (see §3). RLS policies remain the security boundary; client permission arrays only control UI visibility (matching Shell).
- **`user_metadata` check:** `handle_new_user()` (`20261114165636_0001_nexus_identity.sql`) reads `raw_user_meta_data->>'display_name'` solely to populate initial `profiles.display_name`. No RLS policy or authorization helper reads `user_metadata`.

## 2. Direct (RLS) vs server-side logic matrix

> [!NOTE] Unverified live DB grants
> `supabase/config.toml` leaves `auto_expose_new_tables` unset (defaulting to no auto-expose on new cloud projects). `0001_nexus_identity.sql` explicitly grants `SELECT` on tables created in that migration. Later migrations add explicit grants for selected Nexus (`20261225163000`, `20261225164805`, `20261226215500`), Sphere (`20261227235500`, `20261228062100`), Connect (`20261228162200`), and Flow (`20261228183600`) tables. Other tables (e.g., Residence, Pulse, and ungranted Sphere/Connect tables) lack explicit DML grant migrations. Verify effective `authenticated` grants on the target hosted database before native launch.

| Domain / resource | Current RLS / grant basis | Mobile access mode | Notes / gating |
| --- | --- | --- | --- |
| `profiles` (read) | `profiles_select_authenticated`: `using (true)` | **Server-filtered / harden first** | Exposes all rows incl. `email`, `phone`, and `is_active` (see §3) |
| `profiles` (self update) | `profiles_update_own` (`0001_nexus_identity.sql`): `id = auth.uid()` or `nexus.admin`; column grant | Direct under RLS (**harden active check**) | Does **not** require `is_active = true`; `is_active` guarded by `trg_protect_profile_is_active` |
| `profiles.is_active` (suspend/unsuspend) | `trg_protect_profile_is_active` (`20261226201000`): `nexus.admin`; no self-unsuspend | **Server-side logic required** | Atomic suspend + `audit_events` + Auth session revoke |
| `roles`, `permissions`, `role_permissions`, `org_units`, `org_memberships`, `user_roles` (read) | `*_select_authenticated`: `using (true)` | Direct read (review PII scope) | Writes require `nexus.admin`; org writes granted in `20261225163000` |
| `org_units`, `org_memberships`, `user_roles` (write) | `*_admin_write`: `has_permission('nexus.admin')`; no `DELETE` grant on `user_roles` | **Server-side recommended** | Revocation uses `nexus_revoke_role` RPC; grants should emit `audit_events` atomically |
| `audit_events` | Select: `nexus.audit` or `nexus.admin`; Insert: `audit_insert_admin` (`20261226215500`) | Read direct; **writes server-side** | Audit should never depend on cooperative client inserts |
| `storage.objects` (`avatars` bucket) | Private bucket; folder-prefix `auth.uid()` or `nexus.admin` | Direct under Storage RLS | Use signed URLs; no public bucket exposure |
| `flow_requests` | Grants (`20261228183600`): `SELECT, INSERT, UPDATE`; Select: own / `flow.leave.approve` / `flow.admin`; Insert: `flow.leave.submit`; Update: `flow_requests_update_approvers` (`20261228183600`, `USING` + `WITH CHECK` require `flow.leave.approve` or `flow.admin`) | Direct read/submit; **decide server-side** | Decisions need atomic request update + event + notification |
| `flow_approval_events` | Grants (`20261228183600`): `SELECT, INSERT`; Select via parent `flow_requests`; Insert: `flow_events_insert` (`20261228183600`: `actor_id = auth.uid()`, parent state/stage + permission match for `submit`/`approve`/`reject`) | Direct read; **writes server-side** | Ties cleanly to server-side submit/decide transactions |
| `connect_announcements` | Grants (`20261228162200`): `SELECT, INSERT`; Select: all authenticated; Insert: `connect.announce` or `connect.admin` | Direct read; write direct or server | Email fan-out stays strictly server-side |
| `connect_notifications` | Select/update/delete: own; Insert: `notifications_insert_authenticated` (`with check (true)`) | Direct read/mark-read/delete; **insert server-side only** | Harden insert policy first (see §3) |
| `connect_preferences` | Grants (`20261228162200`): `SELECT, INSERT, UPDATE`; `user_id = auth.uid()` | Direct under RLS | Add `is_active` check before native launch |
| `sphere_communities` | Grants (`20261228062100`): `SELECT`, column `INSERT`; Select: all authenticated; Insert: `sphere.access`; Update: `communities_update_mods` | Direct read/insert; **harden update first** | Moderator check has verified bug (see §3) |
| `sphere_memberships` | Grants (`20261228062100`): `SELECT`, column `INSERT`; Select: all authenticated; Insert: self or `sphere.moderate`; Update: `memberships_update_mods` | Direct read/self-join; **harden update first** | Moderator check has verified bug (see §3) |
| `sphere_posts` | Grants (`20261228062100`, `20261227235500`): `SELECT`, column `INSERT`/`UPDATE`; Select: public or active member; Insert: active member; Update: `posts_update_author_or_mods` (`WITH CHECK`); Delete: `posts_delete_mods` | Direct read/create; **harden mod update/delete first** | Moderator check uses unqualified `community_id` (see §3) |
| `sphere_comments` | Select: `using (true)`; Insert: `author_id = auth.uid()`; Delete: author or `sphere.moderate` | **Harden before mobile launch** | Leaks private community comments (see §3) |
| `sphere_reports` | Insert: `reporter_id = auth.uid()`; Select: `sphere.moderate` or `sphere.admin` | Direct under RLS | Add `is_active` check + server moderation action |
| `residence_buildings`, `residence_rooms`, `residence_announcements` | Select: all authenticated; Write: `residence.admin` | Direct under RLS | Verify DML grants on live DB |
| `residence_allocations` | Select: own or `residence.admin`; Write: `residence.admin` | Direct read; write server/admin | Verify capacity & double-allocation server-side |
| `residence_maintenance` | Select: own / `residence.maintenance` / `residence.admin`; Insert: own; Update: staff/admin | Direct read/insert; update direct or server | Add `is_active` check on insert |
| `residence_change_requests` | Select: own or `residence.admin`; Insert: own | Direct under RLS | Add `is_active` check on insert |
| `pulse_events` | Select: all authenticated; Insert: `pulse.organize` / `pulse.admin`; Update: organizer / `pulse.admin` | Direct under RLS | Verify DML grants on live DB |
| `pulse_registrations` | Select: own / `pulse.organize` / `pulse.admin`; Insert: own; Update: own / organizer / `pulse.admin` | Direct read; **server-side recommended for register** | Capacity/waitlist enforcement needs atomic server logic |
| RPC: `get_user_permissions`, `has_permission` | `SECURITY DEFINER`, executable by `authenticated` (`20261115092504`); no caller check inside body | Self-check only; **harden first** | Information-disclosure risk on direct RPC calls (see §3) |
| RPC: `create_notification` | Executable by `authenticated` (`20261115092504`); `security definer`; no caller check | **Server-side logic required** | Any caller can notify any `p_user_id` (see §3) |
| RPC: `nexus_revoke_role` | `SECURITY DEFINER`, executable by `authenticated` (`20261228182200`); checks `auth.uid()` + `nexus.admin`, advisory lock, last-active `platform_admin` guard, atomic delete + `audit_events` insert | **Server-side Nexus admin action** | Native clients must **not** call directly; keep role revocation behind server-side admin endpoints |
| RPC: `handle_new_user`, `protect_profile_is_active` | Revoked from `public`, `anon`, `authenticated` | Trigger-only (never callable) | Verified in `20261115092504` and `20261226201000` |

## 3. Verified existing issues vs future hardening

### Verified existing issues in current migrations & config

1. **Broad authenticated reads & privacy exposure:** `profiles_select_authenticated`, `user_roles_select_authenticated`, `org_units_select_authenticated`, and `org_memberships_select_authenticated` all use `using (true)`. In particular, `profiles` exposes `email`, `phone`, and account-status flag `is_active` for **every** user to any authenticated caller (including suspended accounts), creating a privacy risk because callers can infer who is suspended alongside contact details and role mappings.
2. **Unrestricted notification creation:** `notifications_insert_authenticated` uses `with check (true)`, and `create_notification(...)` (`security definer`) is executable by any `authenticated` user without verifying caller permission or `is_active`.
3. **Unscoped permission RPCs (information-disclosure risk):** `get_user_permissions(p_user_id)` and `has_permission(p_user_id, p_permission)` are `SECURITY DEFINER` functions executable by `authenticated` that accept arbitrary `p_user_id` values without checking `auth.uid()`. Direct RPC calls let any authenticated user inspect another user's permissions and active status — an **information-disclosure risk**, not automatically an RLS bypass, because existing RLS policies generally call `has_permission(auth.uid(), ...)` rather than trusting a client-supplied user ID.
4. **Sphere private-community & moderator-scope gaps:**
   - `sphere_comments` SELECT uses `USING (true)` and INSERT only checks `author_id = auth.uid()`. Neither enforces private-community membership.
   - Sphere moderator policies contain unqualified outer-row references that resolve against the inner alias `m` rather than the target row: `m.community_id = id` in `communities_update_mods` (`sphere_communities`) and `m.community_id = community_id` in `memberships_update_mods` (`sphere_memberships`), `posts_update_author_or_mods` (`sphere_posts`), and `posts_delete_mods` (`sphere_posts`).
   - The latest `posts_update_author_or_mods` policy (`20261227235500_sphere_post_update.sql`) **does** include a `WITH CHECK` clause, but its moderator membership condition still uses unqualified `m.community_id = community_id` in both `USING` and `WITH CHECK`.
5. **Suspended-user gap on self-scoped policies:** Policies lacking `is_active = true` remain reachable with an unexpired JWT — including `profiles_update_own` (`20261114165636_0001_nexus_identity.sql`: `id = auth.uid()` or `nexus.admin`), own `flow_requests_select`, `flow_events_select`, `connect_notifications` own select/update/delete, `connect_preferences`, `sphere_reports_insert`, `residence_maintenance_insert`, `residence_change_requests_insert`, and `pulse_registrations` insert/self-update. Client-side `profiles.is_active` checks do **not** secure database access.
6. **Residual broad grant on `audit_events`:** `20261225163000_nexus_org_grants.sql` granted table-level `INSERT` before `20261226215500_nexus_grant_dml_privileges.sql` added column-level `INSERT`; table-level grant remains effective (RLS `audit_insert_admin` still gates rows).
7. **Password policy mismatch:** `supabase/config.toml` sets `minimum_password_length = 6` while `@campuz360/contracts` `signInSchema` requires `min(8)`.
8. **Missing redirect allowlist & unverified hosted settings:** `supabase/config.toml` `additional_redirect_urls` only lists `localhost:3000/3001` and `127.0.0.1:3000/3001` (expected until a mobile app is built). Hosted database grants and hosted Supabase Auth settings remain unverified.

### Recommended future hardening (separate owning-MFE migrations)

- Scope `profiles` reads (self, directory-safe view excluding private `email`/`phone`/`is_active`, or `nexus.admin`), and restrict direct `get_user_permissions` / `has_permission` RPC callers to `auth.uid()` or `nexus.admin`.
- Restrict `connect_notifications` inserts and `create_notification(...)` to trusted server-side flows or authorized callers; respect `connect_preferences`.
- Add explicit outer-table qualification (replacing `m.community_id = id` and `m.community_id = community_id`) in Sphere moderator policies (including both `USING` and `WITH CHECK` in `posts_update_author_or_mods`), enforce private-community membership on `sphere_comments` SELECT/INSERT, and add explicit `WITH CHECK` clauses on update policies that omit them.
- Add `is_active = true` (or a shared active-user SQL predicate) to self-scoped RLS policies, and revoke/ban Auth sessions on suspension.
- Align `minimum_password_length = 8` in `supabase/config.toml` and verify hosted Auth settings and least-privilege table/column grants across all modules.
- Add atomic server-side endpoints for suspend+audit+revoke, Flow approve/reject+event+notify, and Pulse capacity/waitlist registration.
