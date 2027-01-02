-- Sphere (SPH-01): grant least-privilege SELECT and column-level INSERT
-- privileges required for creating communities, joining communities, and
-- creating posts. Existing RLS policies remain the enforcement layer.

grant select on table
  public.sphere_communities,
  public.sphere_memberships,
  public.sphere_posts
  to authenticated;

grant insert (name, description, is_private, created_by)
  on table public.sphere_communities to authenticated;

grant insert (community_id, user_id, role, status)
  on table public.sphere_memberships to authenticated;

grant insert (community_id, author_id, title, body)
  on table public.sphere_posts to authenticated;
