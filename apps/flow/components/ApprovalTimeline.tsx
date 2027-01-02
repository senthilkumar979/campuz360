import { Badge, Card, formatCampusDateTime } from '@campuz360/ui';

export interface ApprovalEventRow {
  id: string;
  action: string;
  stage: string;
  comment: string | null;
  created_at: string;
  profiles?: { display_name: string | null } | null;
}

interface ApprovalTimelineProps {
  events: ApprovalEventRow[];
}

export const ApprovalTimeline = ({ events }: ApprovalTimelineProps) => (
  <section className="mt-6">
  <h2 className="mb-3 text-xl font-extrabold tracking-tight">Decision trail</h2>
  {!events.length ? (
    <p className="text-sm text-mut">No approval events recorded yet.</p>
  ) : (
    <ol className="relative space-y-4 border-l border-line pl-6">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            className={`absolute -left-[1.62rem] flex h-8 w-8 items-center justify-center rounded-full border-2 bg-card ${actionRing(event.action)}`}
            aria-hidden="true"
          >
            <ActionIcon action={event.action} />
          </span>
          <Card className="rounded-2xl py-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-ink">{actionLabel(event.action)}</p>
              <Badge>{event.stage}</Badge>
              <span className="text-xs text-mut">{formatCampusDateTime(event.created_at)}</span>
            </div>
            <p className="mt-1 break-words text-sm text-mut">{event.profiles?.display_name ?? 'Unknown actor'}</p>
            {event.comment ? <p className="mt-2 break-words text-sm text-ink">{event.comment}</p> : null}
          </Card>
        </li>
      ))}
    </ol>
  )}
  </section>
);

const actionLabel = (action: string) => {
  if (action === 'submit') return 'Request submitted';
  if (action === 'approve') return 'Approved';
  if (action === 'reject') return 'Rejected';
  return action;
};

const actionRing = (action: string) => {
  if (action === 'approve') return 'border-success text-success';
  if (action === 'reject') return 'border-danger text-danger';
  return 'border-primary text-primary';
};

const ActionIcon = ({ action }: { action: string }) => {
  if (action === 'approve') {
    return (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M4 8.2 6.6 11 12 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (action === 'reject') {
    return (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M5 5l6 6M11 5 5 11" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 8h10M8 3v10" strokeLinecap="round" />
    </svg>
  );
};