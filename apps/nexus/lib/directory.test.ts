import { describe, expect, it } from 'vitest';
import {
  DIRECTORY_ADMIN_SELECT,
  DIRECTORY_NON_ADMIN_SELECT,
  DIRECTORY_PAGE_SIZE,
  buildAdminSearchFilter,
  buildDirectoryHref,
  buildDirectorySortHref,
  escapeIlikePattern,
  getDirectorySelectColumns,
  getPaginationRange,
  getTotalPages,
  parseDirectoryParams,
  sanitizeDirectoryRows,
} from './directory';

describe('directory query helpers', () => {
  it('parses valid params and trims query', () => {
    expect(parseDirectoryParams({ q: '  alice  ', status: 'active', sort: 'email', dir: 'desc' })).toEqual({
      query: 'alice',
      status: 'active',
      sort: 'email',
      dir: 'desc',
    });
  });

  it('handles repeated array query params without throwing', () => {
    expect(parseDirectoryParams({ q: [' alice ', 'bob'], status: ['suspended', 'all'], sort: ['is_active'], dir: ['desc'] })).toEqual({
      query: 'alice',
      status: 'suspended',
      sort: 'is_active',
      dir: 'desc',
    });
    expect(parseDirectoryParams({ q: [], status: [], sort: [], dir: [] })).toEqual({
      query: '',
      status: 'all',
      sort: 'display_name',
      dir: 'asc',
    });
  });

  it('falls back to defaults for unknown sort, direction, and status', () => {
    expect(parseDirectoryParams({ sort: 'unknown', dir: 'sideways', status: 'pending' })).toEqual({
      query: '',
      status: 'all',
      sort: 'display_name',
      dir: 'asc',
    });
    expect(parseDirectoryParams({ sort: 'email' }, false).sort).toBe('display_name');
  });

  it('uses a default page size of 10', () => {
    expect(DIRECTORY_PAGE_SIZE).toBe(10);
  });

  it('computes non-overlapping ranges beyond 10 rows', () => {
    expect(getPaginationRange(1)).toEqual({ from: 0, to: 9 });
    expect(getPaginationRange(2)).toEqual({ from: 10, to: 19 });
    expect(getPaginationRange(3)).toEqual({ from: 20, to: 29 });
  });

  it('computes total pages with a minimum of 1', () => {
    expect(getTotalPages(0)).toBe(1);
    expect(getTotalPages(10)).toBe(1);
    expect(getTotalPages(11)).toBe(2);
    expect(getTotalPages(45)).toBe(5);
  });

  it('builds clean directory hrefs preserving search, filter, and sort', () => {
    expect(buildDirectoryHref({})).toBe('/directory');
    expect(buildDirectoryHref({ q: '   ' })).toBe('/directory');
    expect(buildDirectoryHref({ q: 'alice' })).toBe('/directory?q=alice');
    expect(buildDirectoryHref({ q: 'alice', status: 'active' })).toBe('/directory?q=alice&status=active');
    expect(buildDirectoryHref({ sort: 'email', dir: 'desc' })).toBe('/directory?sort=email&dir=desc');
    expect(buildDirectoryHref({ sort: 'display_name', dir: 'desc' })).toBe('/directory?dir=desc');
  });

  it('toggles sort hrefs for the campus directory table', () => {
    expect(buildDirectorySortHref({ sort: 'display_name', dir: 'asc', column: 'display_name' })).toBe(
      '/nexus/directory?dir=desc',
    );
    expect(buildDirectorySortHref({ q: 'alice', status: 'active', sort: 'display_name', dir: 'asc', column: 'email' })).toBe(
      '/nexus/directory?q=alice&status=active&sort=email&dir=asc',
    );
    expect(buildDirectorySortHref({ sort: 'display_name', dir: 'asc', column: 'is_active' })).toBe(
      '/nexus/directory?sort=is_active&dir=desc',
    );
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
