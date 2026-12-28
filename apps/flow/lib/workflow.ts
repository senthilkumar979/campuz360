export type PipelineStepId = 'submit' | 'advisor' | 'registrar' | 'closed';

export type PipelineStepState = 'complete' | 'current' | 'upcoming' | 'rejected' | 'skipped';

export interface PipelineStep {
  id: PipelineStepId;
  label: string;
  hint: string;
  state: PipelineStepState;
}

export interface FlowEventLike {
  action: string;
  stage: string;
}

export interface FlowRequestLike {
  status: string;
  current_stage: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending advisor',
  advisor_approved: 'Pending registrar',
  completed: 'Approved',
  rejected: 'Rejected',
};

export function statusLabel(status: string) {
  return STATUS_LABELS[status] ?? status.replaceAll('_', ' ');
}

export function statusTone(status: string): 'default' | 'success' | 'warn' | 'accent' {
  if (status === 'completed') return 'success';
  if (status === 'rejected') return 'accent';
  if (status === 'advisor_approved') return 'warn';
  return 'default';
}

export function leaveDayCount(dateFrom: string, dateTo: string) {
  const start = Date.parse(dateFrom);
  const end = Date.parse(dateTo);
  if (Number.isNaN(start) || Number.isNaN(end)) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
}

function rejectionStage(events: FlowEventLike[]) {
  const reject = [...events].reverse().find((event) => event.action === 'reject');
  return reject?.stage ?? null;
}

function advisorApproved(events: FlowEventLike[]) {
  return events.some((event) => event.action === 'approve' && event.stage === 'advisor');
}

export function buildPipelineSteps(request: FlowRequestLike, events: FlowEventLike[]): PipelineStep[] {
  const { status, current_stage: stage } = request;
  const rejectedAt = status === 'rejected' ? rejectionStage(events) : null;

  const advisorState = (): PipelineStepState => {
    if (rejectedAt === 'advisor' || (status === 'rejected' && !advisorApproved(events))) return 'rejected';
    if (status === 'pending' && stage === 'advisor') return 'current';
    if (status === 'advisor_approved' || status === 'completed' || rejectedAt === 'registrar' || advisorApproved(events))
      return 'complete';
    return 'upcoming';
  };

  const registrarState = (): PipelineStepState => {
    if (rejectedAt === 'advisor') return 'skipped';
    if (rejectedAt === 'registrar') return 'rejected';
    if (status === 'advisor_approved' && stage === 'registrar') return 'current';
    if (status === 'completed') return 'complete';
    return 'upcoming';
  };

  const closedState = (): PipelineStepState => {
    if (status === 'completed') return 'complete';
    if (status === 'rejected') return 'rejected';
    return 'upcoming';
  };

  const closedLabel = status === 'rejected' ? 'Rejected' : 'Complete';

  return [
    { id: 'submit', label: 'Submitted', hint: 'Request filed', state: 'complete' },
    { id: 'advisor', label: 'Advisor', hint: 'Faculty advisor review', state: advisorState() },
    { id: 'registrar', label: 'Registrar', hint: 'Records office sign-off', state: registrarState() },
    { id: 'closed', label: closedLabel, hint: 'Final outcome', state: closedState() },
  ];
}