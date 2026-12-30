import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { Button, Card, ModuleChrome, PageIntro, formatCampusDateTime } from '@campuz360/ui';
import { LeaveRequestCard } from '../../../components/LeaveRequestCard';
import { ApprovalTimeline } from '../../../components/ApprovalTimeline';
import { LeaveWorkflowChart } from '../../../components/LeaveWorkflowChart';
import { FLOW_ATTACHMENT_BUCKET } from '../../../lib/attachment';
import { loadCampusInboxPreview } from '../../../lib/inbox-preview';
import { flowNav } from '../../../lib/nav';
import { buildPipelineSteps } from '../../../lib/workflow';
import { requireFlowActiveUser } from '../../../lib/flow-actions/active-user';

export default async function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireFlowActiveUser();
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

  let attachmentUrl: string | null = null;
  let attachmentUnavailable = false;
  if (req.attachment_path) {
    if (req.attachment_path.startsWith(`${req.requester_id}/${req.id}/`)) {
      const { data: signed, error: signedError } = await supabase.storage
        .from(FLOW_ATTACHMENT_BUCKET)
        .createSignedUrl(req.attachment_path, 3600);
      if (signedError) {
        console.error('[flow:history] attachment signed URL failed', {
          name: signedError.name,
          message: signedError.message,
        });
        attachmentUnavailable = true;
      } else {
        attachmentUrl = signed.signedUrl;
      }
    } else {
      console.error('[flow:history] attachment path does not match request', { requestId: req.id });
      attachmentUnavailable = true;
    }
  }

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
        showReason
      />
      {req.attachment_path ? (
        <Card className="mb-5 rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold text-ink">Supporting file</p>
            {attachmentUrl ? (
              <Button asChild size="sm" variant="outline">
                <a href={attachmentUrl} download>
                  Download attachment
                </a>
              </Button>
            ) : attachmentUnavailable ? (
              <p role="status" className="text-sm text-mut">
                Download is temporarily unavailable.
              </p>
            ) : null}
          </div>
        </Card>
      ) : null}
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