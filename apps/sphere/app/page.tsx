import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusDateStamp,
  DataTable,
  EmptyState,
  CampusToastForm,
  DialogFormFooter,
  FormDrawer,
  Input,
  ItemCard,
  Label,
  Search,
  ListPagination,
  ListToolbar,
  LandingHero,
  ModuleChrome,
  RichTextField,
  RichTextView,
  ListViewBar,
  buildQueryHref,
  listRange,
  listTotalPages,
  nextSortDir,
  parseListQuery,
  parseListView,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { createCommunityAction, joinCommunityAction } from './actions';
import { CommunityNameCell } from '../components/CommunityNameCell';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { SPHERE_NAV } from '../lib/nav';

const SPHERE_SORTS = ['name', 'is_private', 'created_at'] as const;

type CommunityRow = {
  id: string;
  name: string;
  description: string | null;
  is_private: boolean;
  created_at?: string;
  sphere_memberships?: { count: number }[];
};

export default async function SphereHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; pageSize?: string; view?: string; sort?: string; dir?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const q = params.q?.trim();
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, SPHERE_SORTS, 'created_at');
  const dir = parseSortDir(params.dir, 'desc');
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  let query = supabase
    .from('sphere_communities')
    .select('*, sphere_memberships(count)', { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .range(from, to);
  if (q) query = query.ilike('name', `%${q}%`);
  const [{ data: communities, count }, permissions] = await Promise.all([
    query,
    getUserPermissions(user.id),
  ]);
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  const listParams = { q, pageSize, view, sort, dir };
  if (totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/sphere', { ...listParams, page: totalPages }));
  }
  const sortHref = (column: (typeof SPHERE_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/sphere', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });

  const inbox = await loadCampusInboxPreview(user.id);

  const communityActions = (community: CommunityRow) => (
    <>
      <Button asChild size="sm">
        <Link href={`/communities/${community.id}`}>Open</Link>
      </Button>
      <CampusToastForm
        action={joinCommunityAction}
        loading="Joining community..."
        success={{
          title: community.is_private ? 'Join request sent' : 'Joined community',
          description: community.is_private ? 'A moderator will review your request.' : community.name,
        }}
        error={{ title: 'Could not join community', description: 'Please try again in a moment.' }}
      >
        <input type="hidden" name="communityId" value={community.id} />
        <input type="hidden" name="isPrivate" value={String(community.is_private)} />
        <Button type="submit" size="sm" variant="outline">
          {community.is_private ? 'Request to join' : 'Join'}
        </Button>
      </CampusToastForm>
    </>
  );

  return (
    <ModuleChrome title="Sphere" moduleId="sphere" color="#0ea5a4" homeHref="/sphere" currentPath="/sphere" nav={SPHERE_NAV} permissions={permissions} {...inbox}>
      <LandingHero
        kicker="Sphere"
        title="Communities"
        description="Find a campus group, create a new space, or request to join a private community."
        module="sphere"
        color="#0ea5a4"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Directory</p>
            <p className="mt-2 text-lg font-bold text-white">
              {totalCount} {totalCount === 1 ? 'community' : 'communities'}
            </p>
            <p className="mt-2 text-sm text-white/85">Search by name, then open a community to post.</p>
          </>
        }
      />
      <ListViewBar
        pathname="/sphere"
        view={view}
        params={listParams}
        label="Communities view"
        leading={
          <Search label="Search communities" placeholder="Search communities" defaultValue={q}>
            <input type="hidden" name="pageSize" value={String(pageSize)} />
            {view === 'cards' ? <input type="hidden" name="view" value="cards" /> : null}
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="dir" value={dir} />
          </Search>
        }
        actions={
          <FormDrawer inline label="Create community" description="Describe the group with formatted text, then choose whether it stays private.">
            <CampusToastForm
              action={createCommunityAction}
              className="space-y-4"
              loading="Creating community..."
              success={{ title: 'Community created', description: 'You can open it from the directory.' }}
              error={{ title: 'Could not create community', description: 'Please try again in a moment.' }}
            >
              <div className="space-y-1">
                <Label htmlFor="community-name">Community name</Label>
                <Input id="community-name" name="name" required />
              </div>
              <RichTextField name="description" label="Community description" maxLength={500} />
              <label htmlFor="community-private" className="flex items-center gap-2 text-sm font-semibold">
                <input id="community-private" type="checkbox" name="isPrivate" /> Private community
              </label>
              <DialogFormFooter
                className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between"
                primary={
                  <Button type="submit" className="w-full sm:w-auto">
                    Create community
                  </Button>
                }
              />
            </CampusToastForm>
          </FormDrawer>
        }
      />
      <ListToolbar action="/sphere" pageSize={pageSize} totalCount={totalCount} noun="communities" hidden={{ q, view, sort, dir }} />
      {!communities?.length ? (
        <EmptyState title="No communities found" description="Create one or try a different search." />
      ) : view === 'cards' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(communities as CommunityRow[]).map((community) => (
            <ItemCard
              key={community.id}
              accent="#0ea5a4"
              eyebrow="Community"
              title={community.name}
              badge={<Badge>{community.sphere_memberships?.[0]?.count ?? 0} members</Badge>}
              aside={<CampusDateStamp value={community.created_at} variant="compact" label="Created" />}
              actions={
                <>
                  {communityActions(community)}
                  {community.is_private ? <Badge tone="warn">Private</Badge> : <Badge tone="success">Public</Badge>}
                </>
              }
            >
              <RichTextView value={community.description} className="text-mut" />
            </ItemCard>
          ))}
        </div>
      ) : (
        <DataTable
          caption="Communities"
          columns={[
            { id: 'name', header: 'Name', sortable: true, sortHref: sortHref('name', 'asc'), sortDirection: sort === 'name' ? dir : false },
            { id: 'members', header: 'Members' },
            { id: 'visibility', header: 'Visibility', sortable: true, sortHref: sortHref('is_private', 'asc'), sortDirection: sort === 'is_private' ? dir : false },
            { id: 'created', header: 'Created', sortable: true, sortHref: sortHref('created_at', 'desc'), sortDirection: sort === 'created_at' ? dir : false },
            { id: 'actions', header: 'Actions' },
          ]}
          rows={(communities as CommunityRow[]).map((community) => ({
            id: community.id,
            cells: {
              name: <CommunityNameCell id={community.id} name={community.name} description={community.description} />,
              members: community.sphere_memberships?.[0]?.count ?? 0,
              visibility: community.is_private ? <Badge tone="warn">Private</Badge> : <Badge tone="success">Public</Badge>,
              created: <CampusDateStamp value={community.created_at} variant="compact" />,
              actions: <div className="flex flex-wrap gap-2">{communityActions(community)}</div>,
            },
            sortValues: {
              name: community.name,
              visibility: community.is_private ? 1 : 0,
              created: community.created_at ?? '',
            },
          }))}
        />
      )}
      <ListPagination pathname="/sphere" page={page} pageSize={pageSize} totalCount={totalCount} params={listParams} noun="communities" />
    </ModuleChrome>
  );
}