import { MODULES } from '@campuz360/contracts';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  CampusModuleIcon,
  LandingHero,
  ModuleChrome,
  ListViewBar,
  buildQueryHref,
  compareSortValues,
  nextSortDir,
  parseListView,
  parseSortColumn,
  parseSortDir,
} from '@campuz360/ui';
import { redirect } from 'next/navigation';
import { getUserAdminCapabilities } from '@/lib/admin-grants-server';
import { signOutAction } from './actions';
import { ModuleNameCell } from './ModuleNameCell';
import { hasActiveHodDepartment } from '../lib/classes-queries';
import { loadCampusInboxPreview } from '../lib/inbox-preview';
import { nexusNav } from '../lib/nav';

const MODULE_SORTS = ['name', 'path'] as const;

export default async function NexusHome({
  searchParams,
}: {
  searchParams?: Promise<{ view?: string; sort?: string; dir?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect('/login');

  const params = (await searchParams) ?? {};
  const view = parseListView(params.view);
  const sort = parseSortColumn(params.sort, MODULE_SORTS, 'name');
  const dir = parseSortDir(params.dir, 'asc');
  const listParams = { view, sort, dir };

  const supabase = await createClient();
  const [permissions, adminCapabilities, { count: userCount }] = await Promise.all([
    getUserPermissions(user.id),
    getUserAdminCapabilities(user.id),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('is_active', true),
  ]);

  const inbox = await loadCampusInboxPreview(user.id);
  const permissionKeys: string[] = permissions;
  const canShowHodClasses =
    permissionKeys.includes('nexus.access') && !permissionKeys.includes('organisation.manage')
      ? await hasActiveHodDepartment(user.id)
      : false;
  const isAdmin = adminCapabilities.length > 0;
  const sortKey = sort as (typeof MODULE_SORTS)[number];
  const accessible = MODULES.filter((module) => permissions.includes(module.permission)).sort((left, right) =>
    compareSortValues(left[sortKey], right[sortKey], dir),
  );

  const sortHref = (column: (typeof MODULE_SORTS)[number], fallback: 'asc' | 'desc') =>
    buildQueryHref('/nexus', {
      ...listParams,
      sort: column,
      dir: nextSortDir(column, sort, dir, fallback),
    });

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus"
      nav={nexusNav(permissions, false, canShowHodClasses, adminCapabilities)}
      permissions={permissions}
      {...inbox}
    >
      <LandingHero
        kicker="Nexus"
        title="Identity dashboard"
        description="Profiles, roles, and campus access live here. Open a module you can reach from the cards below."
        module="nexus"
        color="#00b3ee"
        aside={
          <>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">Signed in</p>
            <p className="mt-2 text-lg font-bold text-white">{user.email}</p>
            <p className="mt-2 text-sm text-white/85">
              {isAdmin ? 'Admin access across identity tools.' : 'Standard campus access for your role.'}
            </p>
            <form action={signOutAction} className="mt-5">
              <button
                type="submit"
                className="rounded-full border border-white/20 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                Sign out
              </button>
            </form>
          </>
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card accent="#00b3ee" className="rounded-[28px] transition hover:shadow-md">
          <p className="text-sm text-mut">Active users</p>
          <b className="mt-2 block text-3xl font-extrabold tracking-tight">{userCount ?? 0}</b>
        </Card>
        <Card accent="#00b3ee" className="rounded-[28px] transition hover:shadow-md">
          <p className="text-sm text-mut">Your permissions</p>
          <b className="mt-2 block text-3xl font-extrabold tracking-tight">{permissions.length}</b>
        </Card>
        <Card accent="#33c2f1" className="rounded-[28px] transition hover:shadow-md">
          <p className="text-sm text-mut">Access level</p>
          <b className="mt-2 block text-3xl font-extrabold tracking-tight">{isAdmin ? 'Admin' : 'User'}</b>
        </Card>
      </div>
      <div className="mb-5">
        <h2 className="text-2xl font-extrabold tracking-tight">Module access</h2>
        <p className="mt-1 text-sm text-mut">Services assigned to your current role.</p>
      </div>
      <ListViewBar pathname="/nexus" view={view} params={listParams} label="Module access view" />
      {!accessible.length ? (
        <EmptyState className="mt-6" title="All up to date" description="No pending identity approvals." />
      ) : view === 'cards' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accessible.map((module) => (
            <Card
              key={module.id}
              accent={module.color}
              className="flex h-full flex-col rounded-[28px] shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_48px_-26px_rgba(0,149,199,0.4)]"
            >
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-bg text-ink">
                  <CampusModuleIcon name={module.id} className="h-5 w-5" />
                </span>
                <Badge>{module.name}</Badge>
              </div>
              <p className="flex-1 text-sm text-mut">{module.description}</p>
              <Button asChild className="mt-5 self-start" size="sm">
                <a href={module.path}>Open {module.name}</a>
              </Button>
            </Card>
          ))}
        </div>
      ) : (
        <DataTable
          caption="Accessible modules"
          columns={[
            { id: 'name', header: 'Module', sortable: true, sortHref: sortHref('name', 'asc'), sortDirection: sort === 'name' ? dir : false },
            { id: 'path', header: 'Path', sortable: true, sortHref: sortHref('path', 'asc'), sortDirection: sort === 'path' ? dir : false },
            { id: 'actions', header: 'Open' },
          ]}
          rows={accessible.map((module) => ({
            id: module.id,
            cells: {
              name: (
                <ModuleNameCell
                  id={module.id}
                  name={module.name}
                  path={module.path}
                  description={module.description}
                />
              ),
              path: <code className="text-xs text-mut">{module.path}</code>,
              actions: (
                <Button asChild size="sm">
                  <a href={module.path}>Open</a>
                </Button>
              ),
            },
            sortValues: {
              name: module.name,
              path: module.path,
            },
          }))}
        />
      )}
    </ModuleChrome>
  );
}