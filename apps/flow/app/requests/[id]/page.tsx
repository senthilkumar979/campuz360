import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { Button, Card, ModuleChrome, PageIntro, formatCampusDateTime } from '@campuz360/ui';
import { LeaveRequestCard } from '../../../components/LeaveRequestCard';
import { ApprovalTimeline } from '../../../components/ApprovalTimeline';
import { LeaveWorkflowChart } from '../../../components/LeaveWorkflowChart';
import { loadCampusInboxPreview } from '../../../lib/inbox-preview';
import { flowNav } from '../../../lib/nav';
import { buildPipelineSteps } from '../../../lib/workflow';

export default async function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const canApprove =
    (await userHasPermission(user.id, 'flow.leave.approve')) || (await userHasPermission(user.id, 'flow.admin'));
  const { id } = await params;
  const supabase = await createClient();
  const { data: req } = await supabase
    .from('flow_requests')
    .select('*, profiles:requester_id(display_name)')
    .eq('id', id)
    .single();
  if (!req) notFound();

  const { data: history } = await supabase
    .from('flow_approval_events')
    .select('*, profiles:actor_id(display_name)')
    .eq('request_id', id)
    .order('created_at');
  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);
  const steps = buildPipelineSteps(req, history ?? []);
  return (
    <ModuleChrome title="Flow" moduleId="flow" color="#0095c7" homeHref="/flow" currentPath="/flow" nav={flowNav(canApprove)} permissions={permissions} {...inbox}>
      <div className="mb-4">
        <Button asChild size="sm" variant="outline">
          <Link href="/">← Back to leave requests</Link>
        </Button>
      </div>
      <PageIntro
        kicker="Leave workflow"
        title="Request timeline"
        description="Track each approval stage from submission through advisor and registrar review."
      />
      <LeaveRequestCard
        className="mb-5"
        request={req}
        eyebrow={req.profiles?.display_name ?? 'Requester'}
        pipelineEvents={history ?? []}
        actions={null}
      />
      <LeaveWorkflowChart steps={steps} />
      <Card className="mt-5 rounded-2xl bg-bg/60">
        <p className="text-sm text-mut">
          <span className="font-semibold text-ink">Current stage:</span> {req.current_stage} ·{' '}
          <span className="font-semibold text-ink">Filed:</span> {formatCampusDateTime(req.created_at)}
        </p>
      </Card>
      <ApprovalTimeline events={history ?? []} />
    </ModuleChrome>
  );
}