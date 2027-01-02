import Link from 'next/link';
import { getUserPermissions } from '@campuz360/auth/server';
import { Badge, Card, EmptyState, ModuleChrome, PageIntro, formatCampusDate } from '@campuz360/ui';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import {
  activePrimaryHodFor,
  activeReportingEdgeFor,
  getReportingPath,
  type OrganisationSnapshot,
} from '@/lib/organisation-graph';
import { loadOrganisationSnapshot, requireOrganisationManager } from '@/lib/organisation-queries';

interface PeoplePageProps {
  searchParams?: Promise<{ showHistory?: string }>;
}

export default async function OrganisationPeoplePage({ searchParams }: PeoplePageProps) {
  const { userId, campus } = await requireOrganisationManager();
  const [permissions, inbox] = await Promise.all([
    getUserPermissions(userId),
    loadCampusInboxPreview(userId),
  ]);
  const params = (await searchParams) ?? {};
  const showHistory = params.showHistory === '1';

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/organisation/people"
      nav={nexusNav(permissions, true)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Nexus · Organisation"
        title="People & Reporting Hierarchy"
        description="Canonical department leadership, reporting chains, and classes resolved from the same records edited in Organisation Builder."
      />

      {!campus ? (
        <EmptyState
          title="No active campus assigned"
          description="Your account needs an active campus membership to view the reporting hierarchy."
        />
      ) : (
        <PeopleHierarchyBody campus={campus} showHistory={showHistory} />
      )}
    </ModuleChrome>
  );
}

async function PeopleHierarchyBody({
  campus,
  showHistory,
}: {
  campus: { id: string; code: string; name: string };
  showHistory: boolean;
}) {
  const snapshot = await loadOrganisationSnapshot(campus);
  const activeDepts = snapshot.departments.filter((d) => d.status === 'active');
  const inactiveDepts = snapshot.departments.filter((d) => d.status === 'inactive');
  const endedLeadership = snapshot.leadershipAssignments.filter((a) => a.effectiveTo !== null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-mut">
          Campus: <strong className="text-ink">{snapshot.campus.name}</strong> ({snapshot.campus.code}) ·{' '}
          {activeDepts.length} active {activeDepts.length === 1 ? 'department' : 'departments'}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={showHistory ? '/organisation/people' : '/organisation/people?showHistory=1'}
            className="text-xs font-semibold text-primary-dark hover:underline"
          >
            {showHistory ? 'Hide historical records' : `Show historical records (${inactiveDepts.length + endedLeadership.length})`}
          </Link>
          <Link
            href="/organisation/builder"
            className="rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary"
          >
            Open Organisation Builder
          </Link>
        </div>
      </div>

      {activeDepts.length === 0 ? (
        <EmptyState
          title="No active departments yet"
          description="Open Organisation Builder to create departments and connect reporting lines."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {activeDepts.map((dept) => (
            <DepartmentSummaryCard key={dept.id} snapshot={snapshot} deptId={dept.id} />
          ))}
        </div>
      )}

      {showHistory ? (
        <HistoricalRecordsSection snapshot={snapshot} inactiveDepts={inactiveDepts} endedLeadership={endedLeadership} />
      ) : null}
    </div>
  );
}

function DepartmentSummaryCard({ snapshot, deptId }: { snapshot: OrganisationSnapshot; deptId: string }) {
  const dept = snapshot.departments.find((d) => d.id === deptId)!;
  const memberById = new Map(snapshot.members.map((m) => [m.id, m]));
  const hod = activePrimaryHodFor(snapshot.leadershipAssignments, dept.id);
  const hodPerson = hod ? memberById.get(hod.userId) : null;
  const edge = activeReportingEdgeFor(snapshot.reportingEdges, dept.id);
  const path = getReportingPath(snapshot, dept.id);
  const classes = snapshot.classes.filter((c) => c.departmentId === dept.id);

  return (
    <Card accent="#00b3ee" className="space-y-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">{dept.name}</h2>
          <p className="text-mut">{dept.code} · {path.join(' → ')}</p>
        </div>
        <Badge tone={dept.hasStudents ? 'success' : 'default'}>
          {dept.hasStudents ? 'Student-facing' : 'Non-student-facing'}
        </Badge>
      </div>
      {dept.description ? <p className="text-mut">{dept.description}</p> : null}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <span className="text-mut">Reports to:</span>
        <strong className="text-ink">{edge?.parentType ?? 'principal'}</strong>
        <span className="text-mut">· HoD:</span>
        <strong className="text-ink">{hodPerson ? hodPerson.displayName : 'Unassigned'}</strong>
        <span className="text-mut">· Classes:</span>
        <strong className="text-ink">{classes.length}</strong>
      </div>
    </Card>
  );
}

function HistoricalRecordsSection({
  snapshot,
  inactiveDepts,
  endedLeadership,
}: {
  snapshot: OrganisationSnapshot;
  inactiveDepts: OrganisationSnapshot['departments'];
  endedLeadership: OrganisationSnapshot['leadershipAssignments'];
}) {
  const deptById = new Map(snapshot.departments.map((d) => [d.id, d]));
  const memberById = new Map(snapshot.members.map((m) => [m.id, m.displayName]));

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <h2 className="text-base font-bold text-ink">Historical &amp; inactive records</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {inactiveDepts.map((dept) => (
          <Card key={dept.id} className="space-y-1 border-dashed p-4">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-ink">{dept.name} ({dept.code})</strong>
              <Badge tone="warn">Inactive</Badge>
            </div>
            <p className="text-mut">Type: {dept.departmentType} · Preserved for historical references.</p>
          </Card>
        ))}
        {endedLeadership.map((row) => (
          <Card key={row.id} className="space-y-1 border-dashed p-4">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-ink">{memberById.get(row.userId) ?? 'Former leader'}</strong>
              <Badge>{row.roleKey.toUpperCase()}</Badge>
            </div>
            <p className="text-mut">
              {deptById.get(row.departmentId)?.name ?? 'Department'} · Ended {formatCampusDate(row.effectiveTo ?? row.effectiveFrom)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
