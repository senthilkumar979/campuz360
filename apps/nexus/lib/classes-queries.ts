import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import type { CampusRecord } from './organisation-graph';
import { ORGANISATION_MANAGE_PERMISSION, resolveActorCampus } from './organisation-queries';
import type { DepartmentStatus } from './organisation-schemas';
import type { ClassFilters } from './classes-schemas';
import { unwrapRelation } from './roles';

export interface ClassDepartmentOption {
  id: string;
  code: string;
  name: string;
  hasStudents: boolean;
  status: DepartmentStatus;
}

export interface EligibleTeacher {
  userId: string;
  displayName: string;
  email: string | null;
}

export interface ClassListItem {
  id: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  code: string;
  name: string;
  academicYear: string;
  section: string | null;
  status: DepartmentStatus;
  inchargeUserId: string | null;
  inchargeName: string | null;
}

export interface ClassManagerScope {
  userId: string;
  campus: CampusRecord | null;
  isCampusWide: boolean;
  allowedDepartmentIds: string[];
}

export interface ClassesSnapshot {
  campus: CampusRecord;
  departments: ClassDepartmentOption[];
  studentFacingDepartments: ClassDepartmentOption[];
  classes: ClassListItem[];
  academicYears: string[];
  eligibleTeachers: EligibleTeacher[];
}

export async function hasActiveHodDepartment(userId: string): Promise<boolean> {
  const campus = await resolveActorCampus(userId);
  if (!campus) return false;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('department_leadership_assignments')
    .select('department_id')
    .eq('campus_id', campus.id)
    .eq('user_id', userId)
    .eq('role_key', 'hod')
    .eq('is_primary', true)
    .is('effective_to', null)
    .limit(1);
  if (error) return false;
  return Boolean(data && data.length > 0);
}

export async function requireClassManagerScope(): Promise<ClassManagerScope> {
  const user = await getUser();
  if (!user) redirect('/login');
  const supabase = await createClient();
  const [{ data: canManageOrg }, campus] = await Promise.all([
    supabase.rpc('has_permission', { p_user_id: user.id, p_permission: ORGANISATION_MANAGE_PERMISSION }),
    resolveActorCampus(user.id),
  ]);
  if (!campus) {
    if (!canManageOrg) redirect('/');
    return { userId: user.id, campus: null, isCampusWide: true, allowedDepartmentIds: [] };
  }
  if (canManageOrg) return { userId: user.id, campus, isCampusWide: true, allowedDepartmentIds: [] };

  const { data: hodRows, error } = await supabase
    .from('department_leadership_assignments')
    .select('department_id')
    .eq('campus_id', campus.id)
    .eq('user_id', user.id)
    .eq('role_key', 'hod')
    .eq('is_primary', true)
    .is('effective_to', null);
  if (error) throw new Error(`Failed to resolve HoD department scope: ${error.message}`);
  const allowedDepartmentIds = [...new Set((hodRows ?? []).map((r) => r.department_id))];
  if (allowedDepartmentIds.length === 0) redirect('/');
  return { userId: user.id, campus, isCampusWide: false, allowedDepartmentIds };
}

export async function loadClassesSnapshot(scope: ClassManagerScope, filters: ClassFilters): Promise<ClassesSnapshot> {
  if (!scope.campus) throw new Error('Campus is required to load classes.');
  const supabase = await createClient();

  let deptQuery = supabase
    .from('departments')
    .select('id, code, name, has_students, status')
    .eq('campus_id', scope.campus.id)
    .order('name');
  if (!scope.isCampusWide) deptQuery = deptQuery.in('id', scope.allowedDepartmentIds);

  let classQuery = supabase
    .from('classes')
    .select('id, department_id, code, name, academic_year, section, status')
    .eq('campus_id', scope.campus.id)
    .order('academic_year', { ascending: false })
    .order('code');
  if (!scope.isCampusWide) classQuery = classQuery.in('department_id', scope.allowedDepartmentIds);
  if (filters.departmentId) classQuery = classQuery.eq('department_id', filters.departmentId);
  if (filters.academicYear) classQuery = classQuery.eq('academic_year', filters.academicYear);
  if (filters.status !== 'all') classQuery = classQuery.eq('status', filters.status);

  let yearsQuery = supabase.from('classes').select('academic_year').eq('campus_id', scope.campus.id).order('academic_year', { ascending: false });
  if (!scope.isCampusWide) yearsQuery = yearsQuery.in('department_id', scope.allowedDepartmentIds);

  const [deptsRes, classesRes, yearsRes, teachersRes] = await Promise.all([
    deptQuery,
    classQuery,
    yearsQuery,
    supabase.rpc('get_eligible_class_incharge_teachers', { p_campus_id: scope.campus.id }),
  ]);

  const firstError = [deptsRes.error, classesRes.error, yearsRes.error, teachersRes.error].find(Boolean);
  if (firstError) throw new Error(`Failed to load classes snapshot: ${firstError.message}`);

  const departments: ClassDepartmentOption[] = (deptsRes.data ?? []).map((d) => ({
    id: d.id, code: d.code, name: d.name, hasStudents: Boolean(d.has_students), status: d.status as DepartmentStatus,
  }));
  const deptById = new Map(departments.map((d) => [d.id, d]));
  const rawClasses = classesRes.data ?? [];
  const classIds = rawClasses.map((c) => c.id);

  const inchargeByClassId = new Map<string, { userId: string; name: string }>();
  if (classIds.length > 0) {
    const { data: grantRows, error: grantError } = await supabase
      .from('user_roles')
      .select('scope_id, user_id, profiles(display_name, email)')
      .eq('scope_type', 'class')
      .is('effective_to', null)
      .in('scope_id', classIds);
    if (grantError) throw new Error(`Failed to load Class Incharge grants: ${grantError.message}`);
    for (const row of grantRows ?? []) {
      if (!row.scope_id) continue;
      const profile = unwrapRelation(row.profiles as { display_name: string | null; email: string | null } | { display_name: string | null; email: string | null }[] | null);
      inchargeByClassId.set(row.scope_id, { userId: row.user_id, name: profile?.display_name?.trim() || profile?.email || 'Assigned teacher' });
    }
  }

  const classes: ClassListItem[] = rawClasses.map((c) => {
    const dept = deptById.get(c.department_id);
    const incharge = inchargeByClassId.get(c.id);
    return {
      id: c.id, departmentId: c.department_id, departmentCode: dept?.code ?? '—', departmentName: dept?.name ?? 'Department',
      code: c.code, name: c.name, academicYear: c.academic_year, section: c.section, status: c.status as DepartmentStatus,
      inchargeUserId: incharge?.userId ?? null, inchargeName: incharge?.name ?? null,
    };
  });

  const academicYears = [...new Set((yearsRes.data ?? []).map((y) => y.academic_year).filter(Boolean))];
  const eligibleTeachers: EligibleTeacher[] = ((teachersRes.data ?? []) as Array<{ user_id: string; display_name: string; email: string | null }>).map((t) => ({
    userId: t.user_id, displayName: t.display_name, email: t.email,
  }));

  return { campus: scope.campus, departments, studentFacingDepartments: departments.filter((d) => d.hasStudents && d.status === 'active'), classes, academicYears, eligibleTeachers };
}
