import { redirect } from 'next/navigation';
import { getUserPermissions } from '@campuz360/auth/server';
import { requireAdminCapability } from '@/lib/admin-grants-server';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { Button, CampusFlashToasts, Card, DialogFormFooter, FormModal, Input, Label, ListPagination, ListToolbar, ModuleChrome, PageIntro, Select, listRange, parseListQuery } from '@campuz360/ui';
import { createOrgAction } from './actions';
import { getOrgErrorMessage, getOrgSuccessMessage } from './org-schemas';
import { buildOrgTree, flattenOrgTree, type OrgMemberProfile, type OrgUnitRecord } from './org-tree';
import { OrgTreeList } from './org-tree-list';

interface OrgsPageProps {
  searchParams?: Promise<{ error?: string; success?: string; page?: string; pageSize?: string }>;
}

export default async function OrgsPage({ searchParams }: OrgsPageProps) {
  const auth = await requireAdminCapability('manage_organisation');
  if (!auth.ok) redirect(auth.status === 401 ? '/login' : '/');
  const { user } = auth;
  const permissions = await getUserPermissions(user.id);

  const params = (await searchParams) ?? {};
  const { error, success } = params;
  const { page, pageSize } = parseListQuery(params);
  const errorMessage = getOrgErrorMessage(error);
  const successMessage = getOrgSuccessMessage(success);

  const [{ data: orgRows }, { data: profileRows }] = await Promise.all([
    auth.supabase
      .from('org_units')
      .select(
        'id, name, parent_id, created_at, org_memberships(id, user_id, created_at, profiles(id, display_name, email))',
      )
      .order('name'),
    auth.supabase.from('profiles').select('id, display_name, email').order('display_name').limit(100),
  ]);

  const orgs = (orgRows ?? []) as OrgUnitRecord[];
  const profiles = (profileRows ?? []) as OrgMemberProfile[];
  const flatTree = flattenOrgTree(buildOrgTree(orgs));
  const rootCount = flatTree.filter((node) => node.depth === 0).length;
  const membershipCount = flatTree.reduce((sum, node) => sum + node.members.length, 0);
  const { from, to } = listRange(page, pageSize);
  const visibleNodes = flatTree.slice(from, to + 1);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/admin/orgs"
      nav={nexusNav(permissions, false, false, auth.capabilities)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Nexus"
        title="Organizational units"
        description="Build the campus hierarchy with parent-child units and manage unit membership."
      />

      <CampusFlashToasts
        message={errorMessage ?? successMessage}
        tone={errorMessage ? 'error' : 'success'}
        clearHref="/nexus/admin/orgs"
      />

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

      <FormModal label="Create unit" description="Add a root unit or nest it under an existing parent.">
        <form action={createOrgAction} className="space-y-3">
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
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-parent" className="block">
              Parent unit (optional)
            </Label>
            <Select id="org-parent" name="parentId" defaultValue="">
              <option value="">None (root unit)</option>
              {flatTree.map(({ org, depth }) => (
                <option key={org.id} value={org.id}>
                  {depth === 0 ? org.name : `${'\u00A0\u00A0\u00A0'.repeat(depth)}↳ ${org.name}`}
                </option>
              ))}
            </Select>
          </div>
          <DialogFormFooter primary={<Button type="submit">Add unit</Button>} />
        </form>
      </FormModal>

      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-ink">Hierarchy</h2>
        <span className="text-xs text-mut">
          {flatTree.length} {flatTree.length === 1 ? 'unit' : 'units'}
        </span>
      </div>

      <ListToolbar action="/nexus/admin/orgs" pageSize={pageSize} totalCount={flatTree.length} noun="units" />
      <OrgTreeList nodes={visibleNodes} profiles={profiles} />
      <ListPagination
        pathname="/nexus/admin/orgs"
        page={page}
        pageSize={pageSize}
        totalCount={flatTree.length}
        params={{ pageSize }}
        noun="units"
      />
    </ModuleChrome>
  );
}
