# Residence — housing & maintenance

> [!STATS]
> - **Port** `3005`
> - **basePath** `/residence`
> - **Owns** buildings, rooms, allocations, maintenance, housing announcements

## Project context

Campuz360 is a Shell-hosted vertical MFE platform on shared Supabase. **Residence** covers on-campus housing operations. Campus-wide news stays in **Connect**; identity stays in **Nexus**.

## What Residence owns

| Concern | Location |
| --- | --- |
| My room, allocations, admin inventory | [`app/page.tsx`](../app/page.tsx) |
| Room-change requests | [`app/change-requests/page.tsx`](../app/change-requests/page.tsx) |
| Maintenance tickets | [`app/maintenance/page.tsx`](../app/maintenance/page.tsx) |
| Schema + RLS | `supabase/migrations/*residence_housing*` |

## Public routes

| Path | Purpose |
| --- | --- |
| `/residence` | Housing landing with campus sidebar, module hero, my room, recent own room-change requests, and dated building alerts. Room-change, add building, announce, and room management forms open from their buttons |
| `/residence/change-requests` | Resident room-change request history and statuses (`pending`, `approved`, `rejected`), scoped to own requests; admins filter and approve/reject pending requests |
| `/residence/maintenance` | Ticket list with reported or closed dates; **Report issue** opens a drawer with a rich-text description; staff close/update tickets |

## Data model (`residence_*`)

| Table | Role |
| --- | --- |
| `residence_buildings` / `residence_rooms` | Inventory |
| `residence_allocations` | Who lives where; check-in/out |
| `residence_change_requests` | Room-change workflow |
| `residence_maintenance` | Tickets |
| `residence_announcements` | Housing-scoped alerts (not Connect campus news) |

## Permissions

| Key | Meaning |
| --- | --- |
| `residence.access` | Resident self-service |
| `residence.maintenance` | Staff maintenance queue |
| `residence.admin` | Buildings, rooms, allocations |

## UX notes

> [!STEPS] Resident path
> 1. Sign in (Nexus)
> 2. Open `/residence` to see allocation
> 3. Request a room change if needed
> 4. File maintenance at `/residence/maintenance`

> [!STEPS] Admin path
> 1. Requires `residence.admin`
> 2. Create buildings/rooms
> 3. Allocate residents; check in/out
> 4. Publish housing announcements on the main Residence page

## Local development

```bash
pnpm --filter @campuz360/residence dev   # http://localhost:3005/residence
# via Shell: http://localhost:3000/residence
```

## Toast feedback

Room status, assign, check-in, check-out, room-change, maintenance, and building alerts toast the result. Full or maintenance rooms fail with a safe error toast. Published building alerts use a share toast.

## Must not

> [!CAUTION] Boundaries
> - Do not replace Connect for campus-wide announcements
> - Do not own club membership (Sphere)
> - Keep RLS so residents only see appropriate allocation/maintenance rows

## Import alias (`@/`)

`apps/residence/tsconfig.json` maps `@/*` to `./*` (the `apps/residence/` app root).

- Use `@/` for app-local imports that would traverse two or more parent directories (`../../` or deeper):
  - `import { loadCampusInboxPreview } from '@/lib/inbox-preview';`
  - `import { RESIDENCE_NAV } from '@/lib/nav';`
- Keep short, nearby relative imports (`./` and single `../`) where clearer.
- Never use `@/` to reach another app or bypass `@campuz360/*` workspace packages.
- Preserve existing `'use client'` and `'use server'` module boundaries when migrating imports.

## Related reading

- [Feature backlog](/handbook/backlog)
- [Data & security](/handbook/security)
- [Nexus](/handbook/module-nexus) · [Connect](/handbook/module-connect)
