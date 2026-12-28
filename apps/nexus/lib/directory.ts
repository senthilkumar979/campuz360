export const DIRECTORY_PAGE_SIZE = 10;
export const DIRECTORY_PAGE_SIZES = [10, 20, 25] as const;
export const DIRECTORY_STATUSES = ['all', 'active', 'suspended'] as const;
export const DIRECTORY_SORTS = ['display_name', 'email', 'is_active'] as const;
export const DIRECTORY_DEFAULT_SORT = 'display_name';
export const DIRECTORY_DEFAULT_DIR = 'asc' as const;

export const DIRECTORY_NON_ADMIN_SELECT = 'id, display_name, is_active' as const;
export const DIRECTORY_ADMIN_SELECT = 'id, display_name, email, is_active' as const;

export type DirectoryStatus = (typeof DIRECTORY_STATUSES)[number];
export type DirectorySort = (typeof DIRECTORY_SORTS)[number];
export type DirectorySortDir = 'asc' | 'desc';

export interface DirectoryProfile {
  id: string;
  display_name: string;
  is_active: boolean;
  email?: string | null;
}

export interface DirectoryParams {
  query: string;
  status: DirectoryStatus;
  sort: DirectorySort;
  dir: DirectorySortDir;
}

interface RawProfileRow {
  id: string;
  display_name: string;
  is_active: boolean;
  email?: string | null;
}

export function firstParam(value?: string | string[]): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function parseDirectoryPageSize(value?: string | string[]) {
  const parsed = Number.parseInt(firstParam(value), 10);
  return DIRECTORY_PAGE_SIZES.includes(parsed as (typeof DIRECTORY_PAGE_SIZES)[number])
    ? parsed
    : DIRECTORY_PAGE_SIZE;
}

export function parseDirectoryStatus(value?: string | string[]): DirectoryStatus {
  const raw = firstParam(value).trim();
  return DIRECTORY_STATUSES.includes(raw as DirectoryStatus) ? (raw as DirectoryStatus) : 'all';
}

export function parseDirectorySort(value?: string | string[], isAdmin = true): DirectorySort {
  const raw = firstParam(value).trim();
  if (raw === 'email' && !isAdmin) return DIRECTORY_DEFAULT_SORT;
  return DIRECTORY_SORTS.includes(raw as DirectorySort) ? (raw as DirectorySort) : DIRECTORY_DEFAULT_SORT;
}

export function parseDirectoryDir(value?: string | string[]): DirectorySortDir {
  const raw = firstParam(value).trim();
  return raw === 'asc' || raw === 'desc' ? raw : DIRECTORY_DEFAULT_DIR;
}

export function parseDirectoryParams(
  raw: {
    q?: string | string[];
    status?: string | string[];
    sort?: string | string[];
    dir?: string | string[];
  },
  isAdmin = true,
): DirectoryParams {
  return {
    query: firstParam(raw.q).trim(),
    status: parseDirectoryStatus(raw.status),
    sort: parseDirectorySort(raw.sort, isAdmin),
    dir: parseDirectoryDir(raw.dir),
  };
}

export function getPaginationRange(page: number, pageSize = DIRECTORY_PAGE_SIZE) {
  const safePage = Math.max(1, Math.floor(page));
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;
  return { from, to };
}

export function getTotalPages(totalCount: number, pageSize = DIRECTORY_PAGE_SIZE) {
  return Math.max(1, Math.ceil(Math.max(0, totalCount) / pageSize));
}

export function buildDirectoryHref({
  q,
  status,
  sort,
  dir,
}: {
  q?: string;
  status?: DirectoryStatus;
  sort?: DirectorySort;
  dir?: DirectorySortDir;
}) {
  const params = new URLSearchParams();
  const trimmed = (q ?? '').trim();
  if (trimmed) params.set('q', trimmed);
  if (status && status !== 'all') params.set('status', status);
  if (sort && sort !== DIRECTORY_DEFAULT_SORT) params.set('sort', sort);
  if (dir && (dir !== DIRECTORY_DEFAULT_DIR || (sort && sort !== DIRECTORY_DEFAULT_SORT))) {
    params.set('dir', dir);
  }
  const qs = params.toString();
  return qs ? `/directory?${qs}` : '/directory';
}

export function buildDirectorySortHref({
  q,
  status,
  sort,
  dir,
  column,
}: {
  q?: string;
  status?: DirectoryStatus;
  sort: DirectorySort;
  dir: DirectorySortDir;
  column: DirectorySort;
}) {
  const nextDir: DirectorySortDir =
    column !== sort ? (column === 'is_active' ? 'desc' : 'asc') : dir === 'asc' ? 'desc' : 'asc';
  const href = buildDirectoryHref({ q, status, sort: column, dir: nextDir });
  return href === '/directory' ? '/nexus/directory' : `/nexus${href}`;
}

export function getDirectorySelectColumns(isAdmin: boolean) {
  return isAdmin ? DIRECTORY_ADMIN_SELECT : DIRECTORY_NON_ADMIN_SELECT;
}

export function escapeIlikePattern(input: string) {
  return input.replace(/[\\%_]/g, '\\$&');
}

export function buildAdminSearchFilter(query: string): string | null {
  const cleaned = query.replace(/[,()"]+/g, ' ').trim();
  if (!cleaned) return null;
  const term = escapeIlikePattern(cleaned);
  return `display_name.ilike.%${term}%,email.ilike.%${term}%`;
}

export function sanitizeDirectoryRows(rows: RawProfileRow[], isAdmin: boolean): DirectoryProfile[] {
  if (isAdmin) {
    return rows.map((row) => ({
      id: row.id,
      display_name: row.display_name,
      is_active: row.is_active,
      email: row.email ?? null,
    }));
  }

  return rows.map((row) => ({
    id: row.id,
    display_name: row.display_name,
    is_active: row.is_active,
  }));
}
