import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { Badge, DataTable, EmptyState, ModuleChrome, PageIntro, type DataTableColumn } from '@campuz360/ui';
import {
  type DirectoryProfile,
  type DirectorySort,
  buildAdminSearchFilter,
  buildDirectorySortHref,
  escapeIlikePattern,
  getDirectorySelectColumns,
  parseDirectoryParams,
  sanitizeDirectoryRows,
} from '../../lib/directory';
import { DirectoryFilters } from './DirectoryFilters';
import { DirectoryNameCell } from './DirectoryNameCell';
import { DirectoryRowActions } from './DirectoryRowActions';
import { loadCampusInboxPreview } from '../../lib/inbox-preview';
import { nexusNav } from '../../lib/nav';

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    sort?: string | string[];
    dir?: string | string[];
  }>;
}) {
  const user = await getUser();
  if (!user) redirect('/login');

  const permissions = await getUserPermissions(user.id);
  const isAdmin = permissions.includes('nexus.admin');
  const { query, status, sort, dir } = parseDirectoryParams(await searchParams, isAdmin);
  const supabase = await createClient();

  let profileQuery = supabase
    .from('profiles')
    .select(getDirectorySelectColumns(isAdmin), { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .order('id', { ascending: true });

  if (status === 'active') profileQuery = profileQuery.eq('is_active', true);
  if (status === 'suspended') profileQuery = profileQuery.eq('is_active', false);

  if (query) {
    const adminFilter = isAdmin ? buildAdminSearchFilter(query) : null;
    if (adminFilter) {
      profileQuery = profileQuery.or(adminFilter);
    } else {
      profileQuery = profileQuery.ilike('display_name', `%${escapeIlikePattern(query)}%`);
    }
  }

  const { data: rawProfiles, count, error } = await profileQuery.returns<DirectoryProfile[]>();
  const totalCount = count ?? rawProfiles?.length ?? 0;
  const profiles = sanitizeDirectoryRows(rawProfiles ?? [], isAdmin);
  const roles = isAdmin ? (await supabase.from('roles').select('id, key, name')).data ?? [] : [];
  const sortHref = (column: DirectorySort) =>
    buildDirectorySortHref({ q: query, status, sort, dir, column });
  const inbox = await loadCampusInboxPreview(user.id);

  const columns: DataTableColumn[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      sortHref: sortHref('display_name'),
      sortDirection: sort === 'display_name' ? dir : false,
    },
    ...(isAdmin
      ? [
          {
            id: 'email',
            header: 'Email',
            sortable: true,
            sortHref: sortHref('email'),
            sortDirection: sort === 'email' ? dir : (false as const),
          },
        ]
      : []),
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      sortHref: sortHref('is_active'),
      sortDirection: sort === 'is_active' ? dir : false,
    },
    ...(isAdmin ? [{ id: 'actions', header: 'Actions' }] : []),
  ];

  return (
    <ModuleChrome title="Nexus" moduleId="nexus" color="#00b3ee" homeHref="/nexus" currentPath="/nexus/directory" nav={nexusNav(permissions)} permissions={permissions} {...inbox}>
      <PageIntro kicker="Nexus" title="User directory" description="Find campus members, review account status, and manage access." />
      <DirectoryFilters query={query} isAdmin={isAdmin} status={status} sort={sort} dir={dir} />
      <p className="mb-3 text-sm font-semibold text-ink">
        {totalCount} {totalCount === 1 ? 'user' : 'users'}
      </p>
      {error ? (
        <EmptyState title="Unable to load directory" description="Please try again in a moment." />
      ) : profiles.length === 0 ? (
        <EmptyState
          title={query || status !== 'all' ? 'No matching users' : 'No users found'}
          description={
            query || status !== 'all'
              ? 'No users matched the current search or status filter. Try a different search or clear the filter.'
              : 'User profiles will appear here once accounts are created.'
          }
        />
      ) : (
        <DataTable
          caption="Campus users"
          columns={columns}
          rows={profiles.map((profile) => ({
            id: profile.id,
            cells: {
              name: <DirectoryNameCell name={profile.display_name} />,
              email: profile.email ?? 'No email',
              status: !profile.is_active ? <Badge tone="warn">Suspended</Badge> : <Badge tone="success">Active</Badge>,
              actions: isAdmin ? (
                <DirectoryRowActions profile={profile} currentUserId={user.id} roles={roles} />
              ) : null,
            },
            sortValues: {
              name: profile.display_name,
              email: profile.email ?? '',
              status: profile.is_active ? 1 : 0,
            },
          }))}
        />
      )}
    </ModuleChrome>
  );
}
