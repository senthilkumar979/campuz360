import { redirect } from 'next/navigation';
import { createClient, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import {
  EmptyState,
  ListPagination,
  ListToolbar,
  ModuleChrome,
  PageIntro,
  listRange,
  listTotalPages,
  parseListQuery,
} from '@campuz360/ui';
import { LeaveTaskCard } from '../../components/LeaveRequestCard';
import { ActionError } from '../../components/ActionError';
import { decideLeaveAction } from '../actions';
import { loadCampusInboxPreview } from '../../lib/inbox-preview';
import { flowNav } from '../../lib/nav';
import { flowActionErrorMessage } from '../../lib/action-feedback';
import { requireFlowActiveUser } from '../../lib/flow-actions/active-user';

interface TaskRow {
  id: string;
  date_from: string;
  date_to: string;
  reason: string;
  current_stage: string;
  status: string;
  profiles?: { display_name: string | null } | null;
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; decisionError?: string }>;
}) {
  const user = await requireFlowActiveUser();
  const canApprove =
    (await userHasPermission(user.id, 'flow.leave.approve')) || (await userHasPermission(user.id, 'flow.admin'));
  if (!canApprove) redirect('/');
  const params = await searchParams;
  const { page, pageSize } = parseListQuery(params);
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  const { data, count } = await supabase
    .from('flow_requests')
    .select('*, profiles:requester_id(display_name)', { count: 'exact' })
    .in('status', ['pending', 'advisor_approved'])
    .order('created_at', { ascending: true })
    .range(from, to);
  const tasks = (data ?? []) as TaskRow[];
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  if (totalCount > 0 && page > totalPages) redirect(`/tasks?pageSize=${pageSize}&page=${totalPages}`);
  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Flow" moduleId="flow" color="#0095c7" homeHref="/flow" currentPath="/flow/tasks" nav={flowNav(canApprove)} permissions={permissions} {...inbox}>
      <PageIntro
        kicker="Flow"
        title="My tasks"
        description="Review pending leave, add an optional comment, and approve or reject from one queue."
      />
      <ListToolbar action="/flow/tasks" pageSize={pageSize} totalCount={totalCount} noun="tasks" />
      <ActionError message={flowActionErrorMessage(params.decisionError)} />
      {!tasks.length ? (
        <EmptyState title="No pending tasks" description="The approval queue is clear." />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <LeaveTaskCard key={task.id} task={task} formAction={decideLeaveAction} />
          ))}
        </div>
      )}
      <ListPagination pathname="/flow/tasks" page={page} pageSize={pageSize} totalCount={totalCount} params={{ pageSize }} noun="tasks" />
    </ModuleChrome>
  );
}
