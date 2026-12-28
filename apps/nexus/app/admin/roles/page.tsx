import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { Badge, EmptyState, ItemCard, ListPagination, ListToolbar, ModuleChrome, PageIntro } from '@campuz360/ui';
import { listRange, listTotalPages, parseListQuery } from '@campuz360/ui';
import { loadCampusInboxPreview } from '../../../lib/inbox-preview';
import { nexusNav } from '../../../lib/nav';

interface RolePermissionRow {
  permissions?: { key?: string } | null;
}

interface RoleRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  role_permissions?: RolePermissionRow[] | null;
}

export default async function RolesPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; pageSize?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!(await userHasPermission(user.id, 'nexus.admin'))) redirect('/');
  const { page, pageSize } = parseListQuery((await searchParams) ?? {});
  const { from, to } = listRange(page, pageSize);
  const permissions = await getUserPermissions(user.id);
  const supabase = await createClient();
  const { data, count } = await supabase
    .from('roles')
    .select('id, key, name, description, role_permissions(permissions(key))', { count: 'exact' })
    .order('name')
    .range(from, to);
  const roles = (data ?? []) as RoleRow[];
  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);
  if (totalCount > 0 && page > totalPages) redirect(`/admin/roles?pageSize=${pageSize}&page=${totalPages}`);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Nexus" moduleId="nexus" color="#00b3ee" homeHref="/nexus" currentPath="/nexus/admin/roles" nav={nexusNav(permissions)} permissions={permissions} {...inbox}>
      <PageIntro kicker="Nexus" title="Roles & permissions" description="Review each campus role and the permission keys attached to it." />
      <ListToolbar action="/nexus/admin/roles" pageSize={pageSize} totalCount={totalCount} noun="roles" />
      {!roles.length ? (
        <EmptyState title="No roles yet" description="Roles will appear here once they are seeded." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {roles.map((role) => (
            <ItemCard
              key={role.id}
              accent="#00b3ee"
              eyebrow={role.key}
              title={role.name}
              meta={role.description}
              badge={<Badge>{role.role_permissions?.length ?? 0} keys</Badge>}
            >
              <div className="flex flex-wrap gap-2">
                {(role.role_permissions ?? []).map((row, index) => (
                  <Badge key={`${role.id}-${index}`}>{row.permissions?.key}</Badge>
                ))}
              </div>
            </ItemCard>
          ))}
        </div>
      )}
      <ListPagination pathname="/nexus/admin/roles" page={page} pageSize={pageSize} totalCount={totalCount} params={{ pageSize }} noun="roles" />
    </ModuleChrome>
  );
}
