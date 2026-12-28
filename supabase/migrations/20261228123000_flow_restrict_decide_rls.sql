-- Flow: restrict leave request updates and approval event inserts to authorized actors.
-- Prevents requesters from approving their own requests or forging approve/reject history rows.

drop policy if exists "flow_requests_update_approvers" on public.flow_requests;

create policy "flow_requests_update_approvers"
  on public.flow_requests for update to authenticated
  using (
    public.has_permission(auth.uid(), 'flow.leave.approve') is true
    or public.has_permission(auth.uid(), 'flow.admin') is true
  )
  with check (
    public.has_permission(auth.uid(), 'flow.leave.approve') is true
    or public.has_permission(auth.uid(), 'flow.admin') is true
  );

drop policy if exists "flow_events_insert" on public.flow_approval_events;

create policy "flow_events_insert"
  on public.flow_approval_events for insert to authenticated
  with check (
    actor_id = auth.uid()
    and (
      (
        action = 'submit'
        and stage = 'advisor'
        and exists (
          select 1 from public.flow_requests r
          where r.id = request_id
            and r.requester_id = auth.uid()
        )
      )
      or (
        action in ('approve', 'reject')
        and (
          public.has_permission(auth.uid(), 'flow.leave.approve') is true
          or public.has_permission(auth.uid(), 'flow.admin') is true
        )
        and exists (
          select 1 from public.flow_requests r
          where r.id = request_id
        )
      )
    )
  );

