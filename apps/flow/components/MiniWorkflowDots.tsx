import type { PipelineStep, PipelineStepState } from '../lib/workflow';

interface MiniWorkflowDotsProps {
  steps: PipelineStep[];
}

export const MiniWorkflowDots = ({ steps }: MiniWorkflowDotsProps) => (
  <span className="inline-flex items-center gap-1.5" aria-label="Workflow progress">
    {steps.map((step) => (
      <span key={step.id} className="inline-flex flex-col items-center gap-0.5">
        <span className={dotClass(step.state)} title={`${step.label}: ${step.state}`} />
        <span className="text-[9px] font-semibold uppercase tracking-wide text-mut">{step.label.slice(0, 3)}</span>
      </span>
    ))}
  </span>
);

const dotClass = (state: PipelineStepState) => {
  const base = 'h-2.5 w-2.5 rounded-full';
  if (state === 'complete') return `${base} bg-success`;
  if (state === 'current') return `${base} bg-primary ring-2 ring-primary/30`;
  if (state === 'rejected') return `${base} bg-danger`;
  if (state === 'skipped') return `${base} bg-line opacity-40`;
  return `${base} bg-line`;
};