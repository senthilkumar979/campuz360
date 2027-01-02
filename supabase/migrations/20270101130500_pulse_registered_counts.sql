-- Pulse (PLS-02): return accurate registered-only seat counts without exposing
-- individual registration rows under PLS-05 RLS.

create or replace function public.pulse_registered_counts(p_event_ids uuid[])
returns table (event_id uuid, registered_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in required'
      using errcode = '42501';
  end if;

  if p_event_ids is null or cardinality(p_event_ids) = 0 then
    return;
  end if;

  return query
  select
    e.id as event_id,
    count(r.id)::bigint as registered_count
  from public.pulse_events e
  left join public.pulse_registrations r
    on r.event_id = e.id
   and r.status = 'registered'
  where e.id = any(p_event_ids)
  group by e.id;
end;
$$;

revoke execute on function public.pulse_registered_counts(uuid[]) from public, anon;
grant execute on function public.pulse_registered_counts(uuid[]) to authenticated;
