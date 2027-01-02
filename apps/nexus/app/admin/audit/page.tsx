import { redirect } from 'next/navigation';
import { getUserPermissions } from '@campuz360/auth/server';
import { Badge, EmptyState, ItemCard, ListPagination, ListToolbar, ModuleChrome, PageIntro } from '@campuz360/ui';
import { listRange, listTotalPages, parseListQuery } from '@campuz360/ui';
import { recordAdminSecurityRead, requireAdminCapability } from '@/lib/admin-grants-server';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import {
  buildProfileMap,
  collectProfileIds,
  formatAuditEvent,
  type AuditEventRow,
  type ProfileRow,
} from '@/lib/audit';

export default async function AuditPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; pageSize?: string }>;
}) {
  const auth = await requireAdminCapability(['view_security_audit', 'manage_admins']);
  if (!auth.ok) redirect(auth.status === 401 ? '/login' : '/');
  const { user } = auth;
  const { page, pageSize } = parseListQuery((await searchParams) ?? {});
  const { from, to } = listRange(page, pageSize);
  const permissions = await getUserPermissions(user.id);

  const { data: rawEvents, count } = await auth.supabase
    .from('audit_events')
    .select('id, action, created_at, actor_id, target_id, meta', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  const events = (rawEvents ?? []) as AuditEventRow[];
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  if (totalCount > 0 && page > totalPages) redirect(`/admin/audit?pageSize=${pageSize}&page=${totalPages}`);
  const profileIds = collectProfileIds(events);
  const { data: profiles } = profileIds.length
    ? await auth.supabase.from('profiles').select('id, display_name').in('id', profileIds)
    : { data: [] as ProfileRow[] };

  await recordAdminSecurityRead(auth.supabase, 'page.admin.audit', { eventCount: events.length });

  const profileMap = buildProfileMap(profiles as ProfileRow[] | null);
  const formattedEvents = events.map((event) => formatAuditEvent(event, profileMap));
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Nexus" moduleId="nexus" color="#00b3ee" homeHref="/nexus" currentPath="/nexus/admin/audit" nav={nexusNav(permissions, false, false, auth.capabilities)} permissions={permissions} {...inbox}>
      <PageIntro kicker="Nexus" title="Access audit" description="Trace role grants, suspensions, and other identity changes." />
      <ListToolbar action="/nexus/admin/audit" pageSize={pageSize} totalCount={totalCount} noun="events" />
      {!formattedEvents.length ? (
        <EmptyState title="No audit events yet" description="Role grants and suspensions will appear here." />
      ) : (
        <div className="space-y-3">
          {formattedEvents.map((event) => (
            <ItemCard
              key={event.id}
              accent="#00b3ee"
              eyebrow={event.action}
              title={event.actionLabel}
              meta={event.timestamp}
              badge={<Badge tone={event.tone}>{event.actionLabel}</Badge>}
            >
              <p>
                <span className="font-semibold">{event.actorName}</span>
                {event.targetName ? (
                  <>
                    <span className="text-mut"> → </span>
                    <span className="font-semibold">{event.targetName}</span>
                  </>
                ) : null}
              </p>
              {event.metaSummary ? (
                <div className="mt-2 text-xs text-mut">
                  <p>{event.metaSummary}</p>
                  {event.metaJson ? (
                    <details className="mt-1">
                      <summary className="cursor-pointer font-medium text-ink hover:underline">View JSON</summary>
                      <pre className="mt-1 overflow-x-auto rounded-lg border border-line bg-bg p-2 text-xs text-ink">
                        {event.metaJson}
                      </pre>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </ItemCard>
          ))}
        </div>
      )}
      <ListPagination pathname="/nexus/admin/audit" page={page} pageSize={pageSize} totalCount={totalCount} params={{ pageSize }} noun="events" />
    </ModuleChrome>
  );
}
