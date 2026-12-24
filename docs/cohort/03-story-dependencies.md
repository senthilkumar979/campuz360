# 03 · Story dependencies: who can start now, who waits

This page tells mentors and students which Phase 1 stories (Shell + Nexus) can run **in parallel** and which must **wait** for another story to merge first. It is based on the backlog dependency lists **and** on which files each story actually edits in the code today. Two stories that edit the same lines conflict even if the backlog does not say they depend on each other.

## Legend

| Mark | Meaning | What the student does |
| --- | --- | --- |
| 🟢 **Start now** | No blocking dependency | Branch from `main` and build |
| 🟡 **Start now, merge after X** | Can build most of it now, but shares files or a pattern with X | Build now; before opening the PR, `git pull` the merged X and adapt |
| 🔴 **Wait for X** | Needs X's code to exist | Prepare (read code, ask the AI for a plan without edits, review X's PR); start coding after X merges |
| ⚠️ **Mentor approval** | Needs a path outside `apps/<mfe>/` | Mentor confirms the exact path before coding |

---

## Summary: three waves

```mermaid
flowchart LR
  subgraph W1["Wave 1 · start day 1"]
    N01[NEX-01 auth errors]
    N04[NEX-04 avatar]
    N06[NEX-06 unsuspend]
    N07[NEX-07 directory paging]
    N09[NEX-09 org hierarchy]
    N10[NEX-10 admin runbook]
    N11[NEX-11 audit readable]
    S01[SHL-01 PWA]
    S02[SHL-02 search badge]
    S03[SHL-03 mobile search]
    S04[SHL-04 approvals tile]
    S05[SHL-05 search auth]
    S06[SHL-06 start scripts]
    S07[SHL-07 handbook chrome]
    S08[SHL-08 smoke e2e]
  end
  subgraph W2["Wave 2"]
    N02[NEX-02 reset page]
    N08[NEX-08 roles in directory]
    N03[NEX-03 suspended gate]
  end
  subgraph W3["Wave 3"]
    N05[NEX-05 revoke role]
    N12[NEX-12 auth tests]
  end
  N01 --> N02
  N01 -.pattern.-> N04
  N07 --> N08 --> N05
  N06 --> N03
  N03 --> N12
  S08 --> N12
```

| Wave | Stories | Count |
| --- | --- | --- |
| **Wave 1** (start immediately) | NEX-01, NEX-04, NEX-06, NEX-07, NEX-09, NEX-10, NEX-11, SHL-01, SHL-02, SHL-03, SHL-04, SHL-05, SHL-06, SHL-07, SHL-08 | 15 |
| **Wave 2** (after one Wave 1 merge) | NEX-02 (after NEX-01), NEX-08 (after NEX-07), NEX-03 (after NEX-06) | 3 |
| **Wave 3** (after a Wave 2 merge) | NEX-05 (after NEX-08), NEX-12 (after NEX-03 and SHL-08) | 2 |

**Merge first, because they unblock others:** NEX-01, NEX-07, NEX-06, SHL-08. Give these to confident students and review them first.

**Good first stories for less experienced students:** NEX-10 (docs), SHL-06 (two script lines), SHL-07 (docs plus small copy), SHL-02, SHL-03, NEX-11.

---

## Nexus stories

