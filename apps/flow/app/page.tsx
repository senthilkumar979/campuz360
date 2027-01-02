import { redirect } from 'next/navigation';
import { createClient, getUserPermissions } from '@campuz360/auth/server';
import {
  Button,
  CampusFlashToasts,
  EmptyState,
  ListPagination,
  ListToolbar,
  LandingHero,
  ModuleChrome,
  ListViewBar,
  buildQueryHref,
  listRange,
  listTotalPages,
  parseListQuery,
  parseListView,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { LeaveRequestModal } from '../components/LeaveRequestModal';
import { LeaveRequestCard } from '../components/LeaveRequestCard';
import { FLOW_SORTS, FlowRequestsTable } from '../components/FlowRequestsTable';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { flowNav } from '../lib/nav';
import { requireFlowActiveUser } from '../lib/flow-actions/active-user';

const STATUS_FILTERS = ['', 'pending', 'advisor_approved', 'completed', 'rejected'] as const;

export default async function FlowHome({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    page?: string;
    pageSize?: string;
    view?: string;
    sort?: string;
    dir?: string;
    leaveError?: string;
    leaveSuccess?: string;
  }>;
}) {
  const user = await requireFlowActiveUser();
  const params = await searchParams;
  const status = STATUS_FILTERS.find((value) => value === params.status);
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const parsedSort = parseSortColumn(params.sort, FLOW_SORTS, 'created_at');
  const sort = FLOW_SORTS.find((column) => column === parsedSort) ?? 'created_at';
  const dir = parseSortDir(params.dir, 'desc');
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  let query = supabase
    .from('flow_requests')
    .select('*', { count: 'exact' })
    .eq('requester_id', user.id)
    .order(sort, { ascending: dir === 'asc' })
    .range(from, to);
  if (status) query = query.eq('status', status);
  const [{ data: requests, count }, permissions] = await Promise.all([
    query,
    getUserPermissions(user.id),
  ]);
  const inbox = await loadCampusInboxPreview(user.id);
  const canApprove =
    permissions.includes('flow.leave.approve') || permissions.includes('flow.admin');
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  const listParams = { status, pageSize, view, sort, dir };
  if (totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/flow', { ...listParams, page: totalPages }));
  }
  return (
    <ModuleChrome title="Flow" moduleId="flow" color="#0095c7" homeHref="/flow" currentPath="/flow" nav={flowNav(canApprove)} permissions={permissions} {...inbox}>
      <CampusFlashToasts
        message={params.leaveSuccess === '1' ? 'Leave request submitted.' : null}
        clearHref="/flow"
      />
      <LandingHero
        kicker="Flow"
        title="Leave requests"
        description="Submit leave, follow status, and open history for each request."
        module="flow"
        color="#0095c7"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Your queue</p>
            <p className="mt-2 text-lg font-bold text-white">
              {totalCount} {totalCount === 1 ? 'request' : 'requests'}
            </p>
            <p className="mt-2 text-sm text-white/85">
              {canApprove ? 'You can also review pending tasks.' : 'Approvers act from My tasks when assigned.'}
            </p>
          </>
        }
      />
      <ListViewBar
        pathname="/flow"
        view={view}
        params={listParams}
        label="Leave requests view"
        leading={STATUS_FILTERS.map((value) => (
          <Button key={value || 'all'} asChild size="sm" variant={status === value || (!status && !value) ? 'primary' : 'outline'}>
            <a href={buildQueryHref('/flow', { ...listParams, status: value || undefined, page: 1 })}>{value || 'all'}</a>
          </Button>
        ))}
        actions={<LeaveRequestModal errorCode={params.leaveError} success={params.leaveSuccess === '1'} />}
      />
      <ListToolbar action="/flow" pageSize={pageSize} totalCount={totalCount} noun="requests" hidden={{ status, view, sort, dir }} />
      {!requests?.length ? (
        <EmptyState title="All caught up!" description="No requests yet." />
      ) : view === 'cards' ? (
        <div className="space-y-3">
          {requests.map((request) => (
            <LeaveRequestCard key={request.id} request={request} />
          ))}
        </div>
      ) : (
        <FlowRequestsTable
          requests={requests}
          params={{ status, pageSize, view }}
          sort={sort}
          dir={dir}
        />
      )}
      <ListPagination pathname="/flow" page={page} pageSize={pageSize} totalCount={totalCount} params={listParams} noun="requests" />
    </ModuleChrome>
  );
}
