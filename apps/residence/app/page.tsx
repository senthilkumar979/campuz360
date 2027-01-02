import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusDateStamp,
  CampusToastForm,
  DataTable,
  DialogFormFooter,
  FormModal,
  Input,
  ItemCard,
  ListPagination,
  ListToolbar,
  LandingHero,
  ModuleChrome,
  ListViewBar,
  buildQueryHref,
  listRange,
  listTotalPages,
  nextSortDir,
  parseListQuery,
  parseListView,
  parsePage,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { createBuildingAction, roomChangeAction } from './actions';
import { AlertTitleCell } from '../components/AlertTitleCell';
import { BuildingCard } from '../components/BuildingCard';
import { BuildingNameCell } from '../components/BuildingNameCell';
import { ChangeRequestItemCard } from '../components/ChangeRequestItemCard';
import { loadChangeRequests } from '../lib/change-requests-data';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { RESIDENCE_ACCENT, RESIDENCE_NAV } from '../lib/nav';

const ALERT_SORTS = ['title', 'created_at'] as const;
const BUILDING_SORTS = ['name'] as const;

export default async function ResidenceHome({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    alerts?: string;
    view?: string;
    sort?: string;
    dir?: string;
    alertSort?: string;
    alertDir?: string;
  }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const alertPage = parsePage(params.alerts);
  const alertSort = parseSortColumn(params.alertSort, ALERT_SORTS, 'created_at');
  const alertDir = parseSortDir(params.alertDir, 'desc');
  const buildingSort = parseSortColumn(params.sort, BUILDING_SORTS, 'name');
  const buildingDir = parseSortDir(params.dir, 'asc');
  const alertRange = listRange(alertPage, pageSize);
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  const [
    permissions,
    { data: buildings, count },
    { data: myAlloc },
    { data: profiles },
    { data: announcements, count: alertCount },
    myChangeRequests,
  ] = await Promise.all([
    getUserPermissions(user.id),
    supabase
      .from('residence_buildings')
      .select('*, residence_rooms(*, residence_allocations(*))', { count: 'exact' })
      .order(buildingSort, { ascending: buildingDir === 'asc' })
      .range(from, to),
    supabase
      .from('residence_allocations')
      .select('*, residence_rooms(*, residence_buildings(name))')
      .eq('resident_id', user.id)
      .is('checked_out_at', null)
      .maybeSingle(),
    supabase.from('profiles').select('id, display_name').limit(50),
    supabase
      .from('residence_announcements')
      .select('*', { count: 'exact' })
      .order(alertSort, { ascending: alertDir === 'asc' })
      .range(alertRange.from, alertRange.to),
    loadChangeRequests(supabase, {
      userId: user.id,
      isAdmin: false,
      statusFilter: 'all',
      from: 0,
      to: 4,
    }),
  ]);
  const isAdmin = permissions.includes('residence.admin');
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  const buildingListParams = { pageSize, view, sort: buildingSort, dir: buildingDir, alerts: alertPage > 1 ? alertPage : undefined, alertSort, alertDir };
  if (isAdmin && totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/residence', { ...buildingListParams, page: totalPages }));
  }
  const alertTotal = alertCount ?? 0;
  const alertTotalPages = listTotalPages(alertTotal, pageSize);
  const alertListParams = { page, pageSize, view, alertSort, alertDir, sort: buildingSort, dir: buildingDir };
  if (alertTotal > 0 && alertPage > alertTotalPages) {
    redirect(buildQueryHref('/residence', { ...alertListParams, alerts: alertTotalPages }));
  }

  const inbox = await loadCampusInboxPreview(user.id);

  const assignment = myAlloc
    ? `${myAlloc.residence_rooms?.residence_buildings?.name} – ${myAlloc.residence_rooms?.room_number}`
    : 'No active assignment';

  const alertSortHref = (column: (typeof ALERT_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/residence', {
      ...alertListParams,
      alertSort: column,
      alertDir: nextSortDir(column, alertSort, alertDir, fallback),
      alerts: 1,
    });

  const buildingSortHref = (column: (typeof BUILDING_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/residence', {
      ...buildingListParams,
      sort: column,
      dir: nextSortDir(column, buildingSort, buildingDir, fallback),
      page: 1,
    });

  const roomStats = (building: NonNullable<typeof buildings>[number]) => {
    const rooms = building.residence_rooms ?? [];
    const occupied = rooms.filter(
      (room: { residence_allocations?: { checked_out_at: string | null }[] }) =>
        (room.residence_allocations ?? []).some((allocation) => !allocation.checked_out_at),
    ).length;
    return { total: rooms.length, occupied };
  };

  return (
    <ModuleChrome title="Residence" moduleId="residence" color={RESIDENCE_ACCENT} homeHref="/residence" currentPath="/residence" nav={RESIDENCE_NAV} permissions={permissions} {...inbox}>
      <LandingHero
        kicker="Residence"
        title="Housing"
        description="See your room, request a change, and follow building alerts from housing staff."
        module="residence"
        color={RESIDENCE_ACCENT}
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Your room</p>
            <p className="mt-2 text-lg font-bold text-white">{assignment}</p>
            <p className="mt-2 text-sm text-white/85">
              {isAdmin ? 'Admin inventory tools are listed below.' : 'Request a room change if your assignment needs review.'}
            </p>
          </>
        }
      />
      <ItemCard
        className="mb-6"
        accent={RESIDENCE_ACCENT}
        eyebrow="Assignment"
        title={assignment}
        meta={myAlloc ? 'Your current housing placement.' : 'Housing staff can assign a room from inventory.'}
        aside={
          myAlloc?.start_date ? (
            <CampusDateStamp value={myAlloc.start_date} mode="date" variant="compact" label="Since" />
          ) : null
        }
        actions={
          <>
            <FormModal label="Request room change" className="group" icon="none">
              <CampusToastForm
                action={roomChangeAction}
                className="w-full space-y-3"
                loading="Submitting room change..."
                success={{ title: 'Room change requested', description: 'Housing staff will review your request.' }}
                error={{ title: 'Could not submit request', description: 'Please try again in a moment.' }}
              >
                <Input name="reason" aria-label="Room change reason" placeholder="Request room change reason" required />
                <DialogFormFooter
                  className="flex-col-reverse items-stretch sm:flex-row sm:items-center"
                  primary={<Button type="submit" className="w-full sm:w-auto">Submit request</Button>}
                />
              </CampusToastForm>
            </FormModal>
            <Button asChild variant="outline">
              <a href="/residence/change-requests">View requests</a>
            </Button>
          </>
        }
      />
      {myChangeRequests.hasError || myChangeRequests.requests.length > 0 ? (
        <section className="mb-6">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-extrabold tracking-tight">My room-change requests</h2>
            {!myChangeRequests.hasError ? (
              <a href="/residence/change-requests" className="text-sm font-semibold text-blue">
                View all ({myChangeRequests.totalCount})
              </a>
            ) : null}
          </div>
          {myChangeRequests.hasError ? (
            <p className="text-sm text-danger" role="alert">
              Could not load your room-change requests. Please refresh or open Room changes.
            </p>
          ) : (
            <div className="space-y-3">
              {myChangeRequests.requests.map((request) => (
                <ChangeRequestItemCard
                  key={request.id}
                  request={request}
                  eyebrow="My request"
                  title="Your request"
                />
              ))}
            </div>
          )}
        </section>
      ) : null}
      {(announcements ?? []).length || alertTotal > 0 || isAdmin ? (
        <ListViewBar
          pathname="/residence"
          view={view}
          params={{ ...alertListParams, page, alerts: alertPage > 1 ? alertPage : undefined, sort: buildingSort, dir: buildingDir }}
          label="Housing lists view"
          actions={
            isAdmin ? (
              <FormModal inline label="Add building" title="Add building">
                <CampusToastForm
                  action={createBuildingAction}
                  className="w-full space-y-3"
                  loading="Adding building..."
                  success={{ title: 'Building added' }}
                  error={{ title: 'Could not add building', description: 'Please try again in a moment.' }}
                >
                  <Input name="name" aria-label="New building name" placeholder="Building name" required />
                  <Input name="rooms" type="number" aria-label="New building room count" placeholder="Room count" defaultValue={10} />
                  <DialogFormFooter
                    className="flex-col-reverse items-stretch sm:flex-row sm:items-center"
                    primary={<Button type="submit" className="w-full sm:w-auto">Add building</Button>}
                  />
                </CampusToastForm>
              </FormModal>
            ) : null
          }
        />
      ) : null}
      {(announcements ?? []).length || alertTotal > 0 ? (
        <section className="mb-6">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-extrabold tracking-tight">Building alerts</h2>
            <p className="text-sm text-mut">{alertTotal} alerts</p>
          </div>
          <ListToolbar
            action="/residence"
            pageSize={pageSize}
            totalCount={alertTotal}
            noun="alerts"
            hidden={{
              page: String(page),
              view,
              alertSort,
              alertDir,
              sort: buildingSort,
              dir: buildingDir,
            }}
          />
          {!announcements?.length ? (
            <p className="text-sm text-mut">No alerts on this page.</p>
          ) : view === 'cards' ? (
            <div className="space-y-3">
              {announcements.map((announcement) => (
                <ItemCard
                  key={announcement.id}
                  accent={RESIDENCE_ACCENT}
                  eyebrow="Housing alert"
                  title={announcement.title}
                  meta={announcement.content}
                  aside={<CampusDateStamp value={announcement.created_at} variant="compact" label="Posted" />}
                />
              ))}
            </div>
          ) : (
            <DataTable
              caption="Building alerts"
              columns={[
                { id: 'title', header: 'Title', sortable: true, sortHref: alertSortHref('title', 'asc'), sortDirection: alertSort === 'title' ? alertDir : false },
                { id: 'created', header: 'Posted', sortable: true, sortHref: alertSortHref('created_at', 'desc'), sortDirection: alertSort === 'created_at' ? alertDir : false },
              ]}
              rows={(announcements ?? []).map((announcement) => ({
                id: announcement.id,
                cells: {
                  title: <AlertTitleCell title={announcement.title} content={announcement.content} />,
                  created: <CampusDateStamp value={announcement.created_at} variant="compact" />,
                },
                sortValues: {
                  title: announcement.title,
                  created: announcement.created_at ?? '',
                },
              }))}
            />
          )}
          <ListPagination
            pathname="/residence"
            page={alertPage}
            pageSize={pageSize}
            totalCount={alertTotal}
            params={alertListParams}
            noun="alerts"
            pageKey="alerts"
          />
        </section>
      ) : null}
      {isAdmin ? (
        <>
          <div className="mb-3">
            <h2 className="text-xl font-extrabold tracking-tight">Buildings</h2>
            <p className="mt-1 text-sm text-mut">Use cards view for room inventory tools.</p>
          </div>
          <ListToolbar
            action="/residence"
            pageSize={pageSize}
            totalCount={totalCount}
            noun="buildings"
            hidden={{ view, sort: buildingSort, dir: buildingDir, alertSort, alertDir, alerts: alertPage > 1 ? String(alertPage) : undefined }}
          />
          {view === 'cards' ? (
            (buildings ?? []).map((building) => (
              <BuildingCard key={building.id} building={building} profiles={profiles ?? []} />
            ))
          ) : (
            <DataTable
              caption="Buildings"
              columns={[
                { id: 'name', header: 'Building', sortable: true, sortHref: buildingSortHref('name', 'asc'), sortDirection: buildingSort === 'name' ? buildingDir : false },
                { id: 'rooms', header: 'Rooms' },
                { id: 'occupied', header: 'Occupied' },
                { id: 'hint', header: 'Inventory' },
              ]}
              rows={(buildings ?? []).map((building) => {
                const stats = roomStats(building);
                return {
                  id: building.id,
                  cells: {
                    name: <BuildingNameCell name={building.name} rooms={stats.total} occupied={stats.occupied} />,
                    rooms: stats.total,
                    occupied: stats.occupied,
                    hint: <Badge tone="success">Cards view for rooms</Badge>,
                  },
                  sortValues: { name: building.name },
                };
              })}
            />
          )}
          <ListPagination pathname="/residence" page={page} pageSize={pageSize} totalCount={totalCount} params={buildingListParams} noun="buildings" />
        </>
      ) : null}
    </ModuleChrome>
  );
}