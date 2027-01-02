# Shell — host microfrontend

> [!STATS]
> - **Port** `3000`
> - **basePath** none (public site root)
> - **Owns** layout, rewrites, handbook, dashboard, search, PWA stubs

## Campuz360 in one minute

Campuz360 is a **vertical microfrontend** campus platform: seven independently deployable Next.js apps behind one Shell host. Composition uses **HTTP rewrites**, not Module Federation. One shared **Supabase** project provides Auth, Postgres, Storage, and RLS.

```mermaid
flowchart LR
  Browser --> Shell
  Shell -->|"/nexus/*"| Nexus
  Shell -->|"/flow/*"| Flow
  Shell -->|"/connect/*"| Connect
  Shell -->|"/sphere/*"| Sphere
  Shell -->|"/residence/*"| Residence
  Shell -->|"/pulse/*"| Pulse
  Shell --> Supabase
```

> [!IMPORTANT] Shell’s job
> Own the chrome and the URL space. Do **not** own domain tables (leave, housing, events, …).

## What Shell owns

| Concern | Location |
| --- | --- |
| Global layout, permission nav & footer | [`components/ShellLayout.tsx`](../components/ShellLayout.tsx), [`components/ShellFooter.tsx`](../components/ShellFooter.tsx) |
| Campus circuit loader on first paint, route changes, and in-page list actions | [`app/layout.tsx`](../app/layout.tsx), shared `CampusLoaderGate` in `@campuz360/ui` |
| Dashboard desk and metrics | [`app/page.tsx`](../app/page.tsx) |
| Handbook (Flowdown) | [`app/handbook/*`](../app/handbook), [`lib/handbook.ts`](../lib/handbook.ts) |
| Cross-module search UI | [`app/search/page.tsx`](../app/search/page.tsx) |
| Rewrites to remotes | [`next.config.ts`](../next.config.ts) |
| Favicon, 404, PWA manifest, offline page | [`app/favicon.ico`](../app/favicon.ico), [`public/icon.svg`](../public/icon.svg), [`app/not-found.tsx`](../app/not-found.tsx), [`app/manifest.ts`](../app/manifest.ts), [`public/offline.html`](../public/offline.html) |

## Public routes

| Path | Purpose |
| --- | --- |
| `/` | Dashboard — role-aware campus desk when signed in; sign-in hero when signed out |
| `/search?q=` | Search Sphere communities and Pulse events (when permitted) |
| `/handbook` | Handbook index |
| `/handbook/[slug]` | Individual handbook doc |

## How rewrites work

Shell proxies module prefixes to remote origins (local ports by default):

| Prefix | Env var | Default |
| --- | --- | --- |
| `/nexus` | `NEXUS_URL` | `http://localhost:3001` |
| `/flow` | `FLOW_URL` | `http://localhost:3002` |
| `/connect` | `CONNECT_URL` | `http://localhost:3003` |
| `/sphere` | `SPHERE_URL` | `http://localhost:3004` |
| `/residence` | `RESIDENCE_URL` | `http://localhost:3005` |
| `/pulse` | `PULSE_URL` | `http://localhost:3006` |

> [!TABS]
> #### Local
>
> `pnpm dev` starts all apps. Open Shell at `http://localhost:3000`.
>
> #### Production
>
> Deploy each app separately. Point Shell rewrite env vars at those URLs. Students use **their own** hosting accounts.

## Auth & permissions

- Sign-in UX lives in **Nexus** (`/nexus/login`).
- Shell reads the session via `@campuz360/auth/server` (`getUser`, `getUserPermissions`).
- Nav items come from `MODULES` in `@campuz360/contracts`, filtered by permission keys such as `nexus.access`, `flow.access`, …
- The Shell header keeps search available on mobile, marks the current sidebar item, and shows Sign in or Sign out with the session email.
- The notifications bell opens a popover with the latest five Connect notifications. Show all opens `/connect/notifications`.
- On desktop the sidebar can collapse to an icon rail. The choice is remembered in the browser, and the mobile layout still uses a full drawer.
- The signed-in dashboard greets the user by profile name, then shows role-aware metrics, a needs-attention list, latest announcements, upcoming events, and personal leave, housing, registration, and community cards. Approvers see the Flow queue; residence staff see open maintenance. Signed-out visitors see the hero. The sidebar repeats platform links and permitted modules. The footer shows brand, campus service tiles for permitted modules, and account actions: Sign in when signed out, Profile and Notifications when signed in.
- A branded campus-circuit loader covers first paint and in-app or cross-module navigation. Search, filter, sort, pagination, and confirm actions keep the current page visible under a dim overlay. Each remote mounts the same shared overlay from its root layout.
- Module pages enforce auth after sign-in.

> [!STEPS] Typical session
> 1. User opens Shell `/`
> 2. Signs in through Nexus
> 3. Cookies are available to apps under the same site
> 4. Shell filters sidebar + tiles by permissions
> 5. Clicks enter a module path; Shell rewrites to that MFE

## Handbook (this docs system)

Canonical platform docs live in repo [`docs/`](/handbook). Module self-docs live in each `apps/<mfe>/docs/`.

> [!NOTE] Lightweight layout & notification bell
> `/handbook` intentionally retains its lightweight layout (`app/handbook/layout.tsx`) without `ShellLayout` or the unread-notification query so static documentation stays fast and decoupled from session state. The notification bell appears on Home (`/`) and Search (`/search`) only.

