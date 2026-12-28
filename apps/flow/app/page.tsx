import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  CampusToastForm,
  DialogFormFooter,
  FormModal,
  Input,
  Label,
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
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { submitLeaveAction } from './actions';
import { LeaveRequestCard } from '../components/LeaveRequestCard';
import { LeaveWindowCell } from '../components/LeaveWindowCell';
import { MiniWorkflowDots } from '../components/MiniWorkflowDots';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { flowNav } from '../lib/nav';
import { buildPipelineSteps, statusLabel, statusTone } from '../lib/workflow';

const FLOW_SORTS = ['date_from', 'date_to', 'reason', 'status', 'created_at'] as const;

const STATUS_FILTERS = ['', 'pending', 'completed', 'rejected'] as const;

const FlowIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4 6h4v3H4zM12 4h4v4h-4zM12 12h4v4h-4zM4 13h4v3H4z" strokeLinejoin="round" />
    <path d="M8 7.5h2M10 8v4M10 12h2" strokeLinecap="round" />
  </svg>
);

export default async function FlowHome({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; pageSize?: string; view?: string; sort?: string; dir?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const status = params.status;
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, FLOW_SORTS, 'created_at');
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
  const sortHref = (column: (typeof FLOW_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/flow', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });

  return (
    <ModuleChrome title="Flow" moduleId="flow" color="#0095c7" homeHref="/flow" currentPath="/flow" nav={flowNav(canApprove)} permissions={permissions} {...inbox}>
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
        actions={
          <FormModal inline label="New leave request" title="Submit leave request">
            <CampusToastForm
              action={submitLeaveAction}
              className="grid gap-3 md:grid-cols-2"
              loading="Submitting leave..."
              success={{ title: 'Leave request submitted', description: 'Your request is pending advisor approval.' }}
              error={{ title: 'Could not submit leave', description: 'Please try again in a moment.' }}
            >
              <div className="space-y-1">
                <Label htmlFor="leave-from">Leave start date</Label>
                <Input id="leave-from" name="dateFrom" type="date" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="leave-to">Leave end date</Label>
                <Input id="leave-to" name="dateTo" type="date" required />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="leave-reason">Leave reason</Label>
                <Input id="leave-reason" name="reason" required placeholder="Reason is required" />
              </div>
              <DialogFormFooter className="md:col-span-2" primary={<Button type="submit">Submit</Button>} />
            </CampusToastForm>
          </FormModal>
        }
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
        <DataTable
          caption="Leave requests"
          columns={[
            { id: 'leave', header: 'Leave window', sortable: true, sortHref: sortHref('date_from', 'asc'), sortDirection: sort === 'date_from' ? dir : false },
            { id: 'reason', header: 'Reason', sortable: true, sortHref: sortHref('reason', 'asc'), sortDirection: sort === 'reason' ? dir : false },
            { id: 'flow', header: 'Approval flow' },
            { id: 'status', header: 'Status', sortable: true, sortHref: sortHref('status', 'asc'), sortDirection: sort === 'status' ? dir : false },
            { id: 'actions', header: 'Timeline' },
          ]}
          rows={requests.map((request) => {
            const pipeline = buildPipelineSteps(request, []);
            return {
              id: request.id,
              cells: {
                leave: (
                  <LeaveWindowCell
                    id={request.id}
                    dateFrom={request.date_from}
                    dateTo={request.date_to}
                    createdAt={request.created_at}
                  />
                ),
                reason: (
                  <Link href={`/requests/${request.id}`} className="font-medium text-primary-dark hover:underline">
                    {request.reason}
                  </Link>
                ),
                flow: <MiniWorkflowDots steps={pipeline} />,
                status: <Badge tone={statusTone(request.status)}>{statusLabel(request.status)}</Badge>,
                actions: (
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <Link href={`/requests/${request.id}`}>
                      <FlowIcon />
                      View flow
                    </Link>
                  </Button>
                ),
              },
              sortValues: {
                leave: request.date_from,
                reason: request.reason,
                status: request.status,
              },
            };
          })}
        />
      )}
      <ListPagination pathname="/flow" page={page} pageSize={pageSize} totalCount={totalCount} params={listParams} noun="requests" />
    </ModuleChrome>
  );
}
