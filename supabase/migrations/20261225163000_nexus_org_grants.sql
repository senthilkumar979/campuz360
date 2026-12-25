-- NEX-09: Grant least-privilege write access for Nexus org administration.
-- Existing RLS policies remain the enforcement layer:
--   - public.org_units: org_units_admin_write (requires nexus.admin, WITH CHECK)
--   - public.org_memberships: org_memberships_admin_write (requires nexus.admin, WITH CHECK)
--   - public.audit_events: audit_insert_authenticated (actor_id = auth.uid() or nexus.admin)

grant insert on table public.org_units to authenticated;
grant insert, delete on table public.org_memberships to authenticated;
grant insert on table public.audit_events to authenticated;
