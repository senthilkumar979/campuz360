import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, getUser, getUserPermissions, hasSupabaseEnv } from '@campuz360/auth/server';
import { Badge, Card, EmptyState } from '@campuz360/ui';
import { ShellLayout } from '../../components/ShellLayout';
import {
  isUserProfileActive,
  normalizeSearchQuery,
  searchPermittedModules,
} from '../../lib/search';
import { getRecentNotifications, getUnreadNotificationCount } from '../../lib/unread-notifications';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const configured = hasSupabaseEnv();
  const user = configured ? await getUser() : null;
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));

  const supabase = await createClient();
  const isActive = await isUserProfileActive(supabase, user.id);
  if (!isActive) redirect(shellUrl(NEXUS_LOGIN_PATH));

  const [{ q }, permissions, unreadCount, notifications] = await Promise.all([
    searchParams,
    getUserPermissions(user.id),
    getUnreadNotificationCount(supabase, user.id),
    getRecentNotifications(supabase, user.id),
  ]);

  const query = normalizeSearchQuery(q);
  const { communities, events, canSearchSphere, canSearchPulse } =
    await searchPermittedModules(supabase, query, permissions);
  const hasAnySearchAccess = canSearchSphere || canSearchPulse;

  return (
    <ShellLayout
      email={user.email}
      permissions={permissions}
      unreadCount={unreadCount}
      notifications={notifications}
      searchQuery={query}
    >
      <h1 className="mb-2 text-3xl font-extrabold tracking-tight">Search results</h1>
      <p className="mb-6 text-mut">Query: {query || '(empty)'}</p>

      {!query ? (
        <EmptyState title="Enter a search term" />
      ) : !hasAnySearchAccess ? (
        <EmptyState
          title="No searchable modules"
          description="You do not have access to searchable modules."
        />
      ) : (
        <div
          className={
            canSearchSphere && canSearchPulse ? 'grid gap-6 md:grid-cols-2' : 'grid gap-6'
          }
        >
          {canSearchSphere ? (
            <section>
              <h2 className="mb-2 font-bold">
                <Badge>Sphere</Badge> Communities
              </h2>
              {communities.map((c) => (
                <Card key={c.id} className="mb-2">
                  <a href={`/sphere/communities/${c.id}`}>{c.name}</a>
                </Card>
              ))}
              {!communities.length ? <p className="text-sm text-mut">No communities</p> : null}
            </section>
          ) : null}

          {canSearchPulse ? (
            <section>
              <h2 className="mb-2 font-bold">
                <Badge tone="accent">Pulse</Badge> Events
              </h2>
              {events.map((e) => (
                <Card key={e.id} className="mb-2">
                  <a href={`/pulse/events/${e.id}`}>{e.title}</a>
                </Card>
              ))}
              {!events.length ? <p className="text-sm text-mut">No events</p> : null}
            </section>
          ) : null}
        </div>
      )}
    </ShellLayout>
  );
}
