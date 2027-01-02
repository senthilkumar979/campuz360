import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CURSOR_PAGE_SIZE,
  INCREMENTAL_SYNC_TABLES,
  MAX_CURSOR_PAGE_SIZE,
  buildCursorPage,
  buildKeysetFilter,
  clampCursorPageSize,
  decodeCursor,
  encodeCursor,
  type CursorPayload,
} from './cursor-pagination';

interface TestRow {
  id: string;
  updated_at: string;
  title: string;
}

function compareAsc(a: TestRow, b: TestRow): number {
  const cmp = a.updated_at.localeCompare(b.updated_at);
  return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
}

function paginateRows(rows: readonly TestRow[], pageSize: number) {
  const sorted = [...rows].sort(compareAsc);
  const collected: TestRow[] = [];
  let cursor: string | null = null;

  do {
    const decoded: CursorPayload | null = cursor ? decodeCursor(cursor) : null;
    const after: TestRow[] = decoded
      ? sorted.filter((row) => compareAsc(row, { id: decoded.id, updated_at: decoded.t, title: '' }) > 0)
      : sorted;
    const page = buildCursorPage(after.slice(0, pageSize + 1), pageSize, (row: TestRow) => ({
      t: row.updated_at,
      id: row.id,
    }));
    collected.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);

  return collected;
}

describe('cursor encoding and validation', () => {
  const valid = {
    t: '2026-12-29T10:00:00.000Z',
    id: '11111111-1111-4111-8111-111111111111',
  };

  it('round-trips a valid cursor payload', () => {
    const token = encodeCursor(valid);
    expect(decodeCursor(token)).toEqual({ v: 1, ...valid });
  });

  it('rejects malformed, oversized, or extra-field cursors', () => {
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('not-base64!')).toBeNull();
    expect(decodeCursor('a'.repeat(300))).toBeNull();
    const withExtra = Buffer.from(JSON.stringify({ v: 1, ...valid, user_id: 'secret' })).toString('base64url');
    expect(decodeCursor(withExtra)).toBeNull();
    const wrongVersion = Buffer.from(JSON.stringify({ v: 2, ...valid })).toString('base64url');
    expect(decodeCursor(wrongVersion)).toBeNull();
  });

  it('clamps page size to 1..50 with default 20', () => {
    expect(clampCursorPageSize()).toBe(DEFAULT_CURSOR_PAGE_SIZE);
    expect(clampCursorPageSize(0)).toBe(DEFAULT_CURSOR_PAGE_SIZE);
    expect(clampCursorPageSize(-5)).toBe(DEFAULT_CURSOR_PAGE_SIZE);
    expect(clampCursorPageSize('999')).toBe(MAX_CURSOR_PAGE_SIZE);
    expect(clampCursorPageSize('12')).toBe(12);
    expect(clampCursorPageSize('abc')).toBe(DEFAULT_CURSOR_PAGE_SIZE);
  });
});

describe('keyset pagination with timestamp ties and updates', () => {
  const tiedTs = '2026-12-29T10:00:00.000Z';
  const rows: TestRow[] = [
    { id: '00000000-0000-4000-8000-000000000003', updated_at: tiedTs, title: 'C' },
    { id: '00000000-0000-4000-8000-000000000001', updated_at: tiedTs, title: 'A' },
    { id: '00000000-0000-4000-8000-000000000002', updated_at: tiedTs, title: 'B' },
    { id: '00000000-0000-4000-8000-000000000004', updated_at: '2026-12-29T10:05:00.000Z', title: 'D' },
  ];

  it('returns every row exactly once when multiple rows share a timestamp', () => {
    const result = paginateRows(rows, 2);
    expect(result.map((row) => row.title)).toEqual(['A', 'B', 'C', 'D']);
    expect(new Set(result.map((row) => row.id)).size).toBe(rows.length);
  });

  it('surfaces an updated row after the previous watermark', () => {
    const initial = paginateRows(rows, 2);
    const watermark = encodeCursor({ t: initial.at(-1)!.updated_at, id: initial.at(-1)!.id });
    const updatedRows = rows.map((row) =>
      row.title === 'A' ? { ...row, updated_at: '2026-12-29T10:10:00.000Z', title: 'A updated' } : row,
    );
    const decoded = decodeCursor(watermark)!;
    const incremental = updatedRows
      .filter((row) => compareAsc(row, { id: decoded.id, updated_at: decoded.t, title: '' }) > 0)
      .sort(compareAsc);

    expect(incremental.map((row) => row.title)).toEqual(['A updated']);
  });

  it('builds deterministic PostgREST keyset filters for asc and desc', () => {
    const cursor = { v: 1 as const, t: tiedTs, id: '00000000-0000-4000-8000-000000000002' };
    expect(buildKeysetFilter('updated_at', cursor, 'asc')).toBe(
      `updated_at.gt.${tiedTs},and(updated_at.eq.${tiedTs},id.gt.${cursor.id})`,
    );
    expect(buildKeysetFilter('created_at', cursor, 'desc')).toBe(
      `created_at.lt.${tiedTs},and(created_at.eq.${tiedTs},id.lt.${cursor.id})`,
    );
  });

  it('declares mutable tables with updated_at and no duplicate table names', () => {
    const names = INCREMENTAL_SYNC_TABLES.map((entry) => entry.table);
    expect(new Set(names).size).toBe(names.length);
    for (const entry of INCREMENTAL_SYNC_TABLES) {
      if (entry.mode === 'mutable') {
        expect(entry.cursorColumn).toBe('updated_at');
      }
    }
  });
});
