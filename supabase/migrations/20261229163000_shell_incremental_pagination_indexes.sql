-- SHL-13: Incremental data update timestamps and keyset pagination indexes
-- Additive only: no new tables, no RLS policy changes, no offline/mobile tables.
-- All tables altered below already have Row Level Security enabled in migrations 0001-0006.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Existing updated_at tables: attach automatic BEFORE UPDATE trigger
drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_flow_requests_set_updated_at on public.flow_requests;
create trigger trg_flow_requests_set_updated_at
  before update on public.flow_requests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_connect_preferences_set_updated_at on public.connect_preferences;
create trigger trg_connect_preferences_set_updated_at
  before update on public.connect_preferences
  for each row execute function public.set_updated_at();

-- Mutable tables missing updated_at: add column (backfilled to created_at) + trigger
alter table public.connect_notifications
  add column if not exists updated_at timestamptz not null default now();
update public.connect_notifications set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_connect_notifications_set_updated_at on public.connect_notifications;
create trigger trg_connect_notifications_set_updated_at
  before update on public.connect_notifications
  for each row execute function public.set_updated_at();

alter table public.sphere_communities
  add column if not exists updated_at timestamptz not null default now();
update public.sphere_communities set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_sphere_communities_set_updated_at on public.sphere_communities;
create trigger trg_sphere_communities_set_updated_at
  before update on public.sphere_communities
  for each row execute function public.set_updated_at();

alter table public.sphere_posts
  add column if not exists updated_at timestamptz not null default now();
update public.sphere_posts set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_sphere_posts_set_updated_at on public.sphere_posts;
create trigger trg_sphere_posts_set_updated_at
  before update on public.sphere_posts
  for each row execute function public.set_updated_at();

alter table public.residence_allocations
  add column if not exists updated_at timestamptz not null default now();
update public.residence_allocations set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_residence_allocations_set_updated_at on public.residence_allocations;
create trigger trg_residence_allocations_set_updated_at
  before update on public.residence_allocations
  for each row execute function public.set_updated_at();

alter table public.residence_maintenance
  add column if not exists updated_at timestamptz not null default now();
update public.residence_maintenance set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_residence_maintenance_set_updated_at on public.residence_maintenance;
create trigger trg_residence_maintenance_set_updated_at
  before update on public.residence_maintenance
  for each row execute function public.set_updated_at();

alter table public.pulse_events
  add column if not exists updated_at timestamptz not null default now();
update public.pulse_events set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_pulse_events_set_updated_at on public.pulse_events;
create trigger trg_pulse_events_set_updated_at
  before update on public.pulse_events
  for each row execute function public.set_updated_at();

alter table public.pulse_registrations
  add column if not exists updated_at timestamptz not null default now();
update public.pulse_registrations set updated_at = created_at where updated_at > created_at;
drop trigger if exists trg_pulse_registrations_set_updated_at on public.pulse_registrations;
create trigger trg_pulse_registrations_set_updated_at
  before update on public.pulse_registrations
  for each row execute function public.set_updated_at();

-- Composite indexes matching documented filter + (timestamp, id) ordering patterns
create index if not exists idx_profiles_updated_id
  on public.profiles (updated_at asc, id asc);

create index if not exists idx_flow_requests_updated_id
  on public.flow_requests (updated_at asc, id asc);

create index if not exists idx_flow_requests_requester_status_created_id
  on public.flow_requests (requester_id, status, created_at desc, id desc);

create index if not exists idx_flow_approval_events_request_created_id
  on public.flow_approval_events (request_id, created_at asc, id asc);

create index if not exists idx_connect_notifications_user_updated_id
  on public.connect_notifications (user_id, updated_at asc, id asc);

create index if not exists idx_connect_notifications_user_read_created_id
  on public.connect_notifications (user_id, is_read, created_at desc, id desc);

create index if not exists idx_connect_announcements_published_id
  on public.connect_announcements (published_at desc, id desc);

create index if not exists idx_sphere_communities_updated_id
  on public.sphere_communities (updated_at asc, id asc);

create index if not exists idx_sphere_posts_community_updated_id
  on public.sphere_posts (community_id, updated_at asc, id asc);

create index if not exists idx_sphere_posts_community_created_id
  on public.sphere_posts (community_id, created_at desc, id desc);

create index if not exists idx_residence_allocations_resident_updated_id
  on public.residence_allocations (resident_id, updated_at asc, id asc);

create index if not exists idx_residence_maintenance_status_updated_id
  on public.residence_maintenance (status, updated_at asc, id asc);

create index if not exists idx_residence_maintenance_resident_updated_id
  on public.residence_maintenance (resident_id, updated_at asc, id asc);

create index if not exists idx_pulse_events_starts_id
  on public.pulse_events (starts_at asc, id asc);

create index if not exists idx_pulse_events_updated_id
  on public.pulse_events (updated_at asc, id asc);

create index if not exists idx_pulse_registrations_user_updated_id
  on public.pulse_registrations (user_id, updated_at asc, id asc);
