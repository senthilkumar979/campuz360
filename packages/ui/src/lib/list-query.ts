export const LIST_PAGE_SIZES = [10, 20, 25] as const;
export type ListPageSize = (typeof LIST_PAGE_SIZES)[number];

export type ListView = 'table' | 'cards';
export type SortDir = 'asc' | 'desc';

export interface ListQuery {
  page: number;
  pageSize: ListPageSize;
}

function firstParam(value?: string | string[]): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function parsePageSize(value?: string | string[]): ListPageSize {
  const parsed = Number.parseInt(firstParam(value), 10);
  return LIST_PAGE_SIZES.includes(parsed as ListPageSize) ? (parsed as ListPageSize) : 10;
}

export function parsePage(value?: string | string[]): number {
  const raw = firstParam(value).trim();
  if (!/^\d+$/.test(raw)) return 1;
  return Math.max(1, Number.parseInt(raw, 10));
}

export function parseListQuery(raw: {
  page?: string | string[];
  pageSize?: string | string[];
}): ListQuery {
  return { page: parsePage(raw.page), pageSize: parsePageSize(raw.pageSize) };
}

export function parseListView(value?: string | string[]): ListView {
  return firstParam(value) === 'cards' ? 'cards' : 'table';
}

export function parseSortColumn(value: string | string[] | undefined, allowed: readonly string[], fallback: string) {
  const raw = firstParam(value);
  return allowed.includes(raw) ? raw : fallback;
}

export function parseSortDir(value: string | string[] | undefined, fallback: SortDir): SortDir {
  const raw = firstParam(value);
  return raw === 'asc' || raw === 'desc' ? raw : fallback;
}

export function nextSortDir(column: string, activeColumn: string, activeDir: SortDir, fallback: SortDir): SortDir {
  if (column !== activeColumn) return fallback;
  return activeDir === 'asc' ? 'desc' : 'asc';
}

export function compareSortValues(left: string | number, right: string | number, dir: SortDir) {
  const result =
    typeof left === 'number' && typeof right === 'number'
      ? left - right
      : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
  return dir === 'asc' ? result : -result;
}

export function listRange(page: number, pageSize: number) {
  const safePage = Math.max(1, Math.floor(page));
  const from = (safePage - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

export function listTotalPages(totalCount: number, pageSize: number) {
  return Math.max(1, Math.ceil(Math.max(0, totalCount) / pageSize));
}

export function buildQueryHref(
  pathname: string,
  params: Record<string, string | number | undefined | null>,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'page' && Number(value) <= 1) continue;
    if (key === 'pageSize' && Number(value) === 10) continue;
    if (key === 'view' && value === 'table') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}
