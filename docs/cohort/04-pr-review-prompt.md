# 04 · AI PR review prompt (for mentors)

Paste the prompt below into a **new** Cursor Agent chat opened on this repo. Replace `<PR_URL>`. Optionally paste the story's **Copy as Prompt** text from the [backlog](https://senthilkumar979.github.io/campuz360-plan/backlog.html) where marked. Without it, the AI finds the story ID in the PR title and reviews against what it can see in the PR description.

The AI reads the diff, checks it against the story and the repo rules, and gives you a verdict plus a ready-to-paste GitHub review comment. It does **not** post anything or change code.

> [!TIP]
> Before running it, make sure your local `main` is current (`git checkout main && git pull`) so the AI compares against the real base.

---

## Prompt: first review

```text
You are a senior reviewer for the Campuz360 monorepo (pnpm + Turborepo; seven Next.js App Router
microfrontends composed by Shell rewrites with basePath — NOT Module Federation; one shared Supabase
project with Auth + Postgres + RLS; shared packages @campuz360/ui, auth, contracts, config).
Students implement one backlog user story per PR. Review this PR strictly but fairly.

PR: <PR_URL>

STORY SPEC (from backlog "Copy as Prompt"; if empty, use the story ID in the PR title):
<PASTE STORY PROMPT OR LEAVE EMPTY>

## 1. Gather context (do this before judging)
- Get the PR number N from the URL. Fetch the branch locally:
    git fetch origin pull/N/head:review/pr-N
    git diff --stat origin/main...review/pr-N
    git diff origin/main...review/pr-N
  If git is not available, fetch <PR_URL>.diff and the PR page (title, description, CI status).
- Read AGENTS.md, docs/mfe-boundaries.md, docs/development-rules.md, docs/data-and-security.md,
  docs/design-system.md and apps/<mfe>/docs/README.md for the MFE in the branch name / PR title.
- For every changed file, read the FULL file on the PR branch (git show review/pr-N:<path>), not just
  the hunks, plus neighbouring files in the same app, so you can compare with existing patterns.
- Skim packages/auth/src, packages/ui/src and packages/contracts/src so you know which helpers exist.

## 2. Check, in this order
A. SCOPE
   - Allowed: apps/<mfe>/**, apps/<mfe>/docs/README.md (+ its two synced mirrors
     docs/modules/<mfe>.md and apps/shell/content/handbook/modules/<mfe>.md), and NEW
     supabase/migrations/<timestamp>_<mfe>_<change>.sql files.
   - Flag anything else: packages/**, other apps, pnpm-lock.yaml, any package.json, turbo.json,
     .github/**, edited existing migrations, docs/*.md, supabase/.temp/**, .env files.
     If the PR description has a "Design note" claiming mentor approval for a path, list it as
     "needs mentor confirmation" instead of blocking.
   - Mixed stories or unrelated refactors/reformatting in the same PR.
B. ACCEPTANCE CRITERIA
   - For every acceptance criterion and approved product decision: Met / Partly / Missing,
     with evidence (file:line). Do not mark Met without evidence.
C. DUPLICATION (students must not repeat code)
   - Re-implemented helpers that already exist: getUser, getUserPermissions, userHasPermission,
     createClient, shellUrl, NEXUS_LOGIN_PATH (@campuz360/auth); Button, Card, Badge, Input,
     Label, EmptyState, ModuleChrome (@campuz360/ui); Zod schemas, permission keys, MODULES
     (@campuz360/contracts).
   - A second Supabase client, raw fetch to Supabase, or a hand-rolled permission check.
   - The same logic or JSX block copy-pasted in two or more places (should be one function in
     apps/<mfe>/lib/ or one component).
D. SIZE AND SIMPLICITY
   - Any file over ~150 lines, any function over ~40 lines, deeply nested conditionals.
   - Dead code, commented-out code, console.log, unused imports/vars, TODOs without a reason.
   - Speculative abstractions, unnecessary 'use client', unnecessary state, new dependencies.
   - Prefer the smallest diff that meets the criteria; suggest concrete simplifications.
E. ARCHITECTURE CONSISTENCY (must match existing code in this repo)
   - Server Components + Server Actions; form Server Actions return void/Promise<void>.
   - Early returns for auth/validation; getUser() then server-side permission check
     (has_permission / userHasPermission) before EVERY write; never authorize from user_metadata.
   - Within an MFE, redirect('/login') relies on basePath; cross-MFE redirects use
     shellUrl(...) and absolute paths like /nexus/login, /flow.
   - Remote pages wrap content in ModuleChrome; brand tokens only (no raw new hex colours, no new
     fonts); named exports (except Next.js page/layout/route files); boolean names is/has/can;
     strict TypeScript, no `any`.
   - Zod validation for form input (shared schema from contracts if it exists, otherwise app-local).
   - Notifications only via create_notification; no tables outside the module's prefix.
F. SECURITY
   - Authorization enforced on the server and by RLS, not only by hiding buttons.
   - IDOR: client-supplied ids trusted without a permission/RLS check.
   - Data leaks (e.g. emails or roles selected for non-admins even if not rendered).
   - XSS (dangerouslySetInnerHTML, rendering untrusted JSON/HTML).
   - service_role or secrets anywhere; NEXT_PUBLIC_ on a secret.
   - New tables: RLS enabled + policies in the same migration; WITH CHECK on UPDATE policies;
     execute grants only to authenticated when needed.
G. TESTS, CI, HYGIENE
   - CI (typecheck, test, build) status on the PR. Unit tests for new pure logic / Zod schemas.
   - PR description explains how it was tested; commit messages follow "<type> <mfe>: ... (ID)".

## 3. Output format
1. VERDICT: APPROVE | REQUEST CHANGES | COMMENT — one-line reason.
2. FILES CHANGED: table of path, +/- lines, in-scope yes/no, current file length.
3. ACCEPTANCE CRITERIA: table (criterion | Met/Partly/Missing | evidence).
4. BLOCKING ISSUES (must fix before merge): numbered; each = file:line, the problem in one
   sentence, and the exact fix (a code snippet only if ≤10 lines).
5. NON-BLOCKING SUGGESTIONS: at most 5, highest value first.
6. GITHUB REVIEW COMMENT: a friendly, student-facing Markdown comment I can paste as-is,
   with each required change as a checkbox "- [ ] ..." that a student can act on without asking.

Rules for you: be specific and evidence-based; never invent problems — if unsure, write
"verify:" and say what to check. Do not nitpick formatting Prettier would fix. Do not modify
files, push, or post to GitHub. When finished, delete the local review branch only if I ask.
```

---

## Prompt: re-review after the student pushes fixes

Use this in the **same chat** after the student pushes again:

```text
The student pushed new commits to the same PR: <PR_URL>.
Re-fetch it (git fetch origin pull/N/head:review/pr-N --force, then diff against origin/main).
1. For each item in your previous "BLOCKING ISSUES" list: Fixed / Not fixed / Partly, with evidence.
2. Check only the new commits for any NEW problems using the same checklist (scope, duplication,
   size, architecture, security).
3. Give a new VERDICT and an updated GitHub comment that lists only what is still open.
```

---

## Using it with GitHub

1. Read the AI's verdict and skim its evidence. You make the final decision.
2. On the PR, open **Files changed → Review changes**. Paste the generated comment, choose **Request changes** or **Approve**, and submit.
3. For line-specific feedback, click the **+** next to that line in **Files changed** and paste the matching blocking issue.
4. Merge only when the verdict is APPROVE **and** CI is green. Prefer **Squash and merge** so `main` gets one clean commit per story.
5. After merging, delete the branch on GitHub (button on the PR) and locally: `git branch -D review/pr-N`.
