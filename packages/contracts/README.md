# `@campuz360/contracts`

Shared isomorphic module catalog, permission keys, role keys, and Zod validation schemas.

## Supported public import paths

| Import path | Boundary | Exports |
| --- | --- | --- |
| `@campuz360/contracts` | Isomorphic (safe in server, client, and packages) | Everything re-exported from `src/modules.ts`, `src/permissions.ts`, and `src/schemas.ts` |

## Export groups

- **Modules:** `MODULES`, `type ModuleId`
- **Permissions & roles:** `PERMISSIONS`, `type Permission`, `ROLE_KEYS`, `type RoleKey`
- **Zod schemas:** `signInSchema`, `profileUpdateSchema`, `leaveRequestSchema`, `announcementSchema`, `communityCreateSchema`, `maintenanceRequestSchema`, `eventCreateSchema`, `notificationCreateSchema`

## Usage

```ts
import { MODULES, PERMISSIONS, leaveRequestSchema, type Permission } from '@campuz360/contracts';
```

## Boundaries and disallowed imports

- Do **not** import internal files directly (e.g., `@campuz360/contracts/src/modules`, `@campuz360/contracts/src/permissions`, or `../../packages/contracts/src/...`).
- Keep this package free of React, Next.js, Supabase clients, and server-only code.
- Adding a permission key requires Nexus + consuming MFE agreement and a matching Nexus seed migration (see `docs/mfe-boundaries.md`).
- Package exports are intentionally explicit with no wildcards (see `package.json`).
