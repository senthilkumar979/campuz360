import { redirect } from 'next/navigation';
import { createClient, getUserPermissions } from '@campuz360/auth/server';
import { requireActiveUser } from '../../lib/access';
import {
  Badge,
  DataTable,
  EmptyState,
  ModuleChrome,
  PageIntro,
  type DataTableColumn,
} from '@campuz360/ui';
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
import { loadCampusInboxPreview } from '../../lib/inbox-preview';
import { nexusNav } from '../../lib/nav';
import {
  groupAssignmentsByUser,
  type FormattedRoleAssignment,
  type RoleAssignmentRow,
} from '../../lib/roles';
import { DirectoryFilters } from './DirectoryFilters';
import { DirectoryNameCell } from './DirectoryNameCell';
import { DirectoryRowActions } from './DirectoryRowActions';

const DIRECTORY_ERROR_MESSAGES: Record<string, string> = {
  'suspend-failed': 'Unable to suspend this user. Please verify permissions and try again.',
  'audit-failed': 'The user was suspended, but the audit entry could not be recorded.',
};

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    sort?: string | string[];
    dir?: string | string[];
    error?: string | string[];
  }>;
}) {
  const user = await requireActiveUser();
  const params = await searchParams;
  const errorKey = Array.isArray(params.error) ? params.error[0] : params.error;
  const errorMessage =
    errorKey && Object.hasOwn(DIRECTORY_ERROR_MESSAGES, errorKey)
      ? DIRECTORY_ERROR_MESSAGES[errorKey]
      : undefined;

  const permissions = await getUserPermissions(user.id);
  const isAdmin = permissions.includes('nexus.admin');
  const { query, status, sort, dir } = parseDirectoryParams(params, isAdmin);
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
    profileQuery = adminFilter
      ? profileQuery.or(adminFilter)
      : profileQuery.ilike('display_name', `%${escapeIlikePattern(query)}%`);
  }

  const { data: rawProfiles, count, error } = await profileQuery.returns<DirectoryProfile[]>();
  const totalCount = count ?? rawProfiles?.length ?? 0;
  const profiles = sanitizeDirectoryRows(rawProfiles ?? [], isAdmin);
  let roles: { id: string; key: string; name: string }[] = [];
  let assignmentsByUser = new Map<string, FormattedRoleAssignment[]>();
  let rolesError: unknown = null;
  let assignmentsError: unknown = null;

  if (isAdmin && !error) {
    const { data: roleRows, error: roleErr } = await supabase
      .from('roles')
      .select('id, key, name')
      .order('name');
    rolesError = roleErr;
    roles = roleRows ?? [];
    const profileIds = profiles.map((p) => p.id);
    if (!rolesError && profileIds.length > 0) {
      const { data: assignmentRows, error: assignmentErr } = await supabase
        .from('user_roles')
        .select('id, user_id, module_scope, org_unit_id, roles(key, name), org_units(name)')
        .in('user_id', profileIds);
      assignmentsError = assignmentErr;
      if (!assignmentsError) {
        assignmentsByUser = groupAssignmentsByUser((assignmentRows ?? []) as RoleAssignmentRow[]);
      }
    }
  }

  const hasError = Boolean(error || rolesError || assignmentsError);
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
          { id: 'roles', header: 'Roles' },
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
      {errorMessage ? (
        <div role="alert" className="mb-4 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-ink">
          <Badge tone="accent">Error</Badge>
          <span>{errorMessage}</span>
        </div>
      ) : null}
      <DirectoryFilters query={query} isAdmin={isAdmin} status={status} sort={sort} dir={dir} />
      <p className="mb-3 text-sm font-semibold text-ink">
        {totalCount} {totalCount === 1 ? 'user' : 'users'}
      </p>
      {hasError ? (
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
          rows={profiles.map((profile) => {
            const userAssignments = isAdmin ? (assignmentsByUser.get(profile.id) ?? []) : [];
            return {
              id: profile.id,
              cells: {
                name: <DirectoryNameCell name={profile.display_name} />,
                email: profile.email ?? 'No email',
                roles: isAdmin ? (
                  <div className="flex flex-wrap gap-1.5">
                    {userAssignments.length > 0 ? (
                      userAssignments.map((assignment) => (
                        <Badge key={assignment.id}>
                          {assignment.roleName} · {assignment.scopeLabel}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-mut">No roles assigned</p>
                    )}
                  </div>
                ) : null,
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
            };
          })}
        />
      )}
    </ModuleChrome>
  );
}