| Story | Status | Waits for | Shares files with | Notes |
| --- | --- | --- | --- | --- |
| **NEX-01** Auth errors | 🟢 Start now | none | NEX-02 (`login/page.tsx`, `actions.ts`), NEX-04 (`actions.ts`) | **Pattern-setter:** defines how a `void` Server Action shows errors (for example a `?error=` search param). Merge early. |
| **NEX-02** Reset journey | 🟡 Start now, merge after **NEX-01** | NEX-01 | NEX-01 (`resetPasswordAction`, login page) | Can build the new `app/reset/page.tsx` right away. Each tester adds `http://localhost:3000/nexus/reset` to their own Supabase redirect URLs. |
| **NEX-03** Suspended gate | 🔴 Wait for **NEX-06** · ⚠️ | NEX-06; ideally after NEX-07 and NEX-08 | almost every Nexus page if done per page | The full story asks for a shared guard in `packages/auth` used by **all** MFEs. That is shared work, outside a module story. **Recommendation:** split it. **NEX-03a** (student): gate Nexus centrally (Nexus `middleware.ts` or layout) plus a `/nexus/suspended` page. **NEX-03b** (mentor-led, later): shared helper in `@campuz360/auth` adopted by the other apps. A central gate avoids conflicts with the directory stories. |
| **NEX-04** Avatar | 🟡 Start now, follow NEX-01's pattern | NEX-01 (pattern only) | `actions.ts` | May need a **new** migration `*_nexus_avatar_delete_policy.sql` only if replacing an avatar fails under current policies (approved decision: prefer upsert). Put the new action in `app/profile/actions.ts` to avoid `actions.ts` conflicts. |
| **NEX-05** Revoke role | 🔴 Wait for **NEX-08** | NEX-08 (role list UI to put the button in) | directory files | Must block revoking the last `platform_admin`. Confirmation dialog for every revoke. |
| **NEX-06** Unsuspend | 🟢 Start now | none | `directory/page.tsx` (the Suspend button area) | Small. Merge quickly, **before** NEX-07 restructures the directory page. |
| **NEX-07** Directory paging/search | 🟢 Start now | none | `directory/page.tsx` (rewrites the query) | Head of the directory chain (07 → 08 → 05). Suggest extracting the user card into its own component so 08 and 05 edit smaller files. |
| **NEX-08** Roles in directory | 🔴 Wait for **NEX-07** | NEX-07 | directory files | Backlog lists 05 ↔ 08 and 07 ↔ 08 as mutual dependencies. The workable order is **07 → 08 → 05**. |
| **NEX-09** Org hierarchy | 🟢 Start now | none | none (only `admin/orgs/page.tsx`) | Fully independent. |
| **NEX-10** Admin bootstrap doc | 🟢 Start now · ⚠️ | none | none | Edit `apps/nexus/docs/README.md`, run `pnpm handbook:sync`, commit **only** `docs/modules/nexus.md` and `apps/shell/content/handbook/modules/nexus.md`. A pointer in the root `README.md` needs mentor approval. |
| **NEX-11** Readable audit | 🟢 Start now | none | none (only `admin/audit/page.tsx`) | Render unknown action names generically so `role.revoke` and `user.unsuspend` work later without changes. |
| **NEX-12** Auth/admin tests | 🔴 Wait for **NEX-03** and **SHL-08** · ⚠️ | NEX-03, SHL-08, test users | `e2e/` | Use a **new** file `e2e/nexus-auth.spec.ts` (not `smoke.spec.ts`) to avoid conflicting with SHL-08. Mentor provides non-production test users and credentials through env vars, never committed. |

## Shell stories

| Story | Status | Waits for | Shares files with | Notes |
| --- | --- | --- | --- | --- |
| **SHL-01** PWA | 🟢 Start now | none | `app/layout.tsx` (only story touching it) | Never cache `/nexus/*` or other authenticated HTML. Test with `pnpm build` and `start`, because service workers behave differently in dev. |
| **SHL-02** Search unread badge | 🟢 Start now | none | `app/search/page.tsx` (with SHL-05), `app/page.tsx` if the home query moves into a helper (with SHL-04) | Put the count query in `apps/shell/lib/unread-count.ts` and use it in both pages. Whoever merges second pulls `main` and resolves a small conflict. |
| **SHL-03** Mobile search | 🟢 Start now | none | `components/ShellLayout.tsx` (only story touching it) | The backlog lists SHL-05 as a dependency, but there is no code overlap, so it can run in parallel. |
| **SHL-04** Pending approvals tile | 🟢 Start now | none | `app/page.tsx` (with SHL-02) | Read, but do not edit, `apps/flow/app/tasks/page.tsx` to match its count query exactly. |
| **SHL-05** Search requires login | 🟢 Start now | none | `app/search/page.tsx` (with SHL-02) | Use `shellUrl(NEXUS_LOGIN_PATH)` from `@campuz360/auth`. The suspended-user redirect comes later with NEX-03b. |
| **SHL-06** Start scripts | 🟢 Start now · ⚠️ | none | `apps/shell/package.json`, `apps/nexus/package.json` | Touches two apps and two `package.json` files (script lines only, no dependencies). Mentor approves. Tiny story. |
| **SHL-07** Handbook chrome | 🟢 Start now | none | none | Approved decision: **keep** the lightweight layout and document the difference. The backlog dependency on SHL-02 only applies to the other option. |
| **SHL-08** Smoke E2E | 🟢 Start now · ⚠️ | none | `e2e/smoke.spec.ts`, root `README.md` | Outside `apps/shell`, so the mentor names these paths. Merge before NEX-12. No credentials needed. |

---

## File conflict hotspots

These files are edited by several stories. Coordinate on them, or use the suggested split:

| File | Stories | How to avoid pain |
| --- | --- | --- |
| `apps/nexus/app/actions.ts` (129 lines already) | NEX-01, 02, 04, 05, 06 | New actions go in a route-level file (`app/profile/actions.ts`, `app/directory/actions.ts`, `app/reset/actions.ts`). Do not move existing actions. |
| `apps/nexus/app/directory/page.tsx` | NEX-05, 06, 07, 08 (and 03 if done per page) | Strict order: 06 merges fast, then 07, 08, 05. Extract the user card component in NEX-07. |
| `apps/nexus/app/login/page.tsx` | NEX-01, 02 | NEX-02 merges after NEX-01 |
| `apps/shell/app/search/page.tsx` | SHL-02, SHL-05 | Different lines; second to merge resolves a small conflict |
| `apps/shell/app/page.tsx` | SHL-04, SHL-02 (if the helper replaces the home query) | Each extracts its own query into `apps/shell/lib/` |
| `e2e/*` | SHL-08, NEX-12 | Separate spec files |

---

## Backlog dependency cycles, resolved

The backlog's dependency lists contain three loops. Use this order:

| Backlog says | Decision | Why |
| --- | --- | --- |
| NEX-03 ↔ NEX-06 | **06 → 03** | Unsuspend is a small action that is testable on its own. NEX-03's test "access returns after unsuspend" needs NEX-06. |
| NEX-05 ↔ NEX-08 | **08 → 05** | Revoke buttons live inside the role list that NEX-08 creates |
| NEX-07 ↔ NEX-08 | **07 → 08** | NEX-07 rewrites the directory query and page structure. NEX-08 adds the role join on top. |

---

## Mentor decisions before assigning

1. **NEX-03:** approve the split into NEX-03a (Nexus-only) and NEX-03b (shared `@campuz360/auth` guard, mentor-led), or keep it as one mentor-led story.
2. **Outside-folder paths:** confirm `e2e/` and the root `README.md` for SHL-08, `e2e/nexus-auth.spec.ts` for NEX-12, `apps/nexus/package.json` for SHL-06, and the root `README.md` pointer for NEX-10.
3. **NEX-12 test users:** decide how non-production admin, non-admin, and suspended test accounts are created, and which env var names hold their credentials.
4. **More students than stories?** With 15 Wave 1 stories, pair students on the bigger ones (NEX-07, NEX-03, NEX-04, SHL-01) rather than splitting tiny ones.

---

## Later phases (preview, to be refined)

When we move to Flow, Connect, Sphere, Residence, and Pulse, the same rules apply. Each module has six or seven stories, and the backlog lists no cross-story dependencies for them. Code overlap still matters:

- **`xxx-01` "Show … errors"** in each module (FLW-01, CON-01, SPH-01, RES-01, PLS-01) is the module's **pattern-setter**, like NEX-01. Merge it first.
- **"Mobile and theme pass"** (FLW-07, CON-06, SPH-06, RES-06, PLS-06) touches every page in the module. Do it **last** in that module.
- **Notification stories** (FLW-03, RES-05) call Connect's existing `create_notification` RPC. They do **not** wait for Connect stories.
- Stories that add a migration (for example FLW-02, FLW-04, CON-02, SPH-04, RES-03, RES-04, PLS-05) each create their **own new** migration file. Never edit a classmate's migration.

We will publish a detailed table like the one above for each module before that phase starts.
