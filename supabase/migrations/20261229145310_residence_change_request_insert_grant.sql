-- Residence: grant least-privilege column-level INSERT on public.residence_change_requests
-- to authenticated so residents can submit room-change requests without overriding status.
-- Existing RLS policy "change_req_insert" continues to restrict inserts to resident_id = auth.uid().

grant insert (resident_id, reason) on table public.residence_change_requests to authenticated;
