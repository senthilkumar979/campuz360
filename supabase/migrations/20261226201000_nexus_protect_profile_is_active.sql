-- Nexus: prevent unauthorized changes to profiles.is_active (including self-unsuspend).
create or replace function public.protect_profile_is_active()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_active is distinct from old.is_active then
    -- Allow trusted service_role requests and direct DB/SQL editor sessions with no JWT context.
    if auth.role() = 'service_role' then
      return new;
    end if;

    if auth.uid() is null and auth.role() is null then
      return new;
    end if;

    -- Require an active user holding nexus.admin (get_user_permissions enforces pr.is_active = true).
    if auth.uid() is null or not public.has_permission(auth.uid(), 'nexus.admin') then
      raise exception 'Only users with nexus.admin can change profiles.is_active'
        using errcode = '42501';
    end if;

    -- Explicitly block self-unsuspend even in edge cases.
    if old.is_active = false and new.is_active = true and old.id = auth.uid() then
      raise exception 'Users cannot unsuspend themselves'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_profile_is_active() from public, anon, authenticated;

create trigger trg_protect_profile_is_active
  before update on public.profiles
  for each row
  execute function public.protect_profile_is_active();
