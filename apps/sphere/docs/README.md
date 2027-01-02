# Sphere — communities & collaboration

> [!STATS]
> - **Port** `3004`
> - **basePath** `/sphere`
> - **Owns** communities, posts, comments, moderation, membership

## Project context

Campuz360 modules are independently deployable Next.js apps behind Shell. **Sphere** is the social / clubs layer. Calendar **events** belong to **Pulse** — Sphere may link or discuss them but must not become the events source of truth.

## What Sphere owns

| Concern | Location |
| --- | --- |
| Community list / create / join | [`app/page.tsx`](../app/page.tsx) |
| Community detail, posts, moderation | [`app/communities/[id]/page.tsx`](../app/communities) |
| Schema + RLS | `supabase/migrations/*sphere_communities*` |

## Public routes

| Path | Purpose |
| --- | --- |
| `/sphere` | Search/list communities with created dates; create; request/join |
| `/sphere/communities/[id]` | Feed, comments, join approvals, moderate; **New post** and **Edit** open drawers with rich text |

Shell global search queries `sphere_communities` when the user has `sphere.access`.

## Data model (`sphere_*`)

| Table | Role |
| --- | --- |
| `sphere_communities` | Club / community metadata (public vs private) |
| `sphere_memberships` | Members + pending join requests |
| `sphere_posts` / `sphere_comments` | Discussion |
| `sphere_reports` | Moderation reports |

## Permissions

| Key | Meaning |
| --- | --- |
| `sphere.access` | Browse / join / post (per RLS) |
| `sphere.moderate` | Delete posts/comments, handle reports, approve joins |
| `sphere.admin` | Broad Sphere admin |

## UX notes

> [!TABS]
> #### Members
>
> - Discover communities
> - Join public or request private
> - See pending requests instead of a repeat join action
> - Active members can post and comment inside a community
> - Private posts and comments are visible only to active members
>
> #### Moderators
>
> - Approve private join requests
> - Remove posts as their author or an authorized moderator
> - Review join requests only with community moderator status or Sphere moderation permissions
> - Prefer notifying users via Connect when actions matter

Wrap pages with `ModuleChrome` (accent `#0ea5a4`) and the Shell campus sidebar. The communities landing uses a module hero above search and the community grid. **Create community**, **New post**, and **Edit** open those forms in a drawer. Post content is rich text. Authors and moderators can edit a post. Unauthenticated users redirect to Nexus login.

## Local development

```bash
pnpm --filter @campuz360/sphere dev   # http://localhost:3004/sphere
# via Shell: http://localhost:3000/sphere
```

## Toast feedback

Create, join, post, comment, edit, report, and membership decisions toast the outcome. Private join requests use a warning toast. Comments use a message toast. Reports use an info toast.

## Must not

> [!CAUTION] Boundaries
> - Do not own canonical event schedules (Pulse)
> - Do not store campus-wide news as announcements (Connect)
> - Do not duplicate profiles — use Nexus `profiles` ids

## Import alias (`@/`)

`apps/sphere/tsconfig.json` maps `@/*` to `./*` (the `apps/sphere/` app root).

- Use `@/` for app-local imports that would traverse two or more parent directories (`../../` or deeper):
  - `import { createPostAction } from '@/app/actions';`
  - `import { CommunityPostCard } from '@/components/CommunityPostCard';`
- Keep short, nearby relative imports (`./` and single `../`) where clearer.
- Never use `@/` to reach another app or bypass `@campuz360/*` workspace packages.
- Preserve existing `'use client'` and `'use server'` module boundaries when migrating imports.

## Related reading

- [MFE boundaries](/handbook/boundaries)
- [Feature backlog](/handbook/backlog)
- [Pulse](/handbook/module-pulse) · [Connect](/handbook/module-connect)
