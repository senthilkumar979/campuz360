# SHL-13 — Incremental Data Update & Pagination Contract

> [!NOTE] Scope
> This contract standardizes bounded cursor pagination and incremental refresh across Campuz360's existing Supabase Postgres tables. It does **not** introduce an offline cache, background sync worker, mobile-specific table, or global change-log table.

## 1. Platform Defaults

- **Default page size**: `20` rows (`DEFAULT_CURSOR_PAGE_SIZE`)
- **Maximum page size**: `50` rows (`MAX_CURSOR_PAGE_SIZE`)
- **Over-fetch rule**: request `limit(pageSize + 1)`. If `pageSize + 1` rows return, `hasMore = true` and `nextCursor` encodes the `pageSize`-th row.
- **Deterministic tie-breaker**: every ordered list query MUST end with `id` in the same direction as the timestamp column (`ORDER BY <ts> DESC, id DESC` for browse; `ORDER BY <ts> ASC, id ASC` for incremental catch-up).
- **Existing offset UI pagination**: `packages/ui/src/lib/list-query.ts` (`pageSize: 10 | 20 | 25`) continues to serve browser table views with numbered pages. New incremental/sync reads and bounded API feeds use this cursor contract.

## 2. Cursor Encoding & Validation

Helper: [`apps/shell/lib/cursor-pagination.ts`](../lib/cursor-pagination.ts)

A cursor is an opaque **base64url** JSON token containing **only**:

```json
{ "v": 1, "t": "2026-12-29T10:00:00.000Z", "id": "11111111-1111-4111-8111-111111111111" }
```

- `v`: schema version (`1`).
- `t`: ISO-8601 timestamp with timezone offset (`updated_at`, `created_at`, or `published_at`).
- `id`: record UUID primary key.
- **Security rules**:
  - Max length `256` characters; only `[A-Za-z0-9_-]` allowed.
  - Strict Zod schema rejects unknown fields — cursors never carry user IDs, roles, emails, or filter predicates.
  - Cursors are **never** an authorization token. Every query runs under the caller's Supabase session (cookie or bearer) and existing Postgres RLS policies (`auth.uid()`, `has_permission`).

## 3. Comparison Rules & Concurrent Updates

For a decoded cursor `(t, id)`:

- **Browse / newest-first (`desc`)**:
  ```sql
  WHERE (<ts>, id) < (t, id)
  ORDER BY <ts> DESC, id DESC
  ```
  PostgREST filter (`buildKeysetFilter`): `<ts>.lt.<t>,and(<ts>.eq.<t>,id.lt.<id>)`.

- **Incremental catch-up (`asc`)**:
  ```sql
  WHERE (<ts>, id) > (t, id)
  ORDER BY <ts> ASC, id ASC
  ```
  PostgREST filter (`buildKeysetFilter`): `<ts>.gt.<t>,and(<ts>.eq.<t>,id.gt.<id>)`.

- **Concurrent updates**: When a mutable row updates during pagination, Postgres sets `updated_at = now()` via `public.set_updated_at()` (`BEFORE UPDATE` trigger). Because the timestamp moves forward, incremental `asc` sync picks up the latest state on the next pass. Clients should treat rows by `id` as idempotent upserts.
- **Watermark safety**: When catching up incrementally, clients advance their stored watermark only to the last returned row of a **successfully applied** page.

## 4. Table Inventory: Mutable vs. Append-Only

| Module | Table | Mode | Cursor column | Default dir | RLS scope |
| --- | --- | --- | --- | --- | --- |
| Nexus | `profiles` | mutable | `updated_at` | `asc` | Authenticated users |
| Nexus | `audit_events` | append-only | `created_at` | `desc` | `nexus.audit` / `nexus.admin` |
| Flow | `flow_requests` | mutable | `updated_at` | `asc` | Requester, `flow.leave.approve`, `flow.admin` |
| Flow | `flow_approval_events` | append-only | `created_at` | `asc` | Inherited from parent `flow_requests` |
| Connect | `connect_notifications` | mutable | `updated_at` | `asc` | `user_id = auth.uid()` |
| Connect | `connect_announcements` | append-only | `published_at` | `desc` | Authenticated users |
| Connect | `connect_preferences` | mutable (1:1) | `updated_at` | single-row | `user_id = auth.uid()` |
| Sphere | `sphere_communities` | mutable | `updated_at` | `asc` | Authenticated users |
| Sphere | `sphere_memberships` | mutable | `created_at` (no `updated_at` needed yet) | `desc` | Authenticated users |
| Sphere | `sphere_posts` | mutable | `updated_at` | `asc` | Public community or active member |
| Sphere | `sphere_comments` | append-only | `created_at` | `asc` | Authenticated users |
| Sphere | `sphere_reports` | append-only | `created_at` | `desc` | `sphere.moderate` / `sphere.admin` |
| Residence | `residence_allocations` | mutable | `updated_at` | `asc` | Resident or `residence.admin` |
| Residence | `residence_maintenance` | mutable | `updated_at` | `asc` | Resident, `residence.maintenance`, `residence.admin` |
| Residence | `residence_announcements` | append-only | `created_at` | `desc` | Authenticated users |
| Residence | `residence_change_requests` | append-only | `created_at` | `desc` | Resident or `residence.admin` |
| Pulse | `pulse_events` | mutable | `updated_at` | `asc` | Authenticated users |
| Pulse | `pulse_registrations` | mutable | `updated_at` | `asc` | User, `pulse.organize`, `pulse.admin` |

> [!IMPORTANT] Auth & SHL-12 note
> No SHL-12 artifact exists in this repository yet. This contract assumes the existing Supabase Auth session model (cookie session for web, standard Supabase bearer session for future clients) evaluated by Postgres RLS.

## 5. Deletions & Records That Stop Matching a Query

Because Campuz360 does not maintain a global change-log or tombstone table:

1. **Prefer status transitions**: Rows that leave a filtered queue (e.g., `flow_requests.status` changing from `pending` to `completed`/`rejected`, `residence_maintenance.status` becoming `closed`, `pulse_registrations.status` becoming `cancelled`) remain readable through incremental `updated_at` queries **without** the status filter. Clients observe the new status and remove the row from local filtered views.
2. **Hard deletes** (e.g., `connect_notifications` delete-own, `sphere_posts` / `sphere_comments` moderator delete): Not emitted by an `updated_at > cursor` query. Clients that cache bounded slices reconcile hard deletes by periodically re-fetching the active bounded window of IDs (e.g., latest 50 IDs for inbox) or on explicit pull-to-refresh.
3. **Permission revocation / private community removal**: When RLS stops granting access to a row, it simply disappears from subsequent queries. Clients must treat authorization changes as a full local reset of the affected module slice.

## 6. Per-Module Query Examples (RLS-Safe)

All examples run with the user-scoped client from `@campuz360/auth/server` (`createClient`). Never use `service_role`.

```ts
import {
  buildCursorPage,
  buildKeysetFilter,
  clampCursorPageSize,
  decodeCursor,
} from './cursor-pagination';

// Connect — incremental notifications (own rows only via RLS)
const size = clampCursorPageSize(rawPageSize);
const cursor = decodeCursor(rawCursor);
let query = supabase
  .from('connect_notifications')
  .select('id, title, message, link, is_read, created_at, updated_at')
  .eq('user_id', userId)
  .order('updated_at', { ascending: true })
  .order('id', { ascending: true })
  .limit(size + 1);
if (cursor) query = query.or(buildKeysetFilter('updated_at', cursor, 'asc'));
const { data } = await query;
const page = buildCursorPage(data ?? [], size, (r) => ({ t: r.updated_at, id: r.id }));
```

- **Profiles (Nexus)**: `profiles` ordered by `updated_at asc, id asc` with `updated_at` trigger.
- **Requests (Flow)**: `flow_requests` filtered by existing RLS (and optional `status`) ordered by `updated_at asc, id asc`; approval history (`flow_approval_events`) ordered by `created_at asc, id asc`.
- **Announcements (Connect)**: `connect_announcements` ordered by `published_at desc, id desc` (append-only).
- **Communities & Posts (Sphere)**: `sphere_communities` and `sphere_posts` ordered by `updated_at asc, id asc` for refresh or `created_at desc, id desc` for browse.
- **Housing (Residence)**: `residence_allocations` and `residence_maintenance` ordered by `updated_at asc, id asc`.
- **Events (Pulse)**: `pulse_events` browse by `starts_at asc, id asc` (upcoming) or incremental refresh by `updated_at asc, id asc`; `pulse_registrations` by `updated_at asc, id asc`.

## 7. Supporting Indexes

Added in [`supabase/migrations/20261229163000_shell_incremental_pagination_indexes.sql`](../../../supabase/migrations/20261229163000_shell_incremental_pagination_indexes.sql):

- `profiles (updated_at asc, id asc)`
- `flow_requests (updated_at asc, id asc)` and `(requester_id, status, created_at desc, id desc)`
- `flow_approval_events (request_id, created_at asc, id asc)`
- `connect_notifications (user_id, updated_at asc, id asc)` and `(user_id, is_read, created_at desc, id desc)`
- `connect_announcements (published_at desc, id desc)`
- `sphere_communities (updated_at asc, id asc)`
- `sphere_posts (community_id, updated_at asc, id asc)` and `(community_id, created_at desc, id desc)`
- `residence_allocations (resident_id, updated_at asc, id asc)`
- `residence_maintenance (status, updated_at asc, id asc)` and `(resident_id, updated_at asc, id asc)`
- `pulse_events (starts_at asc, id asc)` and `(updated_at asc, id asc)`
- `pulse_registrations (user_id, updated_at asc, id asc)`
