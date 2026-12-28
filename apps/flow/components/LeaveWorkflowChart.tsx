import { Badge } from '@campuz360/ui';
import type { PipelineStep, PipelineStepState } from '../lib/workflow';

interface LeaveWorkflowChartProps {
  steps: PipelineStep[];
}

export const LeaveWorkflowChart = ({ steps }: LeaveWorkflowChartProps) => (
  <div className="overflow-x-auto rounded-[28px] border border-line bg-white p-5 shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">Approval flow</p>
    <ol className="mt-4 flex min-w-[36rem] items-stretch gap-0">
      {steps.map((step, index) => (
        <li key={step.id} className="flex flex-1 items-center">
          <div className="flex w-full flex-col items-center text-center">
            <StepNode state={step.state} label={step.label} />
            <p className="mt-2 text-sm font-bold text-ink">{step.label}</p>
            <p className="mt-0.5 max-w-[8.5rem] text-xs text-mut">{step.hint}</p>
            <StepBadge state={step.state} />
          </div>
          {index < steps.length - 1 ? <StepConnector from={step.state} to={steps[index + 1]?.state ?? 'upcoming'} /> : null}
        </li>
      ))}
    </ol>
  </div>
);

const StepNode = ({ state, label }: { state: PipelineStepState; label: string }) => {
  const ring =
    state === 'current'
      ? 'ring-4 ring-primary/25 border-primary bg-primary text-white'
      : state === 'complete'
        ? 'border-success bg-[#e3f7ec] text-success'
        : state === 'rejected'
          ? 'border-danger bg-[#fde8ee] text-danger'
          : state === 'skipped'
            ? 'border-line bg-bg text-mut opacity-60'
            : 'border-line bg-white text-mut';

  return (
    <div
      className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 ${ring}`}
      aria-label={`${label} step`}
    >
      <StepIcon state={state} />
    </div>
  );
};

const StepIcon = ({ state }: { state: PipelineStepState }) => {
  if (state === 'complete') {
    return (
      <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="m5 10 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (state === 'rejected') {
    return (
      <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
      </svg>
    );
  }
  if (state === 'current') {
    return <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-current" />;
  }
  return <span className="h-2 w-2 rounded-full bg-current opacity-50" />;
};

const StepBadge = ({ state }: { state: PipelineStepState }) => {
  const copy =
    state === 'complete'
      ? 'Done'
      : state === 'current'
        ? 'In review'
        : state === 'rejected'
          ? 'Stopped'
          : state === 'skipped'
            ? 'Skipped'
            : 'Waiting';
  const tone = state === 'complete' ? 'success' : state === 'rejected' ? 'accent' : state === 'current' ? 'default' : 'warn';
  return (
    <Badge tone={tone} className="mt-2">
      {copy}
    </Badge>
  );
};

const StepConnector = ({ from, to }: { from: PipelineStepState; to: PipelineStepState }) => {
  const active = from === 'complete' || from === 'rejected';
  const faded = from === 'skipped' || to === 'skipped';
  return (
    <div
      aria-hidden="true"
      className={
        active && !faded
          ? 'mx-1 mb-14 h-0.5 min-w-[2.5rem] flex-1 bg-gradient-to-r from-success via-primary to-line'
          : 'mx-1 mb-14 h-0.5 min-w-[2.5rem] flex-1 border-t-2 border-dashed border-line'
      }
    />
  );
};