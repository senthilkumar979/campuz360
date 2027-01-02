import { Badge } from '@campuz360/ui';
import type { PipelineStep, PipelineStepState } from '../lib/workflow';

interface LeaveWorkflowChartProps {
  steps: PipelineStep[];
}

export const LeaveWorkflowChart = ({ steps }: LeaveWorkflowChartProps) => (
  <div className="rounded-[28px] border border-line bg-card p-4 shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] sm:p-5 md:overflow-x-auto">
    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">Approval flow</p>
    <ol className="mt-4 flex flex-col gap-0 md:min-w-[36rem] md:flex-row md:items-stretch">
      {steps.map((step, index) => (
        <li key={step.id} className="flex flex-col items-stretch md:flex-1 md:flex-row md:items-center">
          <div className="flex items-center gap-3 md:w-full md:flex-col md:gap-0 md:text-center">
            <StepNode state={step.state} label={step.label} />
            <div className="min-w-0 flex-1 md:flex-initial">
              <p className="text-sm font-bold text-ink md:mt-2">{step.label}</p>
              <p className="mt-0.5 text-xs text-mut md:max-w-[8.5rem]">{step.hint}</p>
            </div>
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
        ? 'border-success bg-success/15 text-success'
        : state === 'rejected'
          ? 'border-danger bg-danger/15 text-danger'
          : state === 'skipped'
            ? 'border-line bg-bg text-mut opacity-60'
            : 'border-line bg-card text-mut';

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
    <Badge tone={tone} className="shrink-0 md:mt-2">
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
          ? 'my-1.5 ml-6 h-5 w-0.5 bg-gradient-to-b from-success via-primary to-line md:mx-1 md:my-0 md:mb-14 md:h-0.5 md:min-w-[2.5rem] md:flex-1 md:bg-gradient-to-r'
          : 'my-1.5 ml-6 h-5 w-0.5 border-l-2 border-dashed border-line md:mx-1 md:my-0 md:mb-14 md:h-0.5 md:w-auto md:min-w-[2.5rem] md:flex-1 md:border-l-0 md:border-t-2'
      }
    />
  );
};