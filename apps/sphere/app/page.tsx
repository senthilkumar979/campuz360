import { redirect } from 'next/navigation';
import { getUser } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  EmptyState,
  LandingHero,
  ListPagination,
  ListToolbar,
  ListViewBar,
  ModuleChrome,
  Search,
  buildQueryHref,
  listRange,
  listTotalPages,
  nextSortDir,
  parseListQuery,
  parseListView,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { CommunitiesList, type SphereSort } from '../components/CommunitiesList';
import { CreateCommunityDrawer } from '../components/CreateCommunityDrawer';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { SPHERE_NAV } from '../lib/nav';
import { loadCommunitiesDirectory } from '../lib/sphere-queries';

const SPHERE_SORTS = ['name', 'is_private', 'created_at'] as const;

export default async function SphereHome({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    pageSize?: string;
    view?: string;
    sort?: string;
    dir?: string;
  }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const q = params.q?.trim();
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, SPHERE_SORTS, 'created_at') as SphereSort;
  const dir = parseSortDir(params.dir, 'desc');
  const { from, to } = listRange(page, pageSize);

  const { communities, totalCount, permissions, membershipStatusByCommunity, loadError } =
    await loadCommunitiesDirectory({ userId: user.id, q, sort, dir, from, to });

  const totalPages = listTotalPages(totalCount, pageSize);
  const listParams = { q, pageSize, view, sort, dir };
  if (totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/sphere', { ...listParams, page: totalPages }));
  }
  const sortHref = (column: SphereSort, fallback: 'asc' | 'desc') =>
    buildQueryHref('/sphere', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome
      title="Sphere"
      moduleId="sphere"
      color="#0ea5a4"
      homeHref="/sphere"
      currentPath="/sphere"
      nav={SPHERE_NAV}
      permissions={permissions}
      {...inbox}
    >
      <LandingHero
        kicker="Sphere"
        title="Communities"
        description="Find a campus group, create a new space, or request to join a private community."
        module="sphere"
        color="#0ea5a4"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
              Directory
            </p>
            <p className="mt-2 text-lg font-bold text-white">
              {totalCount} {totalCount === 1 ? 'community' : 'communities'}
            </p>
            <p className="mt-2 text-sm text-white/85">
              Search by name, then open a community to post.
            </p>
          </>
        }
      />
      <ListViewBar
        pathname="/sphere"
        view={view}
        params={listParams}
        label="Communities view"
        className="items-stretch sm:items-center"
        leading={
          <Search
            label="Search communities"
            placeholder="Search communities"
            defaultValue={q}
            className="w-full sm:w-auto"
          >
            <input type="hidden" name="pageSize" value={String(pageSize)} />
            {view === 'cards' ? <input type="hidden" name="view" value="cards" /> : null}
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="dir" value={dir} />
          </Search>
        }
        actions={<CreateCommunityDrawer />}
      />
      <ListToolbar
        action="/sphere"
        pageSize={pageSize}
        totalCount={totalCount}
        noun="communities"
        hidden={{ q, view, sort, dir }}
      />
      {loadError ? (
        <EmptyState title="Could not load communities" description={loadError} />
      ) : (
        <CommunitiesList
          communities={communities}
          membershipStatusByCommunity={membershipStatusByCommunity}
          view={view}
          sort={sort}
          dir={dir}
          sortHref={sortHref}
        />
      )}
      <ListPagination
        pathname="/sphere"
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        params={listParams}
        noun="communities"
      />
    </ModuleChrome>
  );
}
