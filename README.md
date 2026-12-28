# Campuz360

One campus platform · seven independently deployable **Next.js microfrontends** · shared **Supabase** backend.

A MentorBridge teaching product. Students develop in a **public monorepo** with **folder ownership** (no required branch protection).

## Documentation (start here)

| Doc | Why |
| --- | --- |
| [docs/README.md](./docs/README.md) | Handbook index (also `/handbook` in Shell) |
| [docs/student-onboarding.md](./docs/student-onboarding.md) | First-week checklist |
| [docs/architecture.md](./docs/architecture.md) | System design |
| [docs/mfe-boundaries.md](./docs/mfe-boundaries.md) | What each team owns |
| [docs/design-system.md](./docs/design-system.md) | Brand & UI |
| [docs/development-rules.md](./docs/development-rules.md) | Code & PR rules |
| [docs/data-and-security.md](./docs/data-and-security.md) | RLS & secrets |
| [docs/ai-agents.md](./docs/ai-agents.md) | Cursor / Antigravity / other AI tools |
| [.cursor/README.md](./.cursor/README.md) | How docs, agent briefs, and Cursor rules are layered |
| [AGENTS.md](./AGENTS.md) | Short rules every coding agent must load |
| [SECURITY.md](./SECURITY.md) | Security checklist |

## Apps

| App | Path | Port | Folder |
| --- | --- | --- | --- |
| Shell (host) | `/` | 3000 | `apps/shell` |
| Nexus | `/nexus` | 3001 | `apps/nexus` |
| Flow | `/flow` | 3002 | `apps/flow` |
| Connect | `/connect` | 3003 | `apps/connect` |
| Sphere | `/sphere` | 3004 | `apps/sphere` |
| Residence | `/residence` | 3005 | `apps/residence` |
| Pulse | `/pulse` | 3006 | `apps/pulse` |

Shared packages: `packages/ui`, `packages/auth`, `packages/contracts`, `packages/config`.

## Stack

Next.js · React · TypeScript · Tailwind CSS · Radix · Supabase (PostgreSQL + Auth + RLS) · pnpm · Turborepo

Composition: **vertical / multi-zone** (Shell HTTP rewrites). Not Module Federation.

## Cloud accounts

Mentors and students use **their own** Supabase and hosting accounts (for example Vercel Hobby).

- Do **not** commit project IDs, tokens, or `.env.local`
- Copy [`.env.example`](./.env.example) → `.env.local`
- Deploy each app with root directory `apps/<name>` and set Shell rewrite URLs to the remote deployments
- Apply SQL from `supabase/migrations/` to your Supabase project (`supabase db push` or SQL editor)
- Load demo data with `pnpm db:seed` after linking your own Supabase project

## Local setup

```bash
pnpm install
cp .env.example .env.local   # add your Supabase URL + anon key
pnpm dev                     # all apps; Shell at http://localhost:3000
```

Optional local database (Docker required):

```bash
supabase start
supabase db reset
```

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Run all apps |
| `pnpm build` | Production build |
| `pnpm typecheck` | TypeScript across workspace |
| `pnpm test` | Unit tests |
| `pnpm lint` | Lint apps |
| `pnpm db:seed` | Load `supabase/seed.sql` into the linked hosted project; skip existing demo rows |
| `pnpm db:seed -- --local` | Load `supabase/seed.sql` into local Docker Supabase; skip existing demo rows |

## Smoke E2E tests (Playwright)

The smoke suite lives in [`e2e/smoke.spec.ts`](./e2e/smoke.spec.ts) and covers:

- `/` renders the Campuz360 hero
- Signed-out `/nexus` redirects to `/nexus/login` via the Shell rewrite
- `/handbook` renders the documentation index

Start the apps locally first so Shell can rewrite `/nexus/*` to Nexus:

```bash
pnpm dev
# Windows PowerShell note (if pnpm dev matches 0 packages due to single quotes):
# pnpm exec turbo run dev --filter=./apps/*
# (or Shell + Nexus only: pnpm exec turbo run dev --filter=@campuz360/shell --filter=@campuz360/nexus)
```

In a second terminal:

```bash
pnpm exec playwright install chromium   # first time only
pnpm exec playwright test
```

- `baseURL` comes from `PLAYWRIGHT_BASE_URL` and defaults to `http://localhost:3000` (see [`playwright.config.ts`](./playwright.config.ts)).
- Tests run in a signed-out browser context with no credentials and do not target production by default.
- CI integration is intentionally out of scope for the local smoke suite and tracked separately.

## Ownership (public GitHub)

- Each trio owns `apps/<mfe>/` and matching migration prefixes
- Branches: `<mfe>/<short-desc>`
- Soft reviewer hints: [`.github/CODEOWNERS`](./.github/CODEOWNERS) (not enforced)
- Shared package PRs need a short design note

## Promote a platform admin

This is a privileged, operator-only procedure. After signup, platform operators
must follow the [Nexus first-platform-admin runbook](./apps/nexus/docs/first-platform-admin-runbook.md).
The application and browser never need a `service_role` key.
