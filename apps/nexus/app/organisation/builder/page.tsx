import Link from 'next/link';
import { getUserPermissions } from '@campuz360/auth/server';
import { Card, EmptyState, ModuleChrome, PageIntro } from '@campuz360/ui';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { loadOrganisationSnapshot, requireOrganisationManager } from '@/lib/organisation-queries';
import { getOrgBuilderErrorMessage, getOrgBuilderSuccessMessage } from '@/lib/organisation-schemas';
import { OrgBuilderClient } from './OrgBuilderClient';
import { OrgBuilderToast } from './OrgBuilderToast';

interface BuilderPageProps {
  searchParams?: Promise<{ error?: string; success?: string; flash?: string }>;
}

export default async function OrganisationBuilderPage({ searchParams }: BuilderPageProps) {
  const { userId, campus } = await requireOrganisationManager();
  const [permissions, inbox] = await Promise.all([
    getUserPermissions(userId),
    loadCampusInboxPreview(userId),
  ]);
  const params = (await searchParams) ?? {};
  const errorMessage = getOrgBuilderErrorMessage(params.error);
  const successMessage = getOrgBuilderSuccessMessage(params.success);
  const flashCode = params.error ? `error:${params.error}` : params.success ? `success:${params.success}` : null;
  const flashId = flashCode && params.flash ? `${flashCode}:${params.flash}` : flashCode;

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/organisation/builder"
      nav={nexusNav(permissions, true)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Nexus · Organisation"
        title="Organisation Builder"
        description="Create, edit, deactivate, and connect campus departments, reporting lines, and primary HoDs."
      />

      <OrgBuilderToast
        message={errorMessage ?? successMessage}
        tone={errorMessage ? 'error' : 'success'}
        clearHref="/nexus/organisation/builder"
        flashId={flashId}
      />

      {!campus ? (
        <EmptyState
          title="No active campus assigned"
          description="Ask a platform operator to add your profile to an active campus membership before editing the organisation hierarchy."
        />
      ) : (
        <BuilderBody campus={campus} />
      )}
    </ModuleChrome>
  );
}

async function BuilderBody({ campus }: { campus: { id: string; code: string; name: string } }) {
  const snapshot = await loadOrganisationSnapshot(campus);
  const activeDepts = snapshot.departments.filter((d) => d.status === 'active').length;
  const nonStudentDepts = snapshot.departments.filter((d) => !d.hasStudents).length;

  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card accent="#00b3ee" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{activeDepts}</b>
          <small className="text-mut">Active departments ({snapshot.departments.length} total)</small>
        </Card>
        <Card accent="#33c2f1" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{nonStudentDepts}</b>
          <small className="text-mut">Non-student-facing departments</small>
        </Card>
        <Card accent="#0095c7" className="p-4">
          <b className="block text-2xl font-extrabold text-ink">{snapshot.campus.code}</b>
          <small className="block text-mut">
            {snapshot.campus.name} ·{' '}
            <Link href="/organisation/people" className="font-semibold text-primary-dark underline-offset-2 hover:underline">
              People &amp; reporting
            </Link>
          </small>
        </Card>
      </div>

      <OrgBuilderClient snapshot={snapshot} />
    </>
  );
}
