import { redirect } from 'next/navigation';
import { MODULES } from '@campuz360/contracts';
import { NEXUS_SUSPENDED_PATH, shellUrl } from '@campuz360/auth';
import {
  createClient,
  getUser,
  getUserPermissions,
  hasSupabaseEnv,
  isUserActive,
} from '@campuz360/auth/server';
import { EmptyState } from '@campuz360/ui';
import { HomeAttention } from '../components/HomeAttention';
import { HomeCampus } from '../components/HomeCampus';
import { HomeHero } from '../components/HomeHero';
import { HomeMetrics } from '../components/HomeMetrics';
import { HomeMine } from '../components/HomeMine';
import { ShellLayout } from '../components/ShellLayout';
import { buildAttentionItems } from '../lib/dashboard-attention';
import { getLatestAnnouncements } from '../lib/dashboard-connect';
import { getMyOpenLeave, getMyOpenLeaveCount } from '../lib/dashboard-leave';
import { buildHomeMetrics } from '../lib/dashboard-metrics';
import { getDashboardProfile } from '../lib/dashboard-profile';
import { getMyUpcomingRegistrations, getOrganizedUpcomingEvents, getUpcomingEvents } from '../lib/dashboard-pulse';
import { getMyHousing, getOpenMaintenanceCount } from '../lib/dashboard-residence';
import { getMyCommunities } from '../lib/dashboard-sphere';
import { getPendingApprovalsCount } from '../lib/pending-approvals';
import { getRecentNotifications, getUnreadNotificationCount } from '../lib/unread-notifications';

export default async function HomePage() {
  const configured = hasSupabaseEnv();
  const user = configured ? await getUser() : null;
  if (user && !(await isUserActive(user.id))) {
    redirect(shellUrl(NEXUS_SUSPENDED_PATH));
  }
  const permissions = user ? await getUserPermissions(user.id) : [];
  const desk = user ? await loadCampusDesk(user.id, user.email, permissions) : null;
  return (
    <ShellLayout
      email={user?.email}
      permissions={user ? permissions : MODULES.map((module) => module.permission)}
      unreadCount={desk?.unread ?? 0}
      notifications={desk?.notifications ?? []}
    >
      <HomeHero email={user?.email} displayName={desk?.profile.displayName} />
      {desk ? <SignedInDesk desk={desk} permissions={permissions} /> : null}
      {!configured ? (
        <EmptyState
          className="mb-8"
          title="Supabase not configured"
          description="Copy .env.example to .env.local and set NEXT_PUBLIC_SUPABASE_URL / ANON_KEY (or start Docker + supabase start)."
        />
      ) : null}
    </ShellLayout>
  );
}

async function loadCampusDesk(userId: string, email: string | undefined, permissions: Awaited<ReturnType<typeof getUserPermissions>>) {
  const supabase = await createClient();
  const [
    unread,
    notifications,
    pendingApprovals,
    profile,
    leave,
    openLeave,
    announcements,
    events,
    registrations,
    housing,
    communities,
    openMaintenance,
    organized,
  ] = await Promise.all([
    getUnreadNotificationCount(supabase, userId),
    getRecentNotifications(supabase, userId),
    getPendingApprovalsCount(supabase, permissions),
    getDashboardProfile(supabase, userId, email),
    getMyOpenLeave(supabase, userId, permissions),
    getMyOpenLeaveCount(supabase, userId, permissions),
    getLatestAnnouncements(supabase, permissions),
    getUpcomingEvents(supabase, permissions),
    getMyUpcomingRegistrations(supabase, userId, permissions),
    getMyHousing(supabase, userId, permissions),
    getMyCommunities(supabase, userId, permissions),
    getOpenMaintenanceCount(supabase, permissions),
    getOrganizedUpcomingEvents(supabase, userId, permissions),
  ]);
  return {
    unread,
    notifications,
    pendingApprovals,
    profile,
    leave,
    openLeave,
    announcements,
    events,
    registrations,
    housing,
    communities,
    openMaintenance,
    organized,
  };
}

function SignedInDesk({
  desk,
  permissions,
}: {
  desk: NonNullable<Awaited<ReturnType<typeof loadCampusDesk>>>;
  permissions: Awaited<ReturnType<typeof getUserPermissions>>;
}) {
  const metrics = buildHomeMetrics({
    permissions,
    unread: desk.unread,
    pendingApprovals: desk.pendingApprovals,
    openLeave: desk.openLeave,
    registrations: desk.registrations.length,
    openMaintenance: desk.openMaintenance,
  });
  const attention = buildAttentionItems({
    unread: desk.unread,
    pendingApprovals: desk.pendingApprovals,
    openMaintenance: desk.openMaintenance,
    leave: desk.leave,
    registrations: desk.registrations,
  });

  return (
    <>
      <HomeMetrics metrics={metrics} />
      <HomeAttention items={attention} />
      <HomeCampus
        announcements={desk.announcements}
        events={desk.events}
        showAnnouncements={permissions.includes('connect.access')}
        showEvents={permissions.includes('pulse.access')}
      />
      <HomeMine
        leave={desk.leave}
        housing={desk.housing}
        communities={desk.communities}
        registrations={desk.registrations}
        organized={desk.organized}
        showLeave={permissions.includes('flow.access')}
        showHousing={permissions.includes('residence.access')}
        showCommunities={permissions.includes('sphere.access')}
        showRegistrations={permissions.includes('pulse.access')}
        showOrganized={permissions.includes('pulse.organize') || permissions.includes('pulse.admin')}
      />
    </>
  );
}
