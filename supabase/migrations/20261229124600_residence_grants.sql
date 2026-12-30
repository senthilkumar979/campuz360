-- RES-01: Grant least-privilege DML privileges for Residence tables to `authenticated`.
-- Existing RLS policies from 20261114165643_0005_residence_housing.sql remain unchanged
-- and continue to enforce authorization on every row:
--   - residence_buildings: SELECT (all authenticated), write (residence.admin)
--   - residence_rooms: SELECT (all authenticated), write (residence.admin)
--   - residence_allocations: SELECT (own or residence.admin), write (residence.admin)
--   - residence_maintenance: SELECT (own, residence.maintenance, or residence.admin),
--       INSERT (resident_id = auth.uid()), UPDATE (residence.maintenance or residence.admin)
--   - residence_change_requests: SELECT (own or residence.admin), INSERT (resident_id = auth.uid())
--   - residence_announcements: SELECT (all authenticated), INSERT (author_id = auth.uid() and residence.admin)
-- No DELETE privileges are granted.

grant select, insert on table public.residence_buildings to authenticated;
grant select, insert, update on table public.residence_rooms to authenticated;
grant select, insert, update on table public.residence_allocations to authenticated;
grant select, insert, update on table public.residence_maintenance to authenticated;
grant select, insert on table public.residence_change_requests to authenticated;
grant select, insert on table public.residence_announcements to authenticated;
