-- Residence (RES-03): allow residence.admin to approve or reject pending room-change requests.
-- Approval updates request status only; room allocation stays a separate admin action.

grant update (status) on table public.residence_change_requests to authenticated;

drop policy if exists "change_req_update_admin" on public.residence_change_requests;

create policy "change_req_update_admin"
  on public.residence_change_requests for update to authenticated
  using (
    public.has_permission(auth.uid(), 'residence.admin') is true
    and status = 'pending'
  )
  with check (
    public.has_permission(auth.uid(), 'residence.admin') is true
    and status in ('approved', 'rejected')
  );
