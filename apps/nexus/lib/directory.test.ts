import { describe, expect, it } from 'vitest';
import {
  DIRECTORY_ADMIN_SELECT,
  DIRECTORY_NON_ADMIN_SELECT,
  DIRECTORY_PAGE_SIZE,
  buildAdminSearchFilter,
  buildDirectoryHref,
  escapeIlikePattern,
  getDirectorySelectColumns,
  getPaginationRange,
  getTotalPages,
  parseDirectoryParams,
  sanitizeDirectoryRows,
} from './directory';

describe('directory pagination helpers', () => {
  it('uses a default page size of 20', () => {
    expect(DIRECTORY_PAGE_SIZE).toBe(20);
  });

  it('parses valid params and trims query', () => {
    expect(parseDirectoryParams({ q: '  alice  ', page: '3' })).toEqual({
      query: 'alice',
      page: 3,
    });
  });

  it('handles repeated array query params without throwing', () => {
    expect(parseDirectoryParams({ q: [' alice ', 'bob'], page: ['2', '9'] })).toEqual({
      query: 'alice',
      page: 2,
    });
    expect(parseDirectoryParams({ q: [], page: [] })).toEqual({
      query: '',
      page: 1,
    });
  });

  it('clamps invalid, zero, negative, and decimal pages to 1', () => {
    expect(parseDirectoryParams({ page: '0' }).page).toBe(1);
    expect(parseDirectoryParams({ page: '-2' }).page).toBe(1);
    expect(parseDirectoryParams({ page: '1.5' }).page).toBe(1);
    expect(parseDirectoryParams({ page: 'abc' }).page).toBe(1);
    expect(parseDirectoryParams({}).page).toBe(1);
  });

  it('computes non-overlapping ranges beyond 20 rows', () => {
    expect(getPaginationRange(1)).toEqual({ from: 0, to: 19 });
    expect(getPaginationRange(2)).toEqual({ from: 20, to: 39 });
    expect(getPaginationRange(3)).toEqual({ from: 40, to: 59 });
  });

  it('computes total pages with a minimum of 1', () => {
    expect(getTotalPages(0)).toBe(1);
    expect(getTotalPages(20)).toBe(1);
    expect(getTotalPages(21)).toBe(2);
    expect(getTotalPages(45)).toBe(3);
  });

  it('builds clean directory hrefs preserving query across pages', () => {
    expect(buildDirectoryHref({})).toBe('/directory');
    expect(buildDirectoryHref({ q: '   ', page: 1 })).toBe('/directory');
    expect(buildDirectoryHref({ q: 'alice', page: 1 })).toBe('/directory?q=alice');
    expect(buildDirectoryHref({ q: 'alice', page: 2 })).toBe('/directory?q=alice&page=2');
  });
});

describe('directory security and search helpers', () => {
  it('excludes email from select columns for non-admins', () => {
    expect(getDirectorySelectColumns(false)).toBe(DIRECTORY_NON_ADMIN_SELECT);
    expect(getDirectorySelectColumns(false)).not.toContain('email');
    expect(getDirectorySelectColumns(true)).toBe(DIRECTORY_ADMIN_SELECT);
    expect(getDirectorySelectColumns(true)).toContain('email');
  });

  it('strips email key from non-admin rows', () => {
    const raw = [{ id: '1', display_name: 'Alice', email: 'alice@campus.edu', is_active: true }];
    const [nonAdminRow] = sanitizeDirectoryRows(raw, false);
    expect(nonAdminRow).toBeDefined();
    expect(nonAdminRow && 'email' in nonAdminRow).toBe(false);
    expect(nonAdminRow).toEqual({ id: '1', display_name: 'Alice', is_active: true });

    const [adminRow] = sanitizeDirectoryRows(raw, true);
    expect(adminRow?.email).toBe('alice@campus.edu');
  });

  it('escapes SQL LIKE wildcards and backslash', () => {
    expect(escapeIlikePattern('a%b_c\\d')).toBe('a\\%b\\_c\\\\d');
  });

  it('builds safe admin search filter across display_name and email', () => {
    expect(buildAdminSearchFilter('alice@campus.edu')).toBe(
      'display_name.ilike.%alice@campus.edu%,email.ilike.%alice@campus.edu%',
    );
    expect(buildAdminSearchFilter('jane_doe@campus.edu')).toBe(
      'display_name.ilike.%jane\\_doe@campus.edu%,email.ilike.%jane\\_doe@campus.edu%',
    );
    expect(buildAdminSearchFilter('a,b(c)"d')).toBe(
      'display_name.ilike.%a b c d%,email.ilike.%a b c d%',
    );
    expect(buildAdminSearchFilter(',,()""')).toBeNull();
  });
});
