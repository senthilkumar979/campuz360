import Link from 'next/link';
import { CampusModuleIcon, formatCampusDateRange, formatCampusDateTime } from '@campuz360/ui';
import { leaveDayCount } from '../lib/workflow';

interface LeaveWindowCellProps {
  id: string;
  dateFrom: string;
  dateTo: string;
  createdAt?: string;
}

export const LeaveWindowCell = ({ id, dateFrom, dateTo, createdAt }: LeaveWindowCellProps) => {
  const days = leaveDayCount(dateFrom, dateTo);

  return (
    <div className="flex min-w-56 max-w-md items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
        <CampusModuleIcon name="flow" className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          <Link href={`/requests/${id}`} className="hover:text-primary-dark">
            {formatCampusDateRange(dateFrom, dateTo)}
          </Link>
        </p>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mut">
          {days} day{days === 1 ? '' : 's'}
          {createdAt ? ` · submitted ${formatCampusDateTime(createdAt)}` : ''}
        </p>
      </div>
    </div>
  );
};
