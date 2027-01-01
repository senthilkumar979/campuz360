# Mobile authentication & API contract (SHL-12)

> [!IMPORTANT] Contract status
> Reviewed platform contract for future native clients. **No mobile UI, native SDK, API endpoints, SQL migrations, or auth-provider changes** are introduced by SHL-12.

## 1. Decision: Hybrid (Direct Supabase JWT + RLS primary)

Future native clients use **Supabase Auth user sessions directly** (publishable/anon key + per-user JWT) for reads and writes covered by hardened RLS and RPCs, paired with **server-side endpoints (Edge Functions or Route Handlers)** for privileged, cross-service, or multi-step atomic operations.

| Criterion | Direct user JWT + RLS | Full API / BFF | Hybrid (Recommended) |
| --- | --- | --- | --- |
| Auth model reuse | Reuses Supabase Auth + RLS | Duplicates checks in HTTP layer | Reuses RLS; centralizes privileged flows |
| Latency / ops | Lowest; no extra hop | Extra hop; new API service | Low for standard CRUD |
| Shell boundary | Shell owns no domain tables | Risk of turning Shell into BFF | Shell stays web host + rewrites |
| Secret isolation | Anon/publishable key only | Secrets stay on server | Secrets stay on server |
| Multi-step atomicity | Weak (multi-request client) | Strong (server transaction) | Strong where required |

**Why not full BFF?** Campuz360 has one Supabase project, RLS on all 26 `public` tables, and no REST BFF layer today. Routing domain CRUD through Shell would violate [MFE boundaries](../../../docs/mfe-boundaries.md).

**Why not direct-only?** Operations needing server secrets (SMTP/Resend), external webhooks, privileged admin actions, or atomic multi-table writes (e.g., state transition + audit + notification) belong behind server-side logic.

## 2. Hard security prohibitions

- **Never** embed `SUPABASE_SERVICE_ROLE_KEY`, SMTP/Resend credentials, or any privileged secret in a mobile binary, config bundle, or deep link.
- **Never** call private Next.js Server Actions from native clients (they are internal web form/RPC boundaries, not a versioned mobile API).
- **Never** store access tokens, refresh tokens, or recovery tokens in `public.*` application tables.
- **Never** authorize from `user_metadata` / `raw_user_meta_data` (user-editable) or client-cached permissions.

## 3. Session & token lifecycle

Local CLI baseline (`supabase/config.toml`; hosted values must be verified per environment): `jwt_expiry = 3600` (1 hour), `enable_refresh_token_rotation = true`, `refresh_token_reuse_interval = 10`s, `enable_confirmations = false`, `minimum_password_length = 6`.

### Sign-in & password recovery

- **MVP method:** Email/password via Supabase Auth using `signInSchema` rules from `@campuz360/contracts` (email + min 8-char password). Note the verified mismatch: `supabase/config.toml` sets `minimum_password_length = 6`.
- **OAuth / magic link / recovery (future):** Must use **PKCE** with verified universal links / app links (HTTPS) or allowlisted custom schemes. Do not expose tokens in URL fragments logged by intermediaries.

### Platform-neutral client storage

- Store refresh tokens (and optional access token) only in **OS hardware-backed secure storage** (iOS Keychain / Android Keystore equivalent) — never in plaintext preferences, SQLite app caches, logs, screenshots, or crash/telemetry payloads.
- Prefer holding the short-lived access token in memory when practical. Redact `Authorization`, `apikey`, and token fields from all logs.

### Refresh & expiration

1. Attach the current user JWT (`Authorization: Bearer <access_token>`) plus the publishable/anon key to every Supabase request.
2. Serialize refreshes with a **single-flight mutex** so concurrent 401s or proactive refreshes (e.g., 60s before `exp`) do not trigger refresh-token rotation reuse past the 10s interval.
3. On transient network/5xx errors during refresh: keep the stored refresh token, surface `network_error`, and retry with backoff.
4. On invalid/reused/expired refresh token (`400`/`401` refresh failure): purge secure storage, clear in-memory caches, and transition to signed-out (`session_expired`).

