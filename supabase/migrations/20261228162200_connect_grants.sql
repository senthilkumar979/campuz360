-- CON-01: Grant least-privilege table privileges for Connect announcements and preferences.
-- Existing RLS policies from 0003_connect_notifications.sql remain the enforcement layer:
--   - public.connect_announcements: announcements_select, announcements_insert (connect.announce or connect.admin, author_id = auth.uid())
--   - public.connect_preferences: prefs_select_own, prefs_upsert_own, prefs_update_own (user_id = auth.uid())

grant select, insert on table public.connect_announcements to authenticated;
grant select, insert, update on table public.connect_preferences to authenticated;
