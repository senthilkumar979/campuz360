import { redirect } from 'next/navigation';
import { getUserPermissions } from '@campuz360/auth/server';
import {
  Badge,
  CampusFlashToasts,
  Card,
  DataTable,
  EmptyState,
  ModuleChrome,
  PageIntro,
  type DataTableColumn,
} from '@campuz360/ui';
import {
  formatAdminCapability,
  getEffectiveGrantStatus,
} from '@/lib/admin-grants';
import {
  listAdminGrants,
  recordAdminSecurityRead,
  requireAdminCapability,
} from '@/lib/admin-grants-server';
import { buildProfileMap, formatAuditTimestamp, resolveProfileName } from '@/lib/audit';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { GrantAdminForm, type CandidateProfile } from './GrantAdminForm';
import { ADMIN_FLASH_MESSAGES, ADMIN_STATUS_BADGE } from './messages';
import { RevokeGrantDialog } from './RevokeGrantDialog';

export default async function AdministratorsPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string; success?: string }>;
}) {
  const auth = await requireAdminCapability('manage_admins');
  if (!auth.ok) redirect(auth.status === 401 ? '/login' : '/');
  const { user } = auth;

  const params = (await searchParams) ?? {};
  const flashKey = params.error ?? params.success;
  const flash = flashKey ? ADMIN_FLASH_MESSAGES[flashKey] : undefined;

  const [{ data: grants, error: grantsError }, { data: profileRows }, permissions, inbox] = await Promise.all([
    listAdminGrants(auth.supabase),
    auth.supabase.from('profiles').select('id, display_name, email, is_active').order('display_name').limit(200),
    getUserPermissions(user.id),
    loadCampusInboxPreview(user.id),
  ]);

  await recordAdminSecurityRead(auth.supabase, 'page.admin.administrators', { grantCount: grants.length });

  const profiles = (profileRows ?? []) as Array<CandidateProfile & { is_active: boolean }>;
  const profileMap = buildProfileMap(profiles);
  const candidates = profiles.filter((p) => p.is_active && p.id !== auth.user.id);

  const enriched = grants.map((grant) => ({ grant, effective: getEffectiveGrantStatus(grant) }));
  const activeCount = enriched.filter((row) => row.effective === 'active').length;
  const uniqueGlobalAdmins = new Set(
    enriched
      .filter((row) => row.effective === 'active' && row.grant.capability === 'manage_admins' && !row.grant.campus_scope)
      .map((row) => row.grant.grantee_id),
  ).size;
  const inactiveCount = enriched.length - activeCount;

  const columns: DataTableColumn[] = [
    { id: 'grantee', header: 'Administrator' },
    { id: 'capability', header: 'Capability' },
    { id: 'scope', header: 'Scope' },
    { id: 'status', header: 'Status' },
    { id: 'window', header: 'Validity' },
    { id: 'audit', header: 'Grantor & reason' },
    { id: 'actions', header: 'Actions' },
  ];

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/admin/administrators"
      nav={nexusNav(permissions, false, false, auth.capabilities)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Administration"
        title="Campuz Administrators"
        description="Manage privileged platform capabilities separately from academic roles. All grants, revocations, and views are audited."
      />
      <CampusFlashToasts message={flash?.text} tone={flash?.tone} clearHref="/nexus/admin/administrators" />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card accent="#00b3ee" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{activeCount}</b>
          <small className="text-mut">Active capability grants</small>
        </Card>
        <Card accent="#33c2f1" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{uniqueGlobalAdmins}</b>
          <small className="text-mut">Global manage_admins holders</small>
        </Card>
        <Card accent="#0095c7" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{inactiveCount}</b>
          <small className="text-mut">Revoked, expired, or scheduled</small>
        </Card>
      </div>

      <GrantAdminForm candidates={candidates} />

      {grantsError ? (
        <EmptyState title="Unable to load administrator grants" description="Please try again in a moment." />
      ) : enriched.length === 0 ? (
        <EmptyState title="No admin capability grants" description="Use the one-time bootstrap procedure or grant a capability above." />
      ) : (
        <DataTable
          caption="Administrator capability grants"
          columns={columns}
          rows={enriched.map(({ grant, effective }) => {
            const granteeName = resolveProfileName(grant.grantee_id, profileMap, 'Unknown user');
            const grantorName = resolveProfileName(grant.grantor_id, profileMap, 'Bootstrap');
            const scopeLabel = grant.campus_scope ?? 'Global';
            const badge = ADMIN_STATUS_BADGE[effective];
            return {
              id: grant.id,
              cells: {
                grantee: <span className="font-semibold text-ink">{granteeName}</span>,
                capability: <Badge>{formatAdminCapability(grant.capability)}</Badge>,
                scope: <span className="text-xs text-mut">{scopeLabel}</span>,
                status: <Badge tone={badge.tone}>{badge.label}</Badge>,
                window: (
                  <span className="text-xs text-mut">
                    From {formatAuditTimestamp(grant.valid_from)}
                    {grant.valid_to ? ` · Until ${formatAuditTimestamp(grant.valid_to)}` : ' · No expiry'}
                  </span>
                ),
                audit: (
                  <div className="space-y-0.5 text-xs">
                    <p className="text-ink">{grant.reason}</p>
                    <p className="text-mut">By {grantorName}</p>
                    {grant.revoke_reason ? <p className="text-mut">Revoked: {grant.revoke_reason}</p> : null}
                  </div>
                ),
                actions:
                  grant.status === 'active' ? (
                    <RevokeGrantDialog grantId={grant.id} granteeName={granteeName} capability={grant.capability} scopeLabel={scopeLabel} />
                  ) : (
                    <span className="text-xs text-mut">—</span>
                  ),
              },
            };
          })}
        />
      )}
    </ModuleChrome>
  );
}
