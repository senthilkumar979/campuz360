'use client';

import { useMemo, type ReactNode } from 'react';
import {
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { SortDir } from '../lib/list-query';

const features = tableFeatures({ rowSortingFeature });
const helper = createColumnHelper<typeof features, DataTableRow>();

export interface DataTableColumn {
  id: string;
  header: string;
  sortable?: boolean;
  sortHref?: string;
  sortDirection?: SortDir | false;
}

export interface DataTableRow {
  id: string;
  cells: Record<string, ReactNode>;
  sortValues?: Record<string, string | number>;
}

interface DataTableProps {
  caption: string;
  columns: DataTableColumn[];
  rows: DataTableRow[];
}

export const DataTable = ({ caption, columns, rows }: DataTableProps) => {
  const columnDefs = useMemo(
    () =>
      helper.columns(
        columns.map((column) =>
          helper.accessor((row) => row.sortValues?.[column.id] ?? '', {
            id: column.id,
            header: () =>
              column.sortable && column.sortHref ? (
                <a
                  href={column.sortHref}
                  aria-label={`Sort ${caption} by ${column.header}`}
                  className="inline-flex items-center gap-1 font-semibold text-ink hover:text-primary-dark"
                >
                  {column.header}
                  <SortGlyph direction={column.sortDirection ?? false} />
                </a>
              ) : (
                column.header
              ),
            cell: ({ row }) => row.original.cells[column.id] ?? '—',
            enableSorting: Boolean(column.sortable),
          }),
        ),
      ),
    [caption, columns],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    manualSorting: true,
    getRowId: (row) => row.id,
  });

  return (
    <div className="overflow-x-auto rounded-[28px] border border-line bg-white shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      <table className="min-w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-bg">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} scope="col" className="border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-mut">
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-b border-line/70 last:border-b-0 hover:bg-bg/70">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 align-top text-ink">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const SortGlyph = ({ direction }: { direction: SortDir | false }) => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M5 6.2 8 3.4l3 2.8" opacity={direction === 'desc' ? 0.35 : 1} />
    <path d="M5 9.8 8 12.6l3-2.8" opacity={direction === 'asc' ? 0.35 : 1} />
  </svg>
);
