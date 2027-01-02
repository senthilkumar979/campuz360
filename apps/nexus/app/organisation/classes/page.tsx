import { getUserPermissions } from '@campuz360/auth/server';
import { Badge, Card, DataTable, EmptyState, ModuleChrome, PageIntro, type DataTableColumn } from '@campuz360/ui';
import { loadClassesSnapshot, requireClassManagerScope } from '@/lib/classes-queries';
import { getClassErrorMessage, getClassSuccessMessage, parseClassFilters } from '@/lib/classes-schemas';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { OrgBuilderToast } from '../builder/OrgBuilderToast';
import { ClassesFilters } from './ClassesFilters';
import { ClassRowActions } from './ClassRowActions';
import { CreateClassModal } from './CreateClassModal';

interface ClassesPageProps {
  searchParams?: Promise<{
    departmentId?: string;
    academicYear?: string;
    status?: string;
    error?: string;
    success?: string;
    flash?: string;
  }>;
}

const COLUMNS: DataTableColumn[] = [
  { id: 'class', header: 'Class' },
  { id: 'department', header: 'Department' },
  { id: 'year', header: 'Academic year' },
  { id: 'incharge', header: 'Class Incharge' },
  { id: 'status', header: 'Status' },
  { id: 'actions', header: 'Actions' },
];

export default async function ClassesPage({ searchParams }: ClassesPageProps) {
  const scope = await requireClassManagerScope();
  const [permissions, inbox] = await Promise.all([
    getUserPermissions(scope.userId),
    loadCampusInboxPreview(scope.userId),
  ]);
  const params = (await searchParams) ?? {};
  const filters = parseClassFilters(params);
  const errorMessage = getClassErrorMessage(params.error);
  const successMessage = getClassSuccessMessage(params.success);
  const flashCode = params.error ? `error:${params.error}` : params.success ? `success:${params.success}` : null;
  const flashId = flashCode && params.flash ? `${flashCode}:${params.flash}` : flashCode;

  return (
    <ModuleChrome
      title="Nexus"
      moduleId="nexus"
      color="#00b3ee"
      homeHref="/nexus"
      currentPath="/nexus/organisation/classes"
      nav={nexusNav(permissions, scope.isCampusWide, !scope.isCampusWide && scope.allowedDepartmentIds.length > 0)}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Nexus · Organisation"
        title="Classes"
        description="Manage classes inside student-facing departments and assign scoped Class Incharge teachers."
      />

      <OrgBuilderToast
        message={errorMessage ?? successMessage}
        tone={errorMessage ? 'error' : 'success'}
        clearHref="/nexus/organisation/classes"
        flashId={flashId}
      />

      {!scope.campus ? (
        <EmptyState title="No active campus assigned" description="Your account needs an active campus membership before managing classes." />
      ) : (
        <ClassesBody scope={scope} filters={filters} />
      )}
    </ModuleChrome>
  );
}

async function ClassesBody({
  scope,
  filters,
}: {
  scope: Awaited<ReturnType<typeof requireClassManagerScope>>;
  filters: ReturnType<typeof parseClassFilters>;
}) {
  const snapshot = await loadClassesSnapshot(scope, filters);
  const selectedDept = filters.departmentId
    ? snapshot.departments.find((d) => d.id === filters.departmentId) ?? null
    : null;
  const isSelectedNonStudent = Boolean(selectedDept && !selectedDept.hasStudents);
  const activeCount = snapshot.classes.filter((c) => c.status === 'active').length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-mut">
          <strong className="text-ink">{snapshot.classes.length}</strong> {snapshot.classes.length === 1 ? 'class' : 'classes'} ({activeCount} active) ·{' '}
          {scope.isCampusWide ? `${snapshot.campus.name} (campus-wide)` : 'Your HoD department scope'}
        </p>
        {isSelectedNonStudent ? (
          <Badge tone="default">Non-student-facing — classes disabled</Badge>
        ) : (
          <CreateClassModal studentFacingDepartments={snapshot.studentFacingDepartments} defaultDepartmentId={filters.departmentId} />
        )}
      </div>

      <ClassesFilters departments={snapshot.departments} academicYears={snapshot.academicYears} filters={filters} />

      {snapshot.classes.length === 0 ? (
        <EmptyState
          title={isSelectedNonStudent ? 'No classes required for this department' : 'No classes found'}
          description={
            isSelectedNonStudent
              ? `${selectedDept?.name} is configured as non-student-facing and does not require classes or student memberships.`
              : 'Create a class in a student-facing department or adjust the active filters.'
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <DataTable
              caption="Department classes"
              columns={COLUMNS}
              rows={snapshot.classes.map((item) => ({
                id: item.id,
                cells: {
                  class: (
                    <div>
                      <div className="font-bold text-ink">{item.name}</div>
                      <div className="text-xs text-mut">{item.code}{item.section ? ` · Section ${item.section}` : ''}</div>
                    </div>
                  ),
                  department: <span className="text-xs text-ink">{item.departmentName} ({item.departmentCode})</span>,
                  year: <span className="text-xs text-ink">{item.academicYear}</span>,
                  incharge: item.inchargeName ? <Badge>{item.inchargeName}</Badge> : <span className="text-xs text-mut">Unassigned</span>,
                  status: <Badge tone={item.status === 'active' ? 'success' : 'warn'}>{item.status === 'active' ? 'Active' : 'Inactive'}</Badge>,
                  actions: <ClassRowActions item={item} eligibleTeachers={snapshot.eligibleTeachers} />,
                },
              }))}
            />
          </div>

          <div className="space-y-3 md:hidden">
            {snapshot.classes.map((item) => (
              <Card key={item.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-ink">{item.name}</div>
                    <p className="text-mut">{item.code}{item.section ? ` · Sec ${item.section}` : ''} · {item.academicYear}</p>
                  </div>
                  <Badge tone={item.status === 'active' ? 'success' : 'warn'}>{item.status === 'active' ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="text-mut">{item.departmentName} ({item.departmentCode}) · Incharge: {item.inchargeName ?? 'Unassigned'}</p>
                <ClassRowActions item={item} eligibleTeachers={snapshot.eligibleTeachers} />
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
