-- Residence: ensure authenticated users can SELECT their permitted room-change requests.
-- 0001_nexus_identity ran "grant select on all tables in schema public" before 0005 created this table.
-- Existing RLS policy "change_req_select" remains unchanged (own rows or residence.admin).

grant select on table public.residence_change_requests to authenticated;
