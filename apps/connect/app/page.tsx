import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusDateStamp,
  DataTable,
  EmptyState,
  FormDrawer,
  Input,
  ItemCard,
  Label,
  ListPagination,
  ListToolbar,
  LandingHero,
  ModuleChrome,
  RichTextField,
  RichTextView,
  Select,
  CampusToastForm,
  DialogFormFooter,
  ListViewBar,
  buildQueryHref,
  listRange,
  listTotalPages,
  nextSortDir,
  parseListQuery,
  parseListView,
  parseSortColumn,
  parseSortDir,
  richTextToPlain,
} from '@campuz360/ui';
import { publishAnnouncementAction } from './actions';
import { AnnouncementTitleCell } from '../components/AnnouncementTitleCell';
import {
  announcementAudienceLabel,
  announcementAudienceTone,
  announcementExcerpt,
  buildAudienceSelectFilter,
} from '../lib/announcements';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { CONNECT_NAV } from '../lib/nav';

const CONNECT_SORTS = ['title', 'audience', 'published_at'] as const;

export default async function ConnectHome({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; view?: string; sort?: string; dir?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const { page, pageSize } = parseListQuery(params);
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, CONNECT_SORTS, 'published_at');
  const dir = parseSortDir(params.dir, 'desc');
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();
  const permissions = await getUserPermissions(user.id);
  const audienceFilter = buildAudienceSelectFilter(user.id, permissions);
  let announcementsQuery = supabase
    .from('connect_announcements')
    .select('*', { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .order('id', { ascending: dir === 'asc' })
    .range(from, to);
  if (audienceFilter) {
    announcementsQuery = announcementsQuery.or(audienceFilter);
  }
  const [{ data: announcements, count, error: announcementsError }, inbox] = await Promise.all([
    announcementsQuery,
    loadCampusInboxPreview(user.id),
  ]);
  const canAnnounce =
    permissions.includes('connect.announce') || permissions.includes('connect.admin');
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  if (!announcementsError && totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/', { pageSize, page: totalPages, view, sort, dir }));
  }
  const listParams = { pageSize, view, sort, dir };
  const sortHref = (column: (typeof CONNECT_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/connect', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
      page: 1,
    });

  return (
    <ModuleChrome title="Connect" moduleId="connect" color="#33c2f1" homeHref="/connect" currentPath="/connect" nav={CONNECT_NAV} permissions={permissions} {...inbox}>
      <LandingHero
        kicker="Connect"
        title="Announcements"
        description="Campus updates for students and staff. Publishers can post a new notice from this page."
        module="connect"
        color="#33c2f1"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Latest feed</p>
            <p className="mt-2 text-lg font-bold text-white">
              {totalCount} {totalCount === 1 ? 'notice' : 'notices'}
            </p>
            <p className="mt-2 text-sm text-white/85">
              {canAnnounce ? 'Publish a notice when you are ready.' : 'Read the latest campus notices here.'}
            </p>
          </>
        }
      />
      <ListViewBar
        pathname="/connect"
        view={view}
        params={listParams}
        label="Announcements view"
        actions={
          canAnnounce ? (
            <FormDrawer
              inline
              label="Publish announcement"
              description="Write a notice with formatted content for the selected audience."
            >
              <CampusToastForm
                action={publishAnnouncementAction}
                className="space-y-4"
                loading="Publishing announcement..."
                success={{ title: 'Announcement published', description: 'The notice is on the campus feed.' }}
                error={{ title: 'Could not publish', description: 'Please try again in a moment.' }}
              >
                <div className="space-y-1">
                  <Label htmlFor="announcement-title">Announcement title</Label>
                  <Input id="announcement-title" name="title" minLength={3} maxLength={120} required />
                </div>
                <RichTextField name="content" label="Announcement content" required maxLength={5000} />
                <div className="space-y-1">
                  <Label htmlFor="announcement-audience">Announcement audience</Label>
                  <Select id="announcement-audience" name="audience" defaultValue="all">
                    <option value="all">All</option>
                    <option value="students">Students</option>
                    <option value="staff">Staff</option>
                  </Select>
                </div>
                <DialogFormFooter className="flex-wrap" primary={<Button type="submit">Publish</Button>} />
              </CampusToastForm>
            </FormDrawer>
          ) : null
        }
      />
      {!announcementsError ? (
        <ListToolbar
          action="/connect"
          pageSize={pageSize}
          totalCount={totalCount}
          noun="notices"
          hidden={{ view, sort, dir }}
        />
      ) : null}
      {announcementsError ? (
        <EmptyState
          title="Could not load announcements"
          description="Please refresh or try again in a moment."
        />
      ) : !announcements?.length ? (
        <EmptyState title="No announcements yet" description="New campus notices will appear here." />
      ) : view === 'cards' ? (
        <div className="space-y-3">
          {announcements.map((announcement) => {
            const plain = richTextToPlain(announcement.content ?? '');
            return (
              <ItemCard
                key={announcement.id}
                accent="#33c2f1"
                eyebrow="Campus notice"
                title={announcement.title}
                meta={announcementExcerpt(plain, 120)}
                aside={<CampusDateStamp value={announcement.published_at} variant="compact" label="Published" />}
                badge={
                  <Badge tone={announcementAudienceTone(announcement.audience)}>
                    {announcementAudienceLabel(announcement.audience)}
                  </Badge>
                }
              >
                <RichTextView value={announcement.content} />
              </ItemCard>
            );
          })}
        </div>
      ) : (
        <DataTable
          caption="Announcements"
          columns={[
            { id: 'title', header: 'Title', sortable: true, sortHref: sortHref('title', 'asc'), sortDirection: sort === 'title' ? dir : false },
            { id: 'audience', header: 'Audience', sortable: true, sortHref: sortHref('audience', 'asc'), sortDirection: sort === 'audience' ? dir : false },
            { id: 'published', header: 'Published', sortable: true, sortHref: sortHref('published_at', 'desc'), sortDirection: sort === 'published_at' ? dir : false },
          ]}
          rows={announcements.map((announcement) => ({
            id: announcement.id,
            cells: {
              title: <AnnouncementTitleCell title={announcement.title} content={announcement.content} />,
              audience: (
                <Badge tone={announcementAudienceTone(announcement.audience)}>
                  {announcementAudienceLabel(announcement.audience)}
                </Badge>
              ),
              published: <CampusDateStamp value={announcement.published_at} variant="compact" />,
            },
            sortValues: {
              title: announcement.title,
              audience: announcement.audience ?? 'all',
              published: announcement.published_at,
            },
          }))}
        />
      )}
      {!announcementsError ? (
        <ListPagination pathname="/connect" page={page} pageSize={pageSize} totalCount={totalCount} params={listParams} noun="notices" />
      ) : null}
    </ModuleChrome>
  );
}
