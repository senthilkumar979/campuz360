# 02 · How to work on a user story

This guide covers the full loop: pick a story, branch, build it with AI, open a pull request (PR), fix review comments, and get merged. Finish [01 · Setup and run](./01-setup-and-run.md) first.

**Phase 1 scope: Shell and Nexus stories only** (`SHL-01` to `SHL-08`, `NEX-01` to `NEX-12`). We move to Flow, Connect, Sphere, Residence, and Pulse after these are merged.

- Backlog with full story specs: <https://senthilkumar979.github.io/campuz360-plan/backlog.html>
- Which stories can start now and which must wait: [03 · Story dependencies](./03-story-dependencies.md)

---

## Turborepo and pnpm in 2 minutes

The repo is a **monorepo**: many projects in one Git repository.

```text
campuz360/
├── apps/            ← 7 Next.js apps (you work in ONE of these per story)
│   ├── shell/  nexus/  flow/  connect/  sphere/  residence/  pulse/
├── packages/        ← shared code used by every app (do NOT edit in a story)
│   ├── ui/  auth/  contracts/  config/
├── supabase/migrations/   ← database schema (add NEW files only)
├── docs/            ← handbook
├── package.json     ← root scripts (pnpm dev, pnpm build, …)
├── pnpm-workspace.yaml    ← tells pnpm that apps/* and packages/* are workspace packages
└── turbo.json       ← tells Turborepo how tasks depend on each other
```

**pnpm workspaces** link the projects together. When `apps/nexus/package.json` says `"@campuz360/ui": "workspace:*"`, pnpm points it at the local `packages/ui` folder instead of downloading from npm. One `pnpm install` at the root installs everything.

**Turborepo (`turbo`)** runs a script (`dev`, `build`, `typecheck`, `test`) in every package at once, in the right order, and caches the results:

| `turbo.json` task | Meaning |
| --- | --- |
| `build` with `dependsOn: ["^build"]` | Build a package's dependencies first, then the package. Results are cached in `.turbo/`, so unchanged packages are skipped next time. |
| `dev` with `persistent: true`, `cache: false` | Long-running dev servers, never cached |
| `typecheck`, `test`, `lint` | Run in every package that has that script |

Useful commands:

```bash
pnpm typecheck                                   # TypeScript check across all packages
pnpm test                                        # unit tests across all packages
pnpm build                                       # production build of everything (what CI runs)
pnpm exec turbo run build --filter=@campuz360/nexus   # build just Nexus (+ the packages it uses)
pnpm --filter @campuz360/nexus dev               # run just one app
```

**Why this matters to you:** a change inside `packages/*` affects all seven apps and every team at once. That is why stories stay inside one `apps/<mfe>/` folder.

---

## The rules for every story

1. **One story → one branch → one PR → one app folder.**
2. You may change:
   - files inside `apps/<your-mfe>/`
   - `apps/<your-mfe>/docs/README.md` if your change makes the module docs wrong
   - a **new** file `supabase/migrations/<timestamp>_<mfe>_<change>.sql`, only if the story needs SQL
3. You may **not** change, unless the mentor names that exact path for your story: `packages/**`, other `apps/*`, `pnpm-lock.yaml`, root `package.json`, `turbo.json`, `.github/**`, existing migrations, `docs/*.md`, `docs/modules/**`, or `apps/shell/content/handbook/**`.
4. No new npm packages.
5. Keep files short (under about 150 lines). Reuse existing helpers. Do not copy-paste code.
6. Never commit `.env.local`, keys, or anything under `supabase/.temp/`.

Some stories need a path outside the app folder (for example `e2e/` for the test stories). The mentor approves those. See the notes column in [03 · Story dependencies](./03-story-dependencies.md).

---

## Step 1 · Pick a story

1. Open [03 · Story dependencies](./03-story-dependencies.md). Choose a story marked **🟢 Start now**, unless the mentor assigned you one.
2. Tell the mentor which story you want. The mentor records it in the tracking sheet so two people never take the same story.
3. Open the story in the [backlog](https://senthilkumar979.github.io/campuz360-plan/backlog.html). Read the **acceptance criteria** and **approved product decisions** carefully. Your PR is reviewed against them.
4. Read the module handbook: `apps/shell/docs/README.md` or `apps/nexus/docs/README.md`.

If your story is **🟡 or 🔴**, you may still prepare: read the code, ask the AI for a plan (no edits), and review your classmates' PRs. Start coding when the story you depend on is merged.

---

## Step 2 · Create your branch

Always branch from the **latest** `main`:

```bash
git checkout main
git pull origin main
git checkout -b <mfe>/<story-id>-<short-description>
```

Branch name examples (lowercase, hyphens, no spaces):

```bash
git checkout -b nexus/nex-01-auth-errors
git checkout -b nexus/nex-07-directory-pagination
git checkout -b shell/shl-03-mobile-search
```

Check you are on your branch:

```bash
git branch --show-current
```

---

## Step 3 · Build the story with AI (Copy as Prompt)

Each story in the backlog has a **Copy as Prompt** button. It copies the full spec (outcome, journey, acceptance criteria, technical notes, security, tests, and approved decisions) as a ready-made prompt.

1. In the backlog, select your story and click **Copy as Prompt**.
2. In Cursor, open a **new Agent chat** (one chat per story).
3. Paste the **scope header** below first, fill in `<mfe>` and `<STORY-ID>`, then paste the copied story under it.
4. The AI must answer with a **plan and file list first**. Read it. If it lists any file outside your allowed folder, tell it no. Then reply "OK, implement".

**Scope header (paste this before the story):**

```text
You are working in the Campuz360 monorepo. I own apps/<mfe> only. Story: <STORY-ID>.

Before writing any code:
1. Read AGENTS.md, docs/mfe-boundaries.md, docs/development-rules.md and apps/<mfe>/docs/README.md.
2. Read every existing file this story touches, plus the shared helpers in packages/auth/src,
   packages/ui/src and packages/contracts/src that you could reuse.
3. Reply with: (a) a short plan, (b) the exact list of files you will create or change,
   (c) which existing helpers/components you will reuse. Then STOP and wait for my OK.

Rules while implementing:
- Only change files inside apps/<mfe>/. A NEW supabase/migrations/<timestamp>_<mfe>_<change>.sql
  is allowed only if this story needs SQL (with RLS in the same file).
- Do NOT edit packages/*, other apps, pnpm-lock.yaml, any package.json, turbo.json, .github,
  existing migrations or generated docs. If you believe you must, stop and explain why.
- Do NOT add npm packages.
- Reuse @campuz360/ui, @campuz360/auth (getUser, getUserPermissions, userHasPermission,
  createClient, shellUrl) and @campuz360/contracts. Never write a second Supabase client.
- No duplicated code: if logic is needed twice, write one function in apps/<mfe>/lib/.
- Keep every file under ~150 lines. If app/actions.ts would grow past that, put the new
  Server Actions in an actions.ts next to the route (e.g. app/directory/actions.ts);
  do not move existing actions.
- Server Components + Server Actions. Form actions return void. Check getUser() and the
  permission on the server for every write. Never authorize from user_metadata.
- Use brand tokens and @campuz360/ui components; no new colours or fonts.
- Smallest diff that meets every acceptance criterion. No drive-by refactors or reformatting.
- When done: run pnpm typecheck and pnpm test, then list files changed and give me
  step-by-step manual test instructions for every acceptance criterion.

The story:
<PASTE THE "Copy as Prompt" TEXT HERE>
```

> [!TIP]
> You are responsible for the code, not the AI. Read every change it makes. You must be able to explain your PR in stand-up without opening the chat.

---

## Step 4 · Test it yourself

1. Run the apps your story needs (see [01 · Setup](./01-setup-and-run.md#step-7--install-dependencies-and-run)).
2. Walk through **every acceptance criterion** in the browser, as an admin **and** as a normal user.
3. Try the unhappy paths: wrong input, a signed-out user, a user without permission.
4. Run the same checks CI runs:

```bash
pnpm typecheck
pnpm test
pnpm build
```

All three must pass. CI runs them on every PR and the PR cannot merge if they fail.

---

## Step 5 · Check your diff before committing

```bash
git status
git diff --stat
```

Every changed file must be inside your allowed folder. If something else changed:

```bash
git restore <file>                 # undo an unwanted change to a tracked file
git restore supabase/.temp         # if the Supabase CLI touched it
```

**Self-review prompt.** Paste this in your Cursor chat before you commit:

```text
Review my uncommitted changes (git diff) for story <STORY-ID> against the story I gave you.
Check: 1) every acceptance criterion is met — list each with Met/Missing,
2) any file outside apps/<mfe>/ was changed, 3) duplicated code or a helper that already exists
in packages/auth, packages/ui or packages/contracts, 4) files over 150 lines,
5) missing server-side permission checks, 6) leftover console.log, commented code or unused imports.
Do not change code yet; just list the problems.
```

Fix the real problems, then continue.

---

## Step 6 · Commit and push

Stage only your folder. Never use `git add .` blindly:

```bash
git add apps/nexus                     # or apps/shell
# git add supabase/migrations/<your new file>.sql   (only if your story added one)
git status                             # double-check what is staged
git commit -m "feat nexus: show sign-in and sign-up errors (NEX-01)"
git push -u origin nexus/nex-01-auth-errors
```

Commit message format: `<type> <mfe>: <what and why, imperative> (<STORY-ID>)`

| Type | When |
| --- | --- |
| `feat` | new behaviour |
| `fix` | bug fix |
| `test` | tests only |
| `docs` | documentation only |
| `refactor` | no behaviour change (avoid in stories unless needed) |

Small, frequent commits are fine. After the first push, later pushes are just `git push`.

---

## Step 7 · Open the pull request

**On GitHub (website):** after you push, GitHub shows **"Compare & pull request"**. Click it, or go to *Pull requests → New pull request*, set **base: `main`** and **compare: your branch**.

**Or with the GitHub CLI:**

```bash
gh pr create --base main --title "NEX-01: Show authentication errors on sign-in, sign-up and reset" --body-file pr.md
```

**PR title:** `<STORY-ID>: <story title>`

**PR description (copy this template):**

```markdown
## Story
<STORY-ID> — <title>
Backlog: https://senthilkumar979.github.io/campuz360-plan/backlog.html

## What changed
- <one line per meaningful change>

## Acceptance criteria
- [x] <criterion 1> — how I verified it
- [x] <criterion 2> — how I verified it

## How to test
1. Sign in as <admin / normal user>
2. Go to <URL>
3. Expect <result>

## Screenshots
<before / after for UI changes>

## Checklist
- [ ] Only files in apps/<mfe>/ (plus approved paths) changed
- [ ] No new npm packages, no lockfile change
- [ ] pnpm typecheck, pnpm test, pnpm build pass
- [ ] Server-side permission checks for every write
- [ ] No secrets, no .env.local, no supabase/.temp changes

## Design note (only if the mentor approved a shared/outside-folder change)
<which path, why it was needed>
```

Then post the PR link in the cohort channel and tell the mentor.

---

## Step 8 · Review, fix, and merge

1. The mentor (or Senthil sir) reviews the PR.
2. If changes are requested, comments appear on the PR. **Do not open a new PR.** Fix the comments on the **same branch**:

   ```bash
   git checkout nexus/nex-01-auth-errors
   # make the fixes
   pnpm typecheck && pnpm test
   git add apps/nexus
   git commit -m "fix nexus: address review comments (NEX-01)"
   git push
   ```

   The PR updates automatically. Reply to each comment ("Fixed in <commit>"), then ask for a re-review.
3. When everything is approved and CI is green, the **mentor merges**. Students do not merge their own PRs.

---

## Keeping your branch up to date (and fixing conflicts)

If `main` moved while you worked, or GitHub says *"This branch has conflicts"*:

```bash
git checkout main
git pull origin main
git checkout <your-branch>
git merge main
```

If Git reports conflicts:

1. Open each conflicted file. Cursor highlights `<<<<<<<`, `=======`, `>>>>>>>`.
2. Keep **both** changes where they make sense: yours and the one already on `main`. Delete the markers.
3. Run `pnpm typecheck` and test again.
4. Finish:

   ```bash
   git add <fixed files>
   git commit           # completes the merge
   git push
   ```

> [!CAUTION]
> Do **not** use `git push --force`, `git rebase` on a shared branch, or `git reset --hard` unless the mentor tells you to. Never push directly to `main`.

---

## After your PR is merged

```bash
git checkout main
git pull origin main
git branch -d nexus/nex-01-auth-errors     # delete your local branch
```

Then pick your next story and start again from Step 1.

---

## Phase 1 story catalog: what you will build

Full details are in the backlog. "Main files" is where the work happens today.

### Nexus (`apps/nexus`)

| Story | What you will build | Main files |
| --- | --- | --- |
| NEX-01 | Visible, safe error messages when sign-in, sign-up, or reset fails (currently they fail silently). This sets the **form feedback pattern** other stories reuse. | `app/login/page.tsx`, `app/actions.ts` |
| NEX-02 | A new `/nexus/reset` page where a user sets a new password from the email link, including the expired-link state | new `app/reset/page.tsx`, `resetPasswordAction` |
| NEX-03 | A suspended user is blocked everywhere in Nexus and sees a `/nexus/suspended` page with sign-out | Nexus layout or middleware, new `app/suspended/page.tsx` |
| NEX-04 | Avatar upload on My Profile (JPEG/PNG/WebP, 5 MB max, private bucket, signed URL) | `app/profile/page.tsx`, new avatar action |
| NEX-05 | A **Revoke** button for each role a user holds in Directory, with confirmation and a `role.revoke` audit entry | `app/directory/*` |
| NEX-06 | An **Unsuspend** button for suspended users in Directory, with a `user.unsuspend` audit entry | `app/directory/*`, new action |
| NEX-07 | Directory pagination (20 per page, previous/next), debounced name search, email search for admins only, and email never sent to non-admins | `app/directory/page.tsx` |
| NEX-08 | Directory shows each user's roles and scope (admins only) | `app/directory/*` |
| NEX-09 | Org units with an optional parent, a simple tree, member list, remove member, and a friendly duplicate-member error | `app/admin/orgs/page.tsx` |
| NEX-10 | Documentation: a safe, repeatable runbook to promote the first platform admin | `apps/nexus/docs/README.md` |
| NEX-11 | Audit log shows names instead of UUIDs, readable metadata, and safe rendering | `app/admin/audit/page.tsx` |
| NEX-12 | Playwright tests for signed-out redirect, non-admin blocked from admin pages, and suspended user | new `e2e/nexus-auth.spec.ts` (mentor-approved path) |

### Shell (`apps/shell`)

| Story | What you will build | Main files |
| --- | --- | --- |
| SHL-01 | Register a service worker so the app is installable and shows `offline.html` when offline, without caching logged-in pages | new `public/sw.js`, a small registration component, `app/layout.tsx` |
| SHL-02 | The bell badge on `/search` shows the real unread count (it is hardcoded to 0 today) | `app/search/page.tsx`, a new `lib/` helper |
| SHL-03 | A search box that is visible on mobile screens | `components/ShellLayout.tsx` |
| SHL-04 | The "Pending approvals" tile appears only for users with `flow.leave.approve` or `flow.admin`, with a count matching `/flow/tasks` | `app/page.tsx` |
| SHL-05 | `/search` requires login (redirect with `shellUrl(NEXUS_LOGIN_PATH)`) and still respects Sphere and Pulse permissions | `app/search/page.tsx` |
| SHL-06 | `pnpm start` for Shell and Nexus answers on both `localhost` and `127.0.0.1` | `apps/shell/package.json`, `apps/nexus/package.json` (mentor-approved) |
| SHL-07 | Keep the handbook's lightweight layout and document that the bell appears only on home and Search (approved decision) | `app/handbook/page.tsx` intro, `apps/shell/docs/README.md` |
| SHL-08 | Playwright smoke tests: home hero, signed-out `/nexus` redirect, handbook index, plus instructions for running them | `e2e/smoke.spec.ts`, README section (mentor-approved) |

---

## Git cheat sheet

| I want to… | Command |
| --- | --- |
| See which branch I am on | `git branch --show-current` |
| See what I changed | `git status`, `git diff` |
| Get the latest `main` | `git checkout main && git pull origin main` |
| Start a story | `git checkout -b <mfe>/<story-id>-<desc>` |
| Save work | `git add apps/<mfe> && git commit -m "..."` |
| Upload work | `git push` (first time: `git push -u origin <branch>`) |
| Bring `main` into my branch | `git merge main` (after pulling `main`) |
| Undo changes to one file | `git restore <file>` |
| Unstage a file | `git restore --staged <file>` |
| Park unfinished work | `git stash`, later `git stash pop` |
