export const DIRECTORY_PAGE_SIZE = 20;

export const DIRECTORY_NON_ADMIN_SELECT = 'id, display_name, is_active' as const;
export const DIRECTORY_ADMIN_SELECT = 'id, display_name, email, is_active' as const;

export interface DirectoryProfile {
  id: string;
  display_name: string;
  is_active: boolean;
  email?: string | null;
}

export interface DirectoryParams {
  query: string;
  page: number;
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

export function parseDirectoryParams(raw: {
  q?: string | string[];
  page?: string | string[];
}): DirectoryParams {
  const query = firstParam(raw.q).trim();
  const pageRaw = firstParam(raw.page).trim();
  const page = /^\d+$/.test(pageRaw) ? Math.max(1, Number.parseInt(pageRaw, 10)) : 1;
  return { query, page };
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

export function buildDirectoryHref({ q, page }: { q?: string; page?: number }) {
  const params = new URLSearchParams();
  const trimmed = (q ?? '').trim();
  if (trimmed) params.set('q', trimmed);
  if (page && page > 1) params.set('page', String(Math.floor(page)));
  const qs = params.toString();
  return qs ? `/directory?${qs}` : '/directory';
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
