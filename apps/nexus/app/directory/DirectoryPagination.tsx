import Link from 'next/link';
import { Button } from '@campuz360/ui';
import { buildDirectoryHref, getPaginationRange } from '../../lib/directory';

interface DirectoryPaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  query: string;
}

export function DirectoryPagination({
  page,
  totalPages,
  totalCount,
  pageSize,
  query,
}: DirectoryPaginationProps) {
  if (totalCount === 0) return null;

  const { from, to } = getPaginationRange(page, pageSize);
  const start = from + 1;
  const end = Math.min(to + 1, totalCount);
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;
  const unitLabel = totalCount === 1 ? 'user' : 'users';

  return (
    <nav
      aria-label="Directory pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"
    >
      <p className="text-sm text-mut">
        Showing {start}–{end} of {totalCount} {unitLabel}
      </p>
      <div className="flex items-center gap-2">
        {hasPrevious ? (
          <Button asChild variant="outline" size="sm">
            <Link href={buildDirectoryHref({ q: query, page: page - 1 })}>Previous</Link>
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled aria-disabled="true">
            Previous
          </Button>
        )}
        <span className="px-2 text-sm text-mut">
          Page {page} of {totalPages}
        </span>
        {hasNext ? (
          <Button asChild variant="outline" size="sm">
            <Link href={buildDirectoryHref({ q: query, page: page + 1 })}>Next</Link>
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled aria-disabled="true">
            Next
          </Button>
        )}
      </div>
    </nav>
  );
}
