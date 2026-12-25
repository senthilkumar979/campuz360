import { redirect } from 'next/navigation';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { Badge, Card, EmptyState, ModuleChrome } from '@campuz360/ui';
import {
  buildProfileMap,
  collectProfileIds,
  formatAuditEvent,
  type AuditEventRow,
  type ProfileRow,
} from '../../../lib/audit';

export default async function AuditPage() {
  const user = await getUser();
  if (!user) redirect('/login');
  const canAudit =
    (await userHasPermission(user.id, 'nexus.audit')) ||
    (await userHasPermission(user.id, 'nexus.admin'));
  if (!canAudit) redirect('/');

  const supabase = await createClient();
  const { data: rawEvents } = await supabase
    .from('audit_events')
    .select('id, action, created_at, actor_id, target_id, meta')
    .order('created_at', { ascending: false })
    .limit(50);

  const events = (rawEvents ?? []) as AuditEventRow[];
  const profileIds = collectProfileIds(events);
  const { data: profiles } = profileIds.length
    ? await supabase.from('profiles').select('id, display_name').in('id', profileIds)
    : { data: [] as ProfileRow[] };

  const profileMap = buildProfileMap(profiles as ProfileRow[] | null);
  const formattedEvents = events.map((event) => formatAuditEvent(event, profileMap));

  return (
    <ModuleChrome title="Nexus" emoji="🔐" color="#00b3ee" homeHref="/nexus" nav={[{ href: '/nexus', label: 'Dashboard' }]}>
      <h1 className="mb-4 text-3xl font-extrabold">Access audit</h1>
      {!formattedEvents.length ? (
        <EmptyState title="No audit events yet" description="Role grants and suspensions will appear here." />
      ) : (
        <div className="space-y-3">
          {formattedEvents.map((e) => (
            <Card key={e.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={e.tone}>{e.actionLabel}</Badge>
                  <span className="text-xs text-mut">{e.action}</span>
                </div>
                <time dateTime={e.createdAtIso} className="text-xs text-mut">
                  {e.timestamp}
                </time>
              </div>
              <p className="mt-2 text-sm">
                <span className="font-semibold">{e.actorName}</span>
                {e.targetName ? (
                  <>
                    <span className="text-mut"> → </span>
                    <span className="font-semibold">{e.targetName}</span>
                  </>
                ) : null}
              </p>
              {e.metaSummary ? (
                <div className="mt-2 text-xs text-mut">
                  <p>{e.metaSummary}</p>
                  {e.metaJson ? (
                    <details className="mt-1">
                      <summary className="cursor-pointer font-medium text-ink hover:underline">
                        View JSON
                      </summary>
                      <pre className="mt-1 overflow-x-auto rounded-lg border border-line bg-bg p-2 text-xs text-ink">
                        {e.metaJson}
                      </pre>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </ModuleChrome>
  );
}
