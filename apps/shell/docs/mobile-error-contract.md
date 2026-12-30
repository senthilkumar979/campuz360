# Mobile error & test-scenario contract (SHL-12)

Stable authorization and error outcomes for future native clients, aligned with existing web error mapping in `apps/nexus/lib/auth-feedback.ts`, Supabase Auth, PostgREST, and Postgres SQLSTATE codes.

## 1. Stable client error contract

Clients map raw transport errors into canonical codes so UI behavior stays consistent across direct Supabase calls and future versioned server APIs.

| Canonical code | Typical source (HTTP / Auth / SQLSTATE) | Meaning | Required client behavior |
| --- | --- | --- | --- |
| `invalid_input` | Client Zod validation / `validation_failed` / `22P02` | Malformed request or field value | Show inline field errors; do not retry |
| `invalid_credentials` | Auth `400` (`invalid_credentials`, `email_not_confirmed`) | Sign-in rejected | Show generic credential error; do not enumerate emails |
| `weak_password` | Auth `422` (`weak_password`) | Password fails policy (min 8 per `signInSchema`) | Prompt for stronger password |
| `unauthenticated` | HTTP `401` / missing session / `PGRST301` | No valid user JWT attached | Attempt single-flight refresh once; else sign in |
| `session_expired` | Refresh fails (`400`/`401`, invalid/reused refresh token) | Session cannot be renewed | Wipe secure storage + caches; route to sign-in |
| `account_suspended` | `profiles.is_active === false` | User exists but account is suspended | Wipe feature caches; show suspended screen with Sign out |
| `forbidden` | HTTP `403` / SQLSTATE `42501` / `trg_protect_profile_is_active` | Caller lacks permission or RLS denied write | Do **not** sign out; show access-denied message |
| `not_found_or_denied` | HTTP `404` / PostgREST `PGRST116` / empty `SELECT` result | Row absent or filtered out by RLS | Treat as unavailable; never leak whether record exists |
| `conflict` | HTTP `409` / SQLSTATE `23505` | Unique constraint violation (e.g., duplicate registration) | Show domain-specific conflict message; refresh item |
| `rate_limited` | HTTP `429` (`over_request_rate_limit`, `over_email_send_rate_limit`) | Auth or API rate limit hit | Disable submit briefly; retry only after backoff |
| `network_error` | Timeout / DNS / `AuthRetryableFetchError` / status `0` | Offline or unreachable service | Keep existing refresh token; show offline/retry banner |
| `server_error` | HTTP `5xx` / unmapped internal error | Backend failure | Show generic retry message; log redacted code only |

### Error response rules

- **Never** display raw Postgres error messages, table/column names, stack traces, or tokens to end users.
- **Note on PostgREST RLS reads/updates:** RLS `SELECT` filtering returns `200 OK` with `[]` (not `403`), and `UPDATE`/`DELETE` on filtered rows may affect 0 rows without throwing `42501`. Clients must check returned row counts for writes rather than assuming `200` means authorized.
- **Auth parity:** Reuse `invalid_input`, `invalid_email`, `invalid_credentials`, `weak_password`, `rate_limited`, `network_error`, `signup_failed`, `reset_failed`, and `auth_failed` semantics from `apps/nexus/lib/auth-feedback.ts`.
- **Future BFF error envelope (when introduced):** Use a consistent JSON shape: `{ "error": { "code": "<canonical_code>", "message": "<safe_user_message>", "requestId": "<id>" } }`.

## 2. Test-scenario review matrix

| Scenario | Expected auth state & data outcome | Contract safeguard / open note |
| --- | --- | --- |
| **Signed in (active user)** | Valid JWT + `profiles.is_active = true`; `get_user_permissions` returns active keys | Reads/writes still gated by RLS; cached permissions are UI-only |
| **Signed out** | No JWT in secure storage; only anon/publishable key present (`anon` role) | Policies scoped `to authenticated` do not match; route to sign-in (`unauthenticated`). Hosted `anon` grants remain unverified |
| **Expired access token** | API returns `401` / `PGRST301` or proactive pre-expiry check triggers | Single-flight refresh rotates token (local CLI reuse window: 10s; hosted unverified); retries original request once |
| **Revoked / reused refresh token** | Refresh returns `400`/`401` | Purge OS secure storage and local caches; transition to `session_expired` |
| **Suspended user (`is_active = false`)** | `get_user_permissions` returns `[]`; `has_permission(auth.uid(), ...)` returns `false` | Client checks `profiles.is_active` for **UX routing only** — it does **not** secure DB access. **Verified gap:** self-scoped policies without `is_active = true` (including `profiles_update_own` in `0001_nexus_identity.sql`) remain reachable with an unexpired JWT until Auth ban/revocation or policy hardening (see [API matrix](./mobile-api-matrix.md#3-verified-existing-issues-vs-future-hardening)) |
| **Unauthorized user (missing permission)** | Active user calls restricted write/read (e.g., `flow_requests` approve, `audit_events` insert) | RLS returns `42501` (`forbidden`) or 0 rows (`not_found_or_denied`); client does **not** sign user out |
| **Permission revoked mid-session** | Role removed from `user_roles` while JWT is still valid | RLS policies calling `has_permission(auth.uid(), ...)` check live DB tables immediately (before JWT expiry); refresh UI permissions on foreground and on `403` |
| **Self-unsuspend / metadata tampering** | User updates `user_metadata` or attempts `profiles.is_active = true` | `user_metadata` is ignored by all policies and RPCs; `trg_protect_profile_is_active` raises `42501` |
| **Existing web session flow** | Browser cookies via `@campuz360/auth/middleware` + Shell rewrites | Unchanged by SHL-12; `shellSignOut` and `/nexus/login` continue working as before |

## 3. Verification checklist for future mobile PRs

- [ ] No `SUPABASE_SERVICE_ROLE_KEY`, SMTP keys, or admin secrets in client source, env bundles, or binaries.
- [ ] Tokens stored only in OS secure storage and absent from logs, URLs, crash reports, and `public.*` tables.
- [ ] Single-flight refresh tested under parallel `401` responses (no rotation race).
- [ ] Sign-out clears OS secure storage and all in-memory/local caches even when offline.
- [ ] Every verified issue marked "harden first" in [Mobile API matrix](./mobile-api-matrix.md#3-verified-existing-issues-vs-future-hardening) is resolved before enabling direct native access to that table/RPC.
- [ ] No authorization decision reads `user_metadata` or trusts client-supplied role/permission flags.
- [ ] Hosted database grants and hosted Supabase Auth settings (`jwt_expiry`, refresh rotation, reuse interval, password policy, redirect URLs) verified for the target environment.
