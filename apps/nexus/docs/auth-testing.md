# Nexus auth & admin authorization testing (NEX-12)

Automated regression coverage splits into two layers:

1. **Unit / server-guard tests (Vitest, runs in CI today):** `apps/nexus/lib/nexus-auth-guards.test.ts` verifies signed-out redirects, non-admin blocking, suspended-user (`[]`) dashboard behavior, `nexus.admin` access, and `nexus.audit`-only access with no secrets or network calls.
2. **End-to-end tests (Playwright, local until CI secrets exist):** `e2e/nexus-auth.spec.ts` exercises Shell rewrites (`/nexus/*`) against real non-production Supabase test accounts.

## Routes covered

- `/nexus` — redirects signed-out users to `/nexus/login`
- `/nexus/admin/roles` — requires `nexus.admin`
- `/nexus/admin/orgs` — requires `nexus.admin`
- `/nexus/admin/audit` — requires `nexus.audit` or `nexus.admin`

## Running tests locally

```powershell
# 1. Unit / guard tests (no credentials needed)
pnpm test

# 2. Start Shell + Nexus so /nexus/* rewrites are active
pnpm exec turbo run dev --filter=@campuz360/shell --filter=@campuz360/nexus

# 3. Signed-out redirect E2E check (no credentials needed)
pnpm exec playwright test e2e/nexus-auth.spec.ts
```

## Credential-gated E2E environment variables

Set these in your shell (never commit real passwords or `service_role` keys) against a **dedicated non-production** Supabase project:

| Variable | Purpose |
| --- | --- |
| `PLAYWRIGHT_BASE_URL` | Optional; defaults to `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Non-production Supabase project URL (for suspended-user RPC assertion) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (never `service_role`) |
| `NEXUS_E2E_USER_EMAIL` / `NEXUS_E2E_USER_PASSWORD` | Standard active user (`user` role only) |
| `NEXUS_E2E_ADMIN_EMAIL` / `NEXUS_E2E_ADMIN_PASSWORD` | Active admin (`platform_admin` or `nexus.admin` + `nexus.audit`) |
| `NEXUS_E2E_SUSPENDED_EMAIL` / `NEXUS_E2E_SUSPENDED_PASSWORD` | Dedicated account with `profiles.is_active = false` |

Tests whose variables are unset are skipped cleanly with a message explaining which variables to provide.

## Test identity setup & teardown (non-production only)

1. Sign up three isolated test accounts via `/nexus/login` in your non-production Supabase project (confirm email if required).
2. Leave the **user** account on the default `user` role.
3. Promote the **admin** test account using [first-platform-admin-runbook.md](./first-platform-admin-runbook.md).
4. Suspend the **suspended** test account via the Nexus directory UI or in Supabase Studio SQL Editor:

   ```sql
   update public.profiles set is_active = false where id = '<SUSPENDED_USER_UUID>'::uuid;
   ```

5. Optional direct SQL check for `get_user_permissions` (expected result `{}`):

   ```sql
   select public.get_user_permissions('<SUSPENDED_USER_UUID>'::uuid);
   ```

6. **Teardown:** Delete or keep isolated test users exclusively in the test project; never target real users or production data.

## Deferred CI job (after secrets & test project exist)

Per approved product decision, `.github/workflows/ci.yml` is unchanged for now. Once a dedicated test Supabase project and GitHub Actions secrets (`NEXUS_E2E_*`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are configured, add a job that installs Chromium (`pnpm exec playwright install --with-deps chromium`), starts Shell + Nexus, and runs `pnpm exec playwright test e2e/nexus-auth.spec.ts`.
