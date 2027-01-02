import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  ListPagination,
  ListToolbar,
  LandingHero,
  ModuleChrome,
  ListViewBar,
  Search,
  buildQueryHref,
  listRange,
  listTotalPages,
  nextSortDir,
  parseListQuery,
  parseListView,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { CreateEventDrawer } from '../components/CreateEventDrawer';
import { PulseEventBoard, type PulseEventRow } from '../components/PulseEventBoard';
import { fetchRegisteredCounts } from '../lib/event-counts';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { PULSE_COLOR, PULSE_NAV } from '../lib/nav';

const PULSE_SORTS = ['title', 'starts_at', 'location', 'capacity'] as const;

export default async function PulseHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; pageSize?: string; view?: string; sort?: string; dir?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const q = params.q?.trim();
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, PULSE_SORTS, 'starts_at');
  const dir = parseSortDir(params.dir, 'asc');
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  let query = supabase
    .from('pulse_events')
    .select('*', { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .range(from, to);
  if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  const [{ data: events, count }, permissions] = await Promise.all([
    query,
    getUserPermissions(user.id),
  ]);
  const eventRows = (events as PulseEventRow[]) ?? [];
  const countResult = await fetchRegisteredCounts(
    supabase,
    eventRows.map((event) => event.id),
  );
  const eventsWithCounts: PulseEventRow[] = eventRows.map((event) => ({
    ...event,
    pulse_registrations: [{ count: countResult.ok ? (countResult.counts.get(event.id) ?? 0) : 0 }],
  }));
  const inbox = await loadCampusInboxPreview(user.id);
  const canOrganize =
    permissions.includes('pulse.organize') || permissions.includes('pulse.admin');
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  const listParams = { q, pageSize, view, sort, dir };
  if (totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/pulse', { ...listParams, page: totalPages }));
  }
  const sortHref = (column: (typeof PULSE_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/pulse', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });

  return (
    <ModuleChrome title="Pulse" moduleId="pulse" color={PULSE_COLOR} homeHref="/pulse" currentPath="/pulse" nav={PULSE_NAV} permissions={permissions} {...inbox}>
      <LandingHero
        kicker="Pulse"
        title="Events"
        description="Browse campus events, register, and join the waiting list when a session is full."
        module="pulse"
        color={PULSE_COLOR}
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Calendar</p>
            <p className="mt-2 text-lg font-bold text-white">
              {totalCount} {totalCount === 1 ? 'event' : 'events'}
            </p>
            <p className="mt-2 text-sm text-white/85">
              {canOrganize ? 'Create an event when you are ready.' : 'Open an event for details and registration.'}
            </p>
          </>
        }
      />
      <ListViewBar
        pathname="/pulse"
        view={view}
        params={listParams}
        label="Events view"
        leading={
          <Search label="Search events" placeholder="Search events" defaultValue={q}>
            <input type="hidden" name="pageSize" value={String(pageSize)} />
            {view === 'cards' ? <input type="hidden" name="view" value="cards" /> : null}
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="dir" value={dir} />
          </Search>
        }
        actions={canOrganize ? <CreateEventDrawer /> : null}
      />
      <ListToolbar action="/pulse" pageSize={pageSize} totalCount={totalCount} noun="events" hidden={{ q, view, sort, dir }} />
      <PulseEventBoard
        events={eventsWithCounts}
        view={view}
        sort={sort}
        dir={dir}
        sortHref={sortHref}
      />
      <ListPagination pathname="/pulse" page={page} pageSize={pageSize} totalCount={totalCount} params={listParams} noun="events" />
    </ModuleChrome>
  );
}
