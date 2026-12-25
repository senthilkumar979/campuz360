import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import { Button, Card, Input, Label, ModuleChrome } from '@campuz360/ui';
import { createOrgAction } from './actions';
import { AutoDismissBanner } from './auto-dismiss-banner';
import { getOrgErrorMessage, getOrgSuccessFlash, ORG_FLASH_COOKIE } from './org-schemas';
import { buildOrgTree, flattenOrgTree, type OrgMemberProfile, type OrgUnitRecord } from './org-tree';
import { OrgTreeList } from './org-tree-list';

interface OrgsPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function OrgsPage({ searchParams }: OrgsPageProps) {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!(await userHasPermission(user.id, 'nexus.admin'))) redirect('/');

  const [{ error }, cookieStore] = await Promise.all([searchParams, cookies()]);
  const errorMessage = getOrgErrorMessage(error);
  const successFlash = getOrgSuccessFlash(cookieStore.get(ORG_FLASH_COOKIE)?.value);

  const supabase = await createClient();
  const [{ data: orgRows }, { data: profileRows }] = await Promise.all([
    supabase
      .from('org_units')
      .select(
        'id, name, parent_id, created_at, org_memberships(id, user_id, created_at, profiles(id, display_name, email))',
      )
      .order('name'),
    supabase.from('profiles').select('id, display_name, email').order('display_name').limit(100),
  ]);

  const orgs = (orgRows ?? []) as OrgUnitRecord[];
  const profiles = (profileRows ?? []) as OrgMemberProfile[];
  const flatTree = flattenOrgTree(buildOrgTree(orgs));
  const rootCount = flatTree.filter((node) => node.depth === 0).length;
  const membershipCount = flatTree.reduce((sum, node) => sum + node.members.length, 0);

  return (
    <ModuleChrome
      title="Nexus"
      emoji="🔐"
      color="#00b3ee"
      homeHref="/nexus"
      nav={[
        { href: '/nexus', label: 'Dashboard' },
        { href: '/nexus/directory', label: 'Directory' },
        { href: '/nexus/admin/roles', label: 'Roles' },
        { href: '/nexus/admin/audit', label: 'Audit' },
      ]}
    >
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Organizational units</h1>
        <p className="mt-1 text-mut">
          Build the campus hierarchy with parent-child units and manage unit membership.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger"
        >
          {errorMessage}
        </div>
      ) : null}

      {successFlash ? (
        <AutoDismissBanner
          key={successFlash.nonce}
          message={successFlash.message}
          nonce={successFlash.nonce}
          durationMs={3500}
        />
      ) : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card accent="#00b3ee" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{flatTree.length}</b>
          <small className="text-mut">Total units</small>
        </Card>
        <Card accent="#33c2f1" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{rootCount}</b>
          <small className="text-mut">Root units</small>
        </Card>
        <Card accent="#0095c7" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{membershipCount}</b>
          <small className="text-mut">Total memberships</small>
        </Card>
      </div>

      <Card className="mb-6 p-4 sm:p-5" accent="#00b3ee">
        <h2 className="text-base font-bold text-ink">Create unit</h2>
        <p className="mt-0.5 text-mut">Add a root unit or nest it under an existing parent.</p>
        <form
          action={createOrgAction}
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_280px_auto] sm:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="org-name" className="block">
              Unit name
            </Label>
            <Input
              id="org-name"
              name="name"
              placeholder="e.g. School of Engineering"
              minLength={2}
              maxLength={120}
              className="focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-parent" className="block">
              Parent unit (optional)
            </Label>
            <select
              id="org-parent"
              name="parentId"
              defaultValue=""
              className="flex h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">None (root unit)</option>
              {flatTree.map(({ org, depth }) => (
                <option key={org.id} value={org.id}>
                  {depth === 0 ? org.name : `${'\u00A0\u00A0\u00A0'.repeat(depth)}↳ ${org.name}`}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit">Add unit</Button>
        </form>
      </Card>

      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-ink">Hierarchy</h2>
        <span className="text-xs text-mut">
          {flatTree.length} {flatTree.length === 1 ? 'unit' : 'units'}
        </span>
      </div>

      <OrgTreeList nodes={flatTree} profiles={profiles} />
    </ModuleChrome>
  );
}
