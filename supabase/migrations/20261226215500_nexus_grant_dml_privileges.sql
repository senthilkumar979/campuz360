-- Nexus: grant minimum column-level DML privileges required for profile updates,
-- Suspend/Unsuspend, and audit event logging, and restrict audit_events INSERT
-- to active nexus.admin callers recording their own actor_id.
-- Preserves existing profiles_update_own policy and trg_protect_profile_is_active trigger.

grant update (display_name, phone, is_active, updated_at)
  on public.profiles to authenticated;

grant insert (actor_id, target_id, action, meta)
  on public.audit_events to authenticated;

drop policy if exists "audit_insert_authenticated" on public.audit_events;

create policy "audit_insert_admin"
  on public.audit_events for insert to authenticated
  with check (
    actor_id = auth.uid()
    and public.has_permission(auth.uid(), 'nexus.admin') is true
  );
