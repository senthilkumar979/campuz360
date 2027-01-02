import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Button,
  EmptyState,
  ListPagination,
  ListToolbar,
  ListViewBar,
  LandingHero,
  ModuleChrome,
  buildQueryHref,
  listRange,
  listTotalPages,
  parseListQuery,
  parseListView,
} from '@campuz360/ui';
import { MarkAllReadButton } from '@/components/InboxToastActions';
import { NotificationCard } from '@/components/NotificationCard';
import { NotificationFilters } from '@/components/NotificationFilters';
import { InboxIcon } from '@/components/NotificationIcons';
import { NotificationTable } from '@/components/NotificationTable';
import {
  inboxListParams,
  parseNotificationCategory,
  parseNotificationStatus,
  type InboxNotification,
} from '@/lib/notifications';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { CONNECT_NAV } from '@/lib/nav';

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    status?: string;
    category?: string;
    view?: string;
  }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const status = parseNotificationStatus(params.status);
  const category = parseNotificationCategory(params.category);
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();

  let query = supabase
    .from('connect_notifications')
    .select('*', { count: 'exact' })
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);
  if (status === 'unread') query = query.eq('is_read', false);
  if (status === 'read') query = query.eq('is_read', true);
  if (category !== 'all') query = query.eq('category', category);

  const [{ data: items, count, error: notificationsError }, unreadResult] = await Promise.all([
    query,
    supabase
      .from('connect_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
  ]);

  const totalCount = count ?? 0;
  const unreadCount = unreadResult.count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  const listParams = inboxListParams({ pageSize, status, category, view });
  if (!notificationsError && totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/notifications', { ...listParams, page: totalPages }));
  }
  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);
  const notifications = (items ?? []) as InboxNotification[];

  return (
    <ModuleChrome title="Connect" moduleId="connect" color="#33c2f1" homeHref="/connect" currentPath="/connect/notifications" nav={CONNECT_NAV} permissions={permissions} {...inbox}>
      <LandingHero
        kicker="Connect"
        title="Inbox"
        description="Campus updates from workflow, announcements, events, and system notices."
        module="connect"
        color="#33c2f1"
        icon="inbox"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Unread</p>
            <p className="mt-2 text-lg font-bold text-white">
              {unreadCount} {unreadCount === 1 ? 'notice' : 'notices'}
            </p>
            <p className="mt-2 text-sm text-white/85">
              {unreadCount ? 'Open a notice, mark it read, or clear the inbox.' : 'You are all caught up.'}
            </p>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-full flex-1">
          <NotificationFilters pageSize={pageSize} status={status} category={category} view={view} />
        </div>
        {unreadCount ? <MarkAllReadButton /> : null}
      </div>
      <ListViewBar pathname="/connect/notifications" view={view} params={listParams} label="Notifications view" />
      {!notificationsError ? (
        <ListToolbar
          action="/connect/notifications"
          pageSize={pageSize}
          totalCount={totalCount}
          noun="notifications"
          hidden={{
            view: view === 'cards' ? 'cards' : undefined,
            status: status === 'all' ? undefined : status,
            category: category === 'all' ? undefined : category,
          }}
        />
      ) : null}
      {notificationsError ? (
        <EmptyState
          title="Could not load notifications"
          description="Please refresh or try again in a moment."
        />
      ) : !notifications.length ? (
        <div className="rounded-2xl border border-dashed border-line bg-card px-6 py-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary-dark">
            <InboxIcon />
          </span>
          <h3 className="mt-4 text-lg font-bold text-ink">
            {status === 'all' && category === 'all' ? 'Inbox zero' : 'No matching notices'}
          </h3>
          <p className="mt-2 text-sm text-mut">
            {status === 'all' && category === 'all'
              ? 'You are all caught up.'
              : 'Nothing matches this filter. Try another status or type.'}
          </p>
        </div>
      ) : view === 'cards' ? (
        <div className="space-y-3">
          {notifications.map((item) => (
            <NotificationCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <NotificationTable items={notifications} />
      )}
      {!notificationsError ? (
        <ListPagination
          pathname="/connect/notifications"
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          params={listParams}
          noun="notifications"
        />
      ) : null}
    </ModuleChrome>
  );
}
