-- Nexus: grant least-privilege column-level UPDATE on public.profiles to authenticated.
-- Existing RLS policy "profiles_update_own" continues to restrict rows to id = auth.uid() or nexus.admin.

grant update (display_name, phone, avatar_path, updated_at) on table public.profiles to authenticated;
