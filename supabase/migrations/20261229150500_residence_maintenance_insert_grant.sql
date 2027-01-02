-- Residence: grant least-privilege column-level INSERT on public.residence_maintenance
-- to authenticated so residents can submit maintenance tickets without overriding status or closed_at.
-- Existing RLS policy "maint_insert" continues to restrict inserts to resident_id = auth.uid().

grant insert (resident_id, title, description, location) on table public.residence_maintenance to authenticated;
