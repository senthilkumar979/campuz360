grant select, insert, update
  on table public.flow_requests
  to authenticated;

grant select, insert
  on table public.flow_approval_events
  to authenticated;

drop policy if exists "flow_requests_update_approvers" on public.flow_requests;

create policy "flow_requests_update_approvers"
  on public.flow_requests for update to authenticated
  using (
    public.has_permission(auth.uid(), 'flow.leave.approve')
    or public.has_permission(auth.uid(), 'flow.admin')
  )
  with check (
    public.has_permission(auth.uid(), 'flow.leave.approve')
    or public.has_permission(auth.uid(), 'flow.admin')
  );

drop policy if exists "flow_events_insert" on public.flow_approval_events;

create policy "flow_events_insert"
  on public.flow_approval_events for insert to authenticated
  with check (
    actor_id = auth.uid()
    and exists (
      select 1
      from public.flow_requests r
      where r.id = request_id
        and (
          (
            action = 'submit'
            and stage = 'advisor'
            and r.requester_id = auth.uid()
            and r.status = 'pending'
            and r.current_stage = 'advisor'
            and public.has_permission(auth.uid(), 'flow.leave.submit')
          )
          or (
            action in ('approve', 'reject')
            and (
              public.has_permission(auth.uid(), 'flow.leave.approve')
              or public.has_permission(auth.uid(), 'flow.admin')
            )
            and (
              (
                action = 'approve'
                and (
                  (
                    stage = 'advisor'
                    and r.status = 'advisor_approved'
                    and r.current_stage = 'registrar'
                  )
                  or (
                    stage = 'registrar'
                    and r.status = 'completed'
                    and r.current_stage = 'done'
                  )
                )
              )
              or (
                action = 'reject'
                and stage in ('advisor', 'registrar')
                and r.status = 'rejected'
                and r.current_stage = 'done'
              )
            )
          )
        )
    )
  );
