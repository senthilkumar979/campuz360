import { getUserPermissions } from '@campuz360/auth/server';
import { Badge, DataTable, EmptyState, ModuleChrome, PageIntro, formatCampusDate, type DataTableColumn } from '@campuz360/ui';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { loadPlacementSnapshot, requireStudentPlacementScope } from '@/lib/student-memberships-queries';
import { getPlacementMessage } from '@/lib/student-memberships-schemas';
import { OrgBuilderToast } from '../builder/OrgBuilderToast';
import { BulkPlacementPanel } from './BulkPlacementPanel';
import { PlacementForm } from './PlacementForm';

interface StudentsPageProps {
  searchParams?: Promise<{
    studentId?: string;
    error?: string;
    success?: string;
    flash?: string;
  }>;
}

const COLUMNS: DataTableColumn[] = [
  { id: 'student', header: 'Student' },
  { id: 'placement', header: 'Department / Class' },
  { id: 'year', header: 'Academic year' },
  { id: 'dates', header: 'Effective dates' },
  { id: 'status', header: 'Status' },
  { id: 'reason', header: 'Reason' },
];

export default async function StudentsPlacementPage({ searchParams }: StudentsPageProps) {
  const scope = await requireStudentPlacementScope();
  const [permissions, inbox] = await Promise.all([
    getUserPermissions(scope.userId),
    loadCampusInboxPreview(scope.userId),
  ]);
  const params = (await searchParams) ?? {};
  const { message, tone } = getPlacementMessage(params.error, params.success);
  const flashCode = params.error ? `error:${params.error}` : params.success ? `success:${params.success}` : null;
  const flashId = flashCode && params.flash ? `${flashCode}:${params.flash}` : flashCode;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/organisation/students"
      nav={nexusNav(permissions, scope.isCampusWide, !scope.isCampusWide && scope.allowedDepartmentIds.length > 0)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Nexus · Organisation"
        title="Student placement"
        description="Assign and transfer students across student-facing departments and classes while keeping full membership history."
      />

      <OrgBuilderToast
        message={message}
        tone={tone}
        clearHref={params.studentId ? `/nexus/organisation/students?studentId=${params.studentId}` : '/nexus/organisation/students'}
        flashId={flashId}
      />

      {!scope.campus ? (
        <EmptyState title="No active campus assigned" description="Your account needs an active campus membership before managing student placements." />
      ) : (
        <StudentsPlacementBody scope={scope} studentId={params.studentId ?? null} today={today} />
      )}
    </ModuleChrome>
  );
}

async function StudentsPlacementBody({
  scope,
  studentId,
  today,
}: {
  scope: Awaited<ReturnType<typeof requireStudentPlacementScope>>;
  studentId: string | null;
  today: string;
}) {
  const snapshot = await loadPlacementSnapshot(scope, studentId);

  return (
    <div className="space-y-5">
      <PlacementForm
        students={snapshot.students}
        departments={snapshot.departments}
        classes={snapshot.classes}
        defaultStudentId={studentId}
        today={today}
      />

      <BulkPlacementPanel students={snapshot.students} classes={snapshot.classes} today={today} />

      <div className="space-y-2">
        <h2 className="text-base font-bold text-ink">
          {studentId ? 'Student membership history' : 'Class memberships & history'}
        </h2>
        {snapshot.memberships.length === 0 ? (
          <EmptyState
            title="No student placements yet"
            description="Assign a student above or run a bulk CSV preview to record class memberships."
          />
        ) : (
          <DataTable
            caption="Student class memberships"
            columns={COLUMNS}
            rows={snapshot.memberships.map((row) => ({
              id: row.id,
              cells: {
                student: (
                  <div>
                    <div className="font-bold text-ink">{row.studentName}</div>
                    {row.studentEmail ? <div className="text-xs text-mut">{row.studentEmail}</div> : null}
                  </div>
                ),
                placement: (
                  <div className="text-xs">
                    <span className="font-semibold text-ink">{row.departmentName}</span>
                    <span className="text-mut"> ({row.departmentCode}) · {row.classCode}</span>
                  </div>
                ),
                year: <span className="text-xs text-ink">{row.academicYear}</span>,
                dates: (
                  <span className="text-xs text-mut">
                    {formatCampusDate(row.validFrom)} → {row.validTo ? formatCampusDate(row.validTo) : 'Present'}
                  </span>
                ),
                status: (
                  <Badge tone={row.status === 'active' ? 'success' : row.status === 'transferred' ? 'warn' : 'default'}>
                    {row.status}
                  </Badge>
                ),
                reason: <span className="text-xs text-mut">{row.transferReason || '—'}</span>,
              },
            }))}
          />
        )}
      </div>
    </div>
  );
}
