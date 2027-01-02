import { z } from 'zod';

export const DEFAULT_CURSOR_PAGE_SIZE = 20;
export const MAX_CURSOR_PAGE_SIZE = 50;
export const MAX_CURSOR_LENGTH = 256;

export type CursorDirection = 'asc' | 'desc';
export type CursorTimestampColumn = 'updated_at' | 'created_at' | 'published_at';
export type TableSyncMode = 'mutable' | 'append_only';

export const cursorPayloadSchema = z
  .object({
    v: z.literal(1),
    t: z.string().datetime({ offset: true }),
    id: z.string().uuid(),
  })
  .strict();

export type CursorPayload = z.infer<typeof cursorPayloadSchema>;

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SyncTableContract {
  module: 'nexus' | 'flow' | 'connect' | 'sphere' | 'residence' | 'pulse';
  table: string;
  mode: TableSyncMode;
  cursorColumn: CursorTimestampColumn;
  defaultDirection: CursorDirection;
  rlsScope: string;
}

export const INCREMENTAL_SYNC_TABLES: readonly SyncTableContract[] = [
  { module: 'nexus', table: 'profiles', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'authenticated' },
  { module: 'nexus', table: 'audit_events', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'desc', rlsScope: 'nexus.audit | nexus.admin' },
  { module: 'flow', table: 'flow_requests', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'requester_id | flow.leave.approve | flow.admin' },
  { module: 'flow', table: 'flow_approval_events', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'asc', rlsScope: 'via parent flow_requests RLS' },
  { module: 'connect', table: 'connect_notifications', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'user_id = auth.uid()' },
  { module: 'connect', table: 'connect_announcements', mode: 'append_only', cursorColumn: 'published_at', defaultDirection: 'desc', rlsScope: 'authenticated' },
  { module: 'sphere', table: 'sphere_communities', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'authenticated' },
  { module: 'sphere', table: 'sphere_posts', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'public or active member' },
  { module: 'sphere', table: 'sphere_comments', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'asc', rlsScope: 'authenticated' },
  { module: 'sphere', table: 'sphere_reports', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'desc', rlsScope: 'sphere.moderate | sphere.admin' },
  { module: 'residence', table: 'residence_allocations', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'resident_id | residence.admin' },
  { module: 'residence', table: 'residence_maintenance', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'resident_id | residence.maintenance | residence.admin' },
  { module: 'residence', table: 'residence_announcements', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'desc', rlsScope: 'authenticated' },
  { module: 'residence', table: 'residence_change_requests', mode: 'append_only', cursorColumn: 'created_at', defaultDirection: 'desc', rlsScope: 'resident_id | residence.admin' },
  { module: 'pulse', table: 'pulse_events', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'authenticated' },
  { module: 'pulse', table: 'pulse_registrations', mode: 'mutable', cursorColumn: 'updated_at', defaultDirection: 'asc', rlsScope: 'user_id | pulse.organize | pulse.admin' },
];

function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function clampCursorPageSize(raw?: number | string | null): number {
  const value = typeof raw === 'string' ? Number.parseInt(raw, 10) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) {
    return DEFAULT_CURSOR_PAGE_SIZE;
  }
  return Math.min(Math.floor(value), MAX_CURSOR_PAGE_SIZE);
}

export function encodeCursor(input: { t: string; id: string }): string {
  const payload = cursorPayloadSchema.parse({ v: 1, t: input.t, id: input.id });
  return toBase64Url(JSON.stringify(payload));
}

export function decodeCursor(raw?: string | null): CursorPayload | null {
  if (!raw || raw.length > MAX_CURSOR_LENGTH) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const parsed: unknown = JSON.parse(fromBase64Url(raw));
    const result = cursorPayloadSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function buildKeysetFilter(
  column: CursorTimestampColumn,
  cursor: CursorPayload,
  direction: CursorDirection,
): string {
  const validated = cursorPayloadSchema.parse(cursor);
  const op = direction === 'asc' ? 'gt' : 'lt';
  return `${column}.${op}.${validated.t},and(${column}.eq.${validated.t},id.${op}.${validated.id})`;
}

export function buildCursorPage<T>(
  rows: readonly T[],
  pageSize: number,
  getKey: (row: T) => { t: string; id: string },
): CursorPage<T> {
  const safeSize = clampCursorPageSize(pageSize);
  const hasMore = rows.length > safeSize;
  const items = hasMore ? rows.slice(0, safeSize) : [...rows];
  const last = items.at(-1);
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor(getKey(last)) : null,
    hasMore,
  };
}
