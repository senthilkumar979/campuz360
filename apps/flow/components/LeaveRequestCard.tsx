import type { ReactNode } from 'react';
import Link from 'next/link';
import { Badge, Button, ItemCard, formatCampusDate, formatCampusDateTime, type CampusFormAction } from '@campuz360/ui';
import { LeaveTaskActions } from './LeaveTaskActions';
import { MiniWorkflowDots } from './MiniWorkflowDots';
import { buildPipelineSteps, leaveDayCount, statusLabel, statusTone } from '../lib/workflow';
import { leaveTypeLabel } from '../lib/leave-types';

const FLOW_ACCENT = '#0095c7';

export interface LeaveRequestCardData {
  id: string;
  type?: string;
  date_from: string;
  date_to: string;
  reason: string;
  status: string;
  current_stage?: string;
  created_at?: string;
}

interface LeaveRequestCardProps {
  request: LeaveRequestCardData;
  eyebrow?: string;
  pipelineEvents?: { action: string; stage: string }[];
  actions?: ReactNode | null;
  className?: string;
  showReason?: boolean;
}

export const LeaveRequestCard = ({
  request,
  eyebrow = 'Leave request',
  pipelineEvents = [],
  actions,
  className,
  showReason = false,
}: LeaveRequestCardProps) => {
  const footerActions =
    actions === null
      ? undefined
      : (actions ?? (
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={`/requests/${request.id}`}>
              <FlowGlyph />
              View flow
            </Link>
          </Button>
        ));
  const days = leaveDayCount(request.date_from, request.date_to);
  const pipeline = buildPipelineSteps(
    { ...request, current_stage: request.current_stage ?? 'submitted' },
    pipelineEvents,
  );

  return (
    <ItemCard
      className={className}
      accent={FLOW_ACCENT}
      eyebrow={eyebrow}
      title={
        <Link href={`/requests/${request.id}`} className="hover:text-primary-dark hover:underline">
          {leaveTypeLabel(request.type)}
        </Link>
      }
      badge={<Badge tone={statusTone(request.status)}>{statusLabel(request.status)}</Badge>}
      actions={footerActions}
    >
      <DateRangeStrip from={request.date_from} to={request.date_to} days={days} />
      {showReason ? <p className="mt-3 break-words font-medium text-ink">{request.reason}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3">
        <MiniWorkflowDots steps={pipeline} />
        {request.created_at ? (
          <p className="text-xs text-mut">Submitted {formatCampusDateTime(request.created_at)}</p>
        ) : null}
      </div>
    </ItemCard>
  );
};

interface LeaveTaskCardProps {
  task: LeaveRequestCardData & { profiles?: { display_name: string | null } | null };
  formAction: CampusFormAction;
}

export const LeaveTaskCard = ({ task, formAction }: LeaveTaskCardProps) => {
  const days = leaveDayCount(task.date_from, task.date_to);
  const requester = task.profiles?.display_name ?? 'Student';

  return (
    <ItemCard
      accent={FLOW_ACCENT}
      eyebrow="Approval task"
      title={
        <Link href={`/requests/${task.id}`} className="hover:text-primary-dark hover:underline">
          {leaveTypeLabel(task.type)}
        </Link>
      }
      badge={
        <>
          <Badge>{requester}</Badge>
          <Badge tone="warn">{task.current_stage ?? 'advisor'}</Badge>
        </>
      }
    >
      <DateRangeStrip from={task.date_from} to={task.date_to} days={days} />
      <LeaveTaskActions requestId={task.id} requester={requester} formAction={formAction} />
    </ItemCard>
  );
};

const DateRangeStrip = ({ from, to, days }: { from: string; to: string; days: number }) => (
  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
    <DateChip label="From" value={formatCampusDate(from)} />
    <span className="inline-flex min-w-[4.5rem] flex-col items-center px-1 text-center">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mut">Duration</span>
      <span className="text-sm font-bold text-primary-dark">
        {days} day{days === 1 ? '' : 's'}
      </span>
    </span>
    <DateChip label="To" value={formatCampusDate(to)} />
  </div>
);

const DateChip = ({ label, value }: { label: string; value: string }) => (
  <div
    aria-label={`${label} ${value}`}
    className="min-w-[6.5rem] flex-1 rounded-2xl border border-line bg-bg/80 px-3 py-2 text-center sm:min-w-[7rem] sm:flex-none"
  >
    <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-mut">{label}</span>
    <span className="mt-0.5 block text-sm font-bold text-ink">{value}</span>
  </div>
);

const FlowGlyph = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4 6h4v3H4zM12 4h4v4h-4zM12 12h4v4h-4zM4 13h4v3H4z" strokeLinejoin="round" />
    <path d="M8 7.5h2M10 8v4M10 12h2" strokeLinecap="round" />
  </svg>
);