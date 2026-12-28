# 01 · Clone, set up, and run Campuz360

This guide takes you from an empty laptop to Campuz360 running at `http://localhost:3000` with your own login. Follow it top to bottom once. It takes about 45 minutes.

> [!IMPORTANT]
> Two things trip up almost everyone. Read them now:
>
> 1. **Every app needs its own `.env.local`.** A single `.env.local` at the repo root is **not** read by the apps. Step 6 shows how to copy it into each app.
> 2. **On Windows, plain `pnpm dev` starts nothing.** Use the Windows command in Step 7.

---

## What you are running

Campuz360 is **seven separate Next.js apps** in one Git repository (a "monorepo"). Each app has its own folder, its own port, and its own URL prefix (`basePath`). The **Shell** app on port 3000 is the front door. It forwards (rewrites) URLs like `/nexus/...` to the Nexus app on port 3001, and so on. All apps share **one Supabase project** for login and data.

```mermaid
flowchart LR
  Browser["Browser<br/>localhost:3000"] --> Shell["Shell :3000<br/>layout, dashboard, search"]
  Shell -->|"/nexus/*"| Nexus["Nexus :3001"]
  Shell -->|"/flow/*"| Flow["Flow :3002"]
  Shell -->|"/connect/*"| Connect["Connect :3003"]
  Shell -->|"/sphere/*"| Sphere["Sphere :3004"]
  Shell -->|"/residence/*"| Residence["Residence :3005"]
  Shell -->|"/pulse/*"| Pulse["Pulse :3006"]
  Shell & Nexus & Flow & Connect & Sphere & Residence & Pulse --> Supabase[("Supabase<br/>Auth + Postgres + RLS")]
```

| App | Folder | Port | URL through Shell | Direct URL |
| --- | --- | --- | --- | --- |
| Shell (host) | `apps/shell` | 3000 | `http://localhost:3000/` | same |
| Nexus (identity) | `apps/nexus` | 3001 | `http://localhost:3000/nexus` | `http://localhost:3001/nexus` |
| Flow (leave) | `apps/flow` | 3002 | `http://localhost:3000/flow` | `http://localhost:3002/flow` |
| Connect (notifications) | `apps/connect` | 3003 | `http://localhost:3000/connect` | `http://localhost:3003/connect` |
| Sphere (communities) | `apps/sphere` | 3004 | `http://localhost:3000/sphere` | `http://localhost:3004/sphere` |
| Residence (housing) | `apps/residence` | 3005 | `http://localhost:3000/residence` | `http://localhost:3005/residence` |
| Pulse (events) | `apps/pulse` | 3006 | `http://localhost:3000/pulse` | `http://localhost:3006/pulse` |

### How the apps run independently

- **Each app is a complete Next.js server.** You can start one app alone (for example only Nexus) and open it on its own port.
- **`basePath` keeps URLs unique.** Nexus is built with `basePath: '/nexus'`, so all its pages and assets live under `/nexus/...`. That is why Shell can forward `/nexus/*` to it without clashing with other apps.
- **Shell rewrites are like a reverse proxy.** `apps/shell/next.config.ts` reads `NEXUS_URL`, `FLOW_URL`, and the others. Locally they point at `localhost:3001` to `3006`. In production they point at each app's deployed URL.
- **Login is shared through cookies.** You sign in on Nexus. Supabase stores the session in a cookie for `localhost`. Browsers share cookies across ports on the same host, so Shell and every app see the same login. Always use `localhost` in the browser. Do not mix `localhost` and `127.0.0.1`, because they are different cookie hosts.
- **Shared code comes from `packages/`.** `@campuz360/ui` (buttons, cards, layout), `@campuz360/auth` (Supabase client, `getUser`, permissions), `@campuz360/contracts` (Zod schemas, permission keys, module list), and `@campuz360/config` (TypeScript and Tailwind settings). Apps import them like npm packages, but they are folders in this repo.
- **In production each app is deployed separately** (for example, one Vercel project per `apps/<name>` folder), and Shell's `*_URL` variables point at those deployments.

---

## Step 1 · Install tools

| Tool | Version | Check | Install |
| --- | --- | --- | --- |
| Node.js | 22 or newer | `node -v` | [nodejs.org](https://nodejs.org) (LTS) |
| pnpm | 9.x | `pnpm -v` | `corepack enable` then `corepack prepare pnpm@9.15.4 --activate` (or `npm install -g pnpm@9`) |
| Git | any recent | `git --version` | [git-scm.com](https://git-scm.com) |
| Editor | Cursor or VS Code | | [cursor.com](https://cursor.com) |
| Supabase CLI | optional | `npx supabase --version` | only needed for Option B in Step 4 |
| Docker Desktop | optional | | only for a fully local database (Option C in Step 4) |

> [!TIP]
> Use **pnpm only**. Never run `npm install` or `yarn` in this repo. They create a different lockfile and break everyone's install.

Configure Git with your name and email once:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

---

## Step 2 · Clone the repository

You need **collaborator access** to push branches. Ask your mentor to add your GitHub username before you start.

```bash
git clone https://github.com/senthilkumar979/campuz360.git
cd campuz360
```

---

## Step 3 · Create your own Supabase project

Every student uses **their own free Supabase project** for development. Your test users, suspended accounts, and test data then never affect anyone else.

1. Sign in at [supabase.com](https://supabase.com) with GitHub.
2. Click **New project**. Name it `campuz360-<yourname>`, set a database password (save it in a password manager), and pick the region closest to you.
3. Wait until the project finishes provisioning (1 to 2 minutes).
4. Collect two values. Click the **Connect** button at the top of the project dashboard, or open **Project Settings → API Keys** and **Project Settings → Data API**:

| Value | Looks like | Goes into |
| --- | --- | --- |
| Project URL | `https://abcdefghijkl.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` public key (legacy JWT key, starts with `eyJ`) **or** publishable key (starts with `sb_publishable_`) | long string | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

> [!CAUTION]
> **Never** copy the `service_role` key or the `sb_secret_` key into this project. The anon or publishable key is safe in the browser because Row Level Security protects the data. The secret key bypasses all security.

> [!NOTE]
> If your mentor gives the cohort a **shared** Supabase project instead, use the URL and anon key the mentor gives you and skip Steps 4 and 5.

---

## Step 4 · Create the database tables (run the migrations)

The database schema lives in `supabase/migrations/`. You must apply these files **once**, **in this exact order**, to your new project.

| # | File | Creates |
| --- | --- | --- |
| 1 | `20261114165636_0001_nexus_identity.sql` | profiles, roles, permissions, user_roles, orgs, audit, avatars bucket |
| 2 | `20261114165640_0002_flow_requests.sql` | leave requests and history |
| 3 | `20261114165641_0003_connect_notifications.sql` | announcements, notifications, `create_notification` |
| 4 | `20261114165642_0004_sphere_communities.sql` | communities, posts, comments, reports |
| 5 | `20261114165643_0005_residence_housing.sql` | buildings, rooms, allocations, maintenance |
| 6 | `20261114165644_0006_pulse_events.sql` | events and registrations |
| 7 | `20261115092504_harden_function_grants.sql` | tightens who may call the database functions |
| optional | `supabase/seed.sql` | demo users, roles, and sample rows for every module |

### Option A · SQL editor (easiest, recommended)

1. In Supabase, open **SQL Editor → New query**.
2. Open migration file 1 in your editor, copy **all** of it, paste it, and click **Run**. Wait for "Success".
3. Repeat for files 2 to 7, one at a time, in order.
4. Optionally load demo data: copy **all** of `supabase/seed.sql` into a new SQL Editor query and click **Run**. You can also use the command in the seed section below.
5. Check **Table Editor**. You should see tables such as `profiles`, `roles`, `flow_requests`, and `pulse_events`.

### Option B · Supabase CLI

```bash
npx supabase login
npx supabase link --project-ref <YOUR_PROJECT_REF>   # the abcdefghijkl part of your URL
npx supabase db push
pnpm db:seed
```

> [!WARNING]
> The repo currently tracks a `supabase/.temp/` folder that points at the mentor's project. **Always run `supabase link` to your own project first**, and **never commit changes under `supabase/.temp/`**. If `git status` shows them, run `git restore supabase/.temp`.

### Option C · Local Supabase in Docker (advanced)

```bash
npx supabase start      # prints a local API URL and anon key
npx supabase db reset   # applies all migrations + seed.sql
```

Use the printed `API URL` and `anon key` in Step 6. Local emails are visible at `http://127.0.0.1:54324`. To reload demo data later without wiping the database, run `pnpm db:seed -- --local`.

---

## Optional · Load demo seed data

After migrations are applied, load the demo campus with one command. Re-running is safe: if a demo row already exists, that entry is skipped and only missing rows are added. Your own accounts stay untouched.

```bash
# Hosted project (after you linked YOUR project in Step 4, Option B)
pnpm db:seed

# Local Docker database
pnpm db:seed -- --local
```

Demo logins use `demo01@campuz360.test` … `demo22@campuz360.test` and the shared password `Campuz360Demo1!`. Confirm the CLI is pointed at **your** project before you accept the hosted prompt.

---

## Step 5 · Configure Supabase Auth

In your Supabase project:

1. **Authentication → Sign In / Providers → Email**: turn **off** "Confirm email" for development. If it stays on, sign-up looks like it does nothing, because the user must click an email link first, and the free email sender only sends about 2 emails per hour.
2. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: add `http://localhost:3000/**` and `http://127.0.0.1:3000/**`

---

## Step 6 · Create the environment files

From the repo root, create your `.env.local` from the template:

```bash
# macOS / Linux / Git Bash
cp .env.example .env.local
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

Open `.env.local` and fill it in:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co   # Step 3, Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...                 # Step 3, anon or publishable key

# Shell rewrite targets: keep these for local development
NEXUS_URL=http://127.0.0.1:3001
FLOW_URL=http://127.0.0.1:3002
CONNECT_URL=http://127.0.0.1:3003
SPHERE_URL=http://127.0.0.1:3004
RESIDENCE_URL=http://127.0.0.1:3005
PULSE_URL=http://127.0.0.1:3006

# Browser origin used for cross-app redirects and password-reset links
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

| Variable | Where the value comes from | Used by | Secret? |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Connect / Data API | all apps | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API Keys (anon or publishable) | all apps | No (still do not commit it) |
| `NEXUS_URL` … `PULSE_URL` | fixed local ports (above) | Shell rewrites | No |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally; your Shell domain in production | auth redirects, `shellUrl()` | No |
| `RESEND_API_KEY`, `CONNECT_FROM_EMAIL` | only for later Connect email stories | Connect server | **Yes** |

> [!NOTE]
> Use `127.0.0.1` in the `*_URL` rewrite variables (Node server-to-server calls), but use `localhost` in your browser and in `NEXT_PUBLIC_SITE_URL`.

**Now copy the file into every app.** Next.js only reads `.env.local` from the app's own folder (`apps/shell`, `apps/nexus`, and so on):

```bash
# macOS / Linux / Git Bash
for app in shell nexus flow connect sphere residence pulse; do cp .env.local apps/$app/.env.local; done
```

```powershell
# Windows PowerShell
foreach ($app in 'shell','nexus','flow','connect','sphere','residence','pulse') { Copy-Item .env.local "apps/$app/.env.local" }
```

If you change `.env.local` later, run the copy command again and restart the dev servers.

> [!CAUTION]
> `.env.local` files are git-ignored. Never rename them, never paste keys into code or Markdown, and never `git add -f` them.

---

## Step 7 · Install dependencies and run

```bash
pnpm install
```

Then start the apps. For the **Shell and Nexus phase you only need these two apps**, which saves a lot of memory:

```bash
# Shell + Nexus only (works on every OS) — recommended for this phase
pnpm exec turbo run dev --filter=@campuz360/shell --filter=@campuz360/nexus
```

To start all seven apps:

```bash
# macOS / Linux
pnpm dev

# Windows (PowerShell or cmd) — plain `pnpm dev` matches no apps on Windows
pnpm exec turbo run dev --filter="./apps/*"
```

To start a single app on its own:

```bash
pnpm --filter @campuz360/nexus dev   # then open http://localhost:3001/nexus
pnpm --filter @campuz360/shell dev   # then open http://localhost:3000
```

Wait until you see `✓ Ready` for each app, then open **http://localhost:3000**. The first page load compiles and can take 10 to 20 seconds. Stop everything with `Ctrl + C`.

> [!TIP]
> All seven dev servers together need roughly 4 to 6 GB of free RAM. If your laptop struggles, run only the apps your story needs.

---

## Step 8 · Create your account and make yourself admin

1. Open `http://localhost:3000/nexus/login` and **create an account** (password at least 8 characters).
2. Sign in. You land on the Nexus dashboard. New users get the default `user` role.
3. Make yourself `platform_admin` so you can test admin screens:
   - In Supabase, open **Authentication → Users** and copy your user's **UID**.
   - In the **SQL Editor**, run:

   ```sql
   insert into public.user_roles (user_id, role_id)
   select '<PASTE_YOUR_UID>', id from public.roles where key = 'platform_admin'
   on conflict do nothing;
   ```

4. Refresh the browser. You now see the admin links (Directory actions, Roles, Orgs, Audit).
5. Create a **second, normal account** too (use a private window). Many stories need you to test "a non-admin cannot do this".

---

## Step 9 · Check that everything works

| Check | Expected |
| --- | --- |
| `http://localhost:3000` | Campuz360 hero, **no** "Supabase not configured" box |
| `http://localhost:3000/nexus` while signed out | redirects to `/nexus/login` |
| Sign in, then open `http://localhost:3000` | module tiles plus "Pending approvals" and "Unread notifications" cards |
| `http://localhost:3000/handbook` | project handbook |
| `pnpm typecheck` | all tasks successful |
| `pnpm test` | all tasks successful |

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Yellow "Supabase not configured" box | The app cannot see `.env.local` | Copy `.env.local` into each `apps/<name>/` folder (Step 6) and restart |
| `pnpm dev` prints "Packages in scope:" with nothing after it (Windows) | cmd.exe passes the quotes in the filter literally | Use `pnpm exec turbo run dev --filter="./apps/*"` |
| `EADDRINUSE: address already in use :::3000` | Another app already uses that port | Close the other terminal, or on Windows run `Get-NetTCPConnection -LocalPort 3000` to find the process |
| `/nexus` in Shell shows 404 or "fetch failed" | The Nexus dev server is not running | Start Nexus too (Step 7) |
| Sign-up appears to do nothing | Email confirmation is on | Turn off "Confirm email" (Step 5), or confirm the email |
| Signed in on one page but signed out on another | You mixed `localhost` and `127.0.0.1` | Always browse with `localhost` |
| `permission denied for table ...` (code `42501`) | Your new Supabase project does not expose tables to the API by default | Run the SQL below once in the SQL editor. Row Level Security still protects every row. |
| No admin links after promoting yourself | Stale page | Sign out and in again, and check the SQL used your exact UID |
| `pnpm install` fails with a lockfile error | Different pnpm major version | Use pnpm 9 (`corepack prepare pnpm@9.15.4 --activate`) |

Grant fix for `permission denied for table`:

```sql
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
```

Still stuck? Post in the cohort channel with: your OS, the exact command, and the full error text (never your keys).
