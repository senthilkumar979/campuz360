import { buildQueryHref, listRange } from '../lib/list-query';

interface ListPaginationProps {
  pathname: string;
  page: number;
  pageSize: number;
  totalCount: number;
  params?: Record<string, string | number | undefined>;
  noun?: string;
  pageKey?: string;
}

export const ListPagination = ({
  pathname,
  page,
  pageSize,
  totalCount,
  params = {},
  noun = 'items',
  pageKey = 'page',
}: ListPaginationProps) => {
  if (totalCount === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const { from, to } = listRange(page, pageSize);
  const start = from + 1;
  const end = Math.min(to + 1, totalCount);
  const hrefFor = (nextPage: number) =>
    buildQueryHref(pathname, { ...params, pageSize, [pageKey]: nextPage });

  return (
    <nav
      aria-label={`${noun} pagination`}
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3"
    >
      <p className="text-sm text-mut">
        Showing {start}–{end} of {totalCount} {noun}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <a
            href={hrefFor(page - 1)}
            aria-label={`Previous ${noun} page`}
            className="rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink hover:border-primary"
          >
            Previous
          </a>
        ) : (
          <span className="rounded-xl border border-line px-3 py-2 text-sm font-semibold text-mut opacity-50">
            Previous
          </span>
        )}
        <span className="px-2 text-sm font-semibold text-ink">
          Page {page} of {totalPages}
        </span>
        {page < totalPages ? (
          <a
            href={hrefFor(page + 1)}
            aria-label={`Next ${noun} page`}
            className="rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink hover:border-primary"
          >
            Next
          </a>
        ) : (
          <span className="rounded-xl border border-line px-3 py-2 text-sm font-semibold text-mut opacity-50">
            Next
          </span>
        )}
      </div>
    </nav>
  );
};
