# `@campuz360/auth`

Shared Supabase Auth, session, permission, and cross-MFE URL helpers for Campuz360.

## Supported public import paths

| Import path | Boundary | Exports |
| --- | --- | --- |
| `@campuz360/auth` | Isomorphic (safe in server & client) | `hasSupabaseEnv`, `getSupabaseEnv`, `shellUrl`, `NEXUS_LOGIN_PATH`, `NEXUS_HOME_PATH`, `type Permission` |
| `@campuz360/auth/server` | Server-only (`next/headers`) | `createClient`, `getUser`, `getUserPermissions`, `userHasPermission`, `hasSupabaseEnv` |
| `@campuz360/auth/client` | Client-only (`'use client'`) | `createClient` |
| `@campuz360/auth/middleware` | Next.js Middleware | `updateSession` |

## Usage

```ts
// Server Component / Server Action
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';

// Client Component
import { createClient } from '@campuz360/auth/client';

// middleware.ts
import { updateSession } from '@campuz360/auth/middleware';

// Isomorphic URL / env helpers
import { shellUrl, NEXUS_LOGIN_PATH, hasSupabaseEnv } from '@campuz360/auth';
```

## Boundaries and disallowed imports

- Do **not** import internal files directly (e.g., `@campuz360/auth/src/server`, `@campuz360/auth/src/env`, or `../../packages/auth/src/...`).
- Do **not** import `@campuz360/auth/server` from Client Components; it imports `next/headers`.
- Do **not** re-export server-only helpers from the root entry point (`@campuz360/auth`).
- Do **not** add or expose `service_role` keys here; helpers use the public anon/publishable key only.
- Package exports are intentionally explicit with no wildcards (see `package.json`).