```bash
pnpm handbook:sync   # copies platform + module docs into Shell content/
```

Browse in-app at `/handbook`. Handbook keeps its own lightweight layout and the same campus footer as the rest of Shell. On small screens the contents list collapses so the article comes first, and the current doc is marked. In-article links to handbook Markdown files such as `architecture.md` open the matching `/handbook/...` page.

## Dependencies

| Package | Use |
| --- | --- |
| `@campuz360/ui` | Layout primitives, buttons, cards |
| `@campuz360/auth` | Session + permissions |
| `@campuz360/contracts` | `MODULES` catalog |
| `@localix-ai/flowdown` | Handbook Markdown rendering |

## Workspace package imports

Cross-package imports in Shell must use the owning workspace package name and one of its declared public entry points (no wildcards, no `src/` subpaths, and no `../../../` traversal into `packages/*` or other `apps/*`):

| Package | Supported public entry points | Boundary |
| --- | --- | --- |
| `@campuz360/auth` | `@campuz360/auth` | Isomorphic env/URL helpers + `Permission` type |
| `@campuz360/auth` | `@campuz360/auth/server` | Server-only (`next/headers`) |
| `@campuz360/auth` | `@campuz360/auth/client` | Client-only (`'use client'`) |
| `@campuz360/auth` | `@campuz360/auth/middleware` | Next.js middleware session refresh |
| `@campuz360/ui` | `@campuz360/ui`, `@campuz360/ui/globals.css` | Shared UI components, hooks, styles |
| `@campuz360/contracts` | `@campuz360/contracts` | Shared schemas, `MODULES`, `PERMISSIONS` |
| `@campuz360/config` | `tsconfig.base.json`, `tsconfig.next.json`, `tailwind-preset.css` | Build/style config |

- **Allowed:** `import { getUser } from '@campuz360/auth/server'`, `import { shellUrl } from '@campuz360/auth'`, `import { Button } from '@campuz360/ui'`, `import { MODULES } from '@campuz360/contracts'`.
- **Disallowed:** `@campuz360/auth/src/server`, `@campuz360/ui/src/lib/cn`, `../../../packages/ui/src`, `../../nexus/lib/...`, or another app's `@/` alias.
- Keep `@/` strictly for app-local files within `apps/shell` (`apps/shell/tsconfig.json`).
- Guarded by [`lib/workspace-exports.test.ts`](../lib/workspace-exports.test.ts). Package-level `README.md` docs live with each owning package.

### Automated boundary enforcement (SHL-11)

- Run locally with `pnpm --filter @campuz360/shell test` (or `pnpm test`, which also runs automatically in `.github/workflows/ci.yml`).
- Implemented with the TypeScript AST in [`lib/import-boundaries.ts`](../lib/import-boundaries.ts) and verified by [`lib/import-boundaries.test.ts`](../lib/import-boundaries.test.ts) across all seven apps and four shared packages.
- Fails with file, line, violating specifier, and supported alternative for app-local imports going two or more directories up (`../../` or deeper), cross-app/package relative escapes, direct `apps/` or `packages/` imports, unknown `@campuz360/*` packages, and undeclared private subpaths (including `require()`, dynamic `import()`, and `vi.mock()`).
- Allows app-local `@/` aliases and short nearby relative imports (`./` and single `../`); use `@/` when an app-local relative import would traverse two or more parent directories (`../../` or deeper). Justified temporary exceptions belong in `IMPORT_BOUNDARY_EXCEPTIONS` in `lib/import-boundaries.ts` with a non-empty `reason`.

## Toast feedback

Shell mounts the shared toaster and listens for offline → online connection toasts. Durable notices still live in Connect; Shell does not replay inbox rows as toasts.

## Must not

> [!CAUTION] Boundaries
> - Do not create leave / community / housing / event tables in Shell
> - Do not import React pages from other apps
> - Do not put `service_role` or secrets in `NEXT_PUBLIC_*`

## Import alias (`@/`)

`apps/shell/tsconfig.json` maps `@/*` to `./*` (the `apps/shell/` app root).

- Use `@/` for app-local imports that would traverse two or more parent directories (`../../` or deeper):
  - `import { ShellLayout } from '@/components/ShellLayout';`
  - `import { readHandbookMarkdown } from '@/lib/handbook';`
- Keep short, nearby relative imports (`./` and single `../`) where clearer (for example `./handbook.css` and `../lib/shell-nav`).
- Never use `@/` to reach another app or bypass `@campuz360/*` workspace packages.
- Preserve existing server-only / client-only module boundaries when migrating imports.

## Mobile auth & API contract

Platform contract for future native clients (documentation only — no mobile app, API endpoints, or auth-provider changes):

- [Mobile auth & API contract](./mobile-auth-contract.md) — hybrid decision, session lifecycle, storage, suspension, web coexistence, and open decisions
- [Mobile API & RLS authorization matrix](./mobile-api-matrix.md) — direct vs server-side table/RPC matrix and verified RLS/config gaps
- [Mobile error & test-scenario contract](./mobile-error-contract.md) — stable error codes and scenario review matrix

## Related reading

- [Architecture](/handbook/architecture)
- [MFE boundaries](/handbook/boundaries)
- [Feature backlog map](/handbook/backlog)
- [Incremental data update and pagination contract](./incremental-pagination-contract.md)
- Sibling modules: [Nexus](/handbook/module-nexus), [Flow](/handbook/module-flow), [Connect](/handbook/module-connect)
