import Link from 'next/link';
import {
  Badge,
  Button,
  DataTable,
  buildQueryHref,
  nextSortDir,
} from '@campuz360/ui';
import { LeaveWindowCell } from './LeaveWindowCell';
import { MiniWorkflowDots } from './MiniWorkflowDots';
import { leaveTypeLabel } from '../lib/leave-types';
import { buildPipelineSteps, statusLabel, statusTone } from '../lib/workflow';

export const FLOW_SORTS = ['type', 'date_from', 'date_to', 'status', 'created_at'] as const;
type FlowSort = (typeof FLOW_SORTS)[number];

interface FlowRequestRow {
  id: string;
  type: string;
  date_from: string;
  date_to: string;
  reason: string;
  status: string;
  current_stage: string;
  created_at: string;
}

interface FlowRequestsTableProps {
  requests: FlowRequestRow[];
  params: { status?: string; pageSize: number; view: string };
  sort: FlowSort;
  dir: 'asc' | 'desc';
}

export function FlowRequestsTable({ requests, params, sort, dir }: FlowRequestsTableProps) {
  const sortHref = (column: FlowSort, fallback: 'asc' | 'desc') =>
    buildQueryHref('/flow', {
      ...params,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });

  return (
    <DataTable
      caption="Leave requests"
      columns={[
        { id: 'leave', header: 'Leave window', sortable: true, sortHref: sortHref('date_from', 'asc'), sortDirection: sort === 'date_from' ? dir : false },
        { id: 'type', header: 'Leave type', sortable: true, sortHref: sortHref('type', 'asc'), sortDirection: sort === 'type' ? dir : false },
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
            type: (
              <Link href={`/requests/${request.id}`} className="font-medium text-primary-dark hover:underline">
                {leaveTypeLabel(request.type)}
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
            type: leaveTypeLabel(request.type),
            status: request.status,
          },
        };
      })}
    />
  );
}

function FlowIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 6h4v3H4zM12 4h4v4h-4zM12 12h4v4h-4zM4 13h4v3H4z" strokeLinejoin="round" />
      <path d="M8 7.5h2M10 8v4M10 12h2" strokeLinecap="round" />
    </svg>
  );
}
