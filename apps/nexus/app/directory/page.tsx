import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { getUserAdminCapabilities } from '@/lib/admin-grants-server';
import {
  Badge,
  ConfirmDelete,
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
} from '@/lib/directory';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import {
  groupAssignmentsByUser,
  type FormattedRoleAssignment,
  type RoleAssignmentRow,
} from '@/lib/roles';
import { revokeRoleAction } from './actions';
import { DirectoryFilters } from './DirectoryFilters';
import { DirectoryNameCell } from './DirectoryNameCell';
import { DirectoryRowActions } from './DirectoryRowActions';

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

  const [permissions, adminCapabilities] = await Promise.all([
    getUserPermissions(user.id),
    getUserAdminCapabilities(user.id),
  ]);
  const canManageUsers = adminCapabilities.includes('manage_users');
  const canManageAdmins = adminCapabilities.includes('manage_admins');
  const canAssignRoles = adminCapabilities.includes('assign_roles') || canManageAdmins;
  const hasActions = canManageUsers || canAssignRoles;
  const { query, status, sort, dir } = parseDirectoryParams(await searchParams, canManageUsers);
  const supabase = await createClient();

  let profileQuery = supabase
    .from('profiles')
    .select(getDirectorySelectColumns(canManageUsers), { count: 'exact' })
    .order(sort, { ascending: dir === 'asc' })
    .order('id', { ascending: true });

  if (status === 'active') profileQuery = profileQuery.eq('is_active', true);
  if (status === 'suspended') profileQuery = profileQuery.eq('is_active', false);

  if (query) {
    const adminFilter = canManageUsers ? buildAdminSearchFilter(query) : null;
    if (adminFilter) {
      profileQuery = profileQuery.or(adminFilter);
    } else {
      profileQuery = profileQuery.ilike('display_name', `%${escapeIlikePattern(query)}%`);
    }
  }

  const { data: rawProfiles, count, error } = await profileQuery.returns<DirectoryProfile[]>();
  const totalCount = count ?? rawProfiles?.length ?? 0;
  const profiles = sanitizeDirectoryRows(rawProfiles ?? [], canManageUsers);
  let roles: { id: string; key: string; name: string }[] = [];
  let assignmentsByUser = new Map<string, FormattedRoleAssignment[]>();
  let rolesError: unknown = null;
  let assignmentsError: unknown = null;

  if (canAssignRoles && !error) {
    const { data: roleRows, error: roleErr } = await supabase
      .from('roles')
      .select('id, key, name')
      .order('name');
    rolesError = roleErr;
    roles = (roleRows ?? []).filter((role) => canManageAdmins || role.key !== 'platform_admin');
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
    ...(canManageUsers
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
    ...(canAssignRoles ? [{ id: 'roles', header: 'Roles' }] : []),
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      sortHref: sortHref('is_active'),
      sortDirection: sort === 'is_active' ? dir : false,
    },
    ...(hasActions ? [{ id: 'actions', header: 'Actions' }] : []),
  ];

  return (
    <ModuleChrome title="Nexus" moduleId="nexus" color="#00b3ee" homeHref="/nexus" currentPath="/nexus/directory" nav={nexusNav(permissions, false, false, adminCapabilities)} permissions={permissions} {...inbox}>
      <PageIntro kicker="Nexus" title="User directory" description="Find campus members, review account status, and manage access." />
      <DirectoryFilters query={query} isAdmin={canManageUsers} status={status} sort={sort} dir={dir} />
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
            const userAssignments = canAssignRoles ? (assignmentsByUser.get(profile.id) ?? []) : [];
            const isSelfRevoke = profile.id === user.id;
            return {
              id: profile.id,
              cells: {
                name: <DirectoryNameCell name={profile.display_name} />,
                email: profile.email ?? 'No email',
                roles: canAssignRoles ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {userAssignments.length > 0 ? (
                      userAssignments.map((assignment: FormattedRoleAssignment) => (
                        <div key={assignment.id} className="inline-flex items-center gap-1">
                          <Badge>
                            {assignment.roleName} · {assignment.scopeLabel}
                          </Badge>
                          <ConfirmDelete
                            action={revokeRoleAction}
                            fields={{ userRoleId: assignment.id }}
                            triggerLabel="Revoke"
                            triggerAriaLabel={`Revoke ${assignment.roleName} (${assignment.scopeLabel}) from ${profile.display_name}`}
                            triggerClassName="h-6 rounded-full px-2 text-[11px]"
                            title="Revoke role"
                            description={
                              isSelfRevoke
                                ? 'You are revoking one of your own role assignments.'
                                : 'This removes the role assignment from the user account.'
                            }
                            subject={`${assignment.roleName} · ${assignment.scopeLabel}`}
                            subjectMeta={profile.display_name}
                            consequence={
                              isSelfRevoke
                                ? 'You will immediately lose the access granted by this role, including admin access if this is your last admin role.'
                                : `Removes ${assignment.roleName} (${assignment.scopeLabel}) from ${profile.display_name}. Their other roles and account remain unchanged.`
                            }
                            confirmLabel="Revoke role"
                            headerKicker="Role access"
                          />
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-mut">No roles assigned</p>
                    )}
                  </div>
                ) : null,
                status: !profile.is_active ? <Badge tone="warn">Suspended</Badge> : <Badge tone="success">Active</Badge>,
                actions: hasActions ? (
                  <DirectoryRowActions
                    profile={profile}
                    currentUserId={user.id}
                    roles={roles}
                    canManageUsers={canManageUsers}
                    canAssignRoles={canAssignRoles}
                  />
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