### Sign-out

- **Standard sign-out:** Call Supabase Auth `signOut({ scope: 'local' })`, delete OS secure-storage tokens, and wipe in-memory permission/profile/data caches (even if the network call fails).
- **All-device sign-out (recommended for compromised devices / password reset):** Use `scope: 'global'` so all refresh tokens for the user are revoked server-side.
- Existing web sign-out (`apps/shell/app/actions.ts` `shellSignOut()` and `apps/nexus/app/actions.ts` `signOutAction()`) remains unchanged.

### Suspension & revocation

- Account suspension sets `public.profiles.is_active = false` (protected by `trg_protect_profile_is_active` and `nexus.admin` check in `20261226201000_nexus_protect_profile_is_active.sql`).
- On app foreground, sign-in, and token refresh, clients **should** read their own `profiles.is_active` for **UX routing only** (matching the local `isUserProfileActive()` query in `apps/shell/lib/search.ts`, since `@campuz360/auth/server` does not export suspension helpers) and route `false` to a blocked/suspended screen. This client check does **not** secure database access.
- **Timing caveat:** Existing RLS policies generally call `has_permission(auth.uid(), ...)`, which joins `profiles` with `pr.is_active = true`, so suspension and role changes take effect **immediately** for permission-gated RLS policies — even before the local baseline 1-hour JWT expiry (hosted `jwt_expiry` is unverified).
- **Verified gap:** Self-scoped RLS policies that omit `is_active = true` — including `profiles_update_own` in `20261114165636_0001_nexus_identity.sql` — remain reachable with an unexpired JWT until Supabase Auth ban/revocation or expiry. Client-side `is_active` checks alone cannot block direct PostgREST requests from a suspended user; RLS / `has_permission(auth.uid(), ...)` and server-side Auth revocation/ban remain the security boundary. See [Mobile API matrix](./mobile-api-matrix.md#3-verified-existing-issues-vs-future-hardening).

## 4. Web coexistence

- Web apps continue using cookie-based SSR sessions via `@campuz360/auth/server`, `@campuz360/auth/client`, and `@campuz360/auth/middleware` (`updateSession`).
- Shell rewrites in `apps/shell/next.config.ts` (`/nexus`, `/flow`, `/connect`, `/sphere`, `/residence`, `/pulse`) and `shellSignOut()` remain unchanged.
- Mobile clients talk directly to the Supabase project URL (and future versioned BFF endpoints, if added) — not through Shell HTML routes or cookie jars.

## 5. Open decisions before mobile implementation

| Decision | Options | Recommendation / owner |
| --- | --- | --- |
| RLS hardening before native launch | Patch verified gaps first vs ship read-only first | Patch issues in API matrix before any native write release (Nexus + owning MFEs) |
| Sign-out default scope | `local` vs `global` | `local` for normal sign-out; `global` on password change / admin revoke |
| Hosted Auth settings | Match `config.toml` vs tighten | Verify hosted `jwt_expiry`, password min length (`8`), reuse interval, and redirect allowlist |
| Redirect / deep-link scheme | Universal/App Links vs custom scheme | Prefer HTTPS Universal/App Links; add to `additional_redirect_urls` only in the mobile PR |
| Admin suspension & Auth ban | DB flag only vs DB flag + Auth revoke/ban | Add server-side Auth session revocation / ban on suspend (Nexus + mentor) |
| Server-side API runtime | Supabase Edge Functions vs Next Route Handlers | Decide when first privileged mobile endpoint is specified; version under `/v1/` |
| SSO / MFA / Push tokens | Email+password only vs OAuth/MFA/FCM/APNs | Out of scope for SHL-12; push device tokens require a new RLS-protected table |
| Offline cache policy | Memory-only vs encrypted local cache | Never cache sensitive PII unencrypted; wipe all local caches on sign-out/suspend |

## Related docs

- [Mobile API matrix](./mobile-api-matrix.md)
- [Mobile error contract](./mobile-error-contract.md)
- [Shell handbook](./README.md)
