import { Button, Select } from '@campuz360/ui';
import type { DirectorySort, DirectorySortDir } from '../../lib/directory';
import { DirectorySearch } from './DirectorySearch';

interface DirectoryFiltersProps {
  query: string;
  isAdmin: boolean;
  status: 'all' | 'active' | 'suspended';
  sort: DirectorySort;
  dir: DirectorySortDir;
}

export function DirectoryFilters({ query, isAdmin, status, sort, dir }: DirectoryFiltersProps) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-sm">
      <DirectorySearch initialQuery={query} isAdmin={isAdmin} status={status} sort={sort} dir={dir} />
      <form action="/nexus/directory" method="get" className="flex flex-wrap items-end gap-2">
        {query ? <input type="hidden" name="q" value={query} /> : null}
        {sort !== 'display_name' ? <input type="hidden" name="sort" value={sort} /> : null}
        {dir !== 'asc' || sort !== 'display_name' ? <input type="hidden" name="dir" value={dir} /> : null}
        <label className="flex min-w-40 flex-col gap-1 text-xs font-semibold text-mut">
          Status
          <Select name="status" defaultValue={status} aria-label="Filter by account status">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </label>
        <Button type="submit" variant="outline">
          Apply filter
        </Button>
      </form>
    </div>
  );
}
