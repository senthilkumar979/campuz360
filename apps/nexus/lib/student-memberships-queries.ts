import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import type { AutPermissionCode } from '@campuz360/contracts';
import type { CampusRecord } from './organisation-graph';
import { ORGANISATION_MANAGE_PERMISSION, resolveActorCampus } from './organisation-queries';
import { unwrapRelation } from './roles';
import type { PlacementClassRef, PlacementStudentRef } from './student-memberships-schemas';

export const STUDENTS_ASSIGN_PERMISSION: AutPermissionCode = 'students.assign';

export interface StudentPlacementScope {
  userId: string;
  campus: CampusRecord | null;
  isCampusWide: boolean;
  allowedDepartmentIds: string[];
}

export interface StudentMembershipRow {
  id: string;
  studentProfileId: string;
  studentName: string;
  studentEmail: string | null;
  classId: string;
  classCode: string;
  className: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  academicYear: string;
  validFrom: string;
  validTo: string | null;
  status: 'active' | 'transferred' | 'closed';
  transferReason: string | null;
}

export interface PlacementSnapshot {
  campus: CampusRecord;
  departments: Array<{ id: string; code: string; name: string }>;
  classes: PlacementClassRef[];
  students: PlacementStudentRef[];
  memberships: StudentMembershipRow[];
}

export async function requireStudentPlacementScope(): Promise<StudentPlacementScope> {
  const user = await getUser();
  if (!user) redirect('/login');
  const supabase = await createClient();
  const [{ data: canManageOrg }, { data: canAssignStudents }, campus] = await Promise.all([
    supabase.rpc('has_permission', { p_user_id: user.id, p_permission: ORGANISATION_MANAGE_PERMISSION }),
    supabase.rpc('has_permission', { p_user_id: user.id, p_permission: STUDENTS_ASSIGN_PERMISSION }),
    resolveActorCampus(user.id),
  ]);
  if (!campus) {
    if (!canManageOrg && !canAssignStudents) redirect('/');
    return { userId: user.id, campus: null, isCampusWide: true, allowedDepartmentIds: [] };
  }
  if (canManageOrg) return { userId: user.id, campus, isCampusWide: true, allowedDepartmentIds: [] };

  const { data: hodRows } = await supabase
    .from('department_leadership_assignments')
    .select('department_id')
    .eq('campus_id', campus.id)
    .eq('user_id', user.id)
    .eq('role_key', 'hod')
    .eq('is_primary', true)
    .is('effective_to', null);
  const allowedDepartmentIds = [...new Set((hodRows ?? []).map((r) => r.department_id))];
  if (!canAssignStudents && allowedDepartmentIds.length === 0) redirect('/');
  return { userId: user.id, campus, isCampusWide: Boolean(canAssignStudents && allowedDepartmentIds.length === 0), allowedDepartmentIds };
}

type RawJoinedClass = { id: string; code: string; name: string; department_id: string; departments: { id: string; code: string; name: string } | { id: string; code: string; name: string }[] | null };

function mapMembershipRow(row: {
  id: string; student_profile_id: string; class_id: string; academic_year: string;
  valid_from: string; valid_to: string | null; status: string; transfer_reason: string | null;
  profiles?: { display_name: string | null; email: string | null } | { display_name: string | null; email: string | null }[] | null;
  classes?: RawJoinedClass | RawJoinedClass[] | null;
}): StudentMembershipRow {
  const profile = unwrapRelation(row.profiles ?? null);
  const cls = unwrapRelation(row.classes ?? null);
  const dept = unwrapRelation(cls?.departments ?? null);
  return {
    id: row.id,
    studentProfileId: row.student_profile_id,
    studentName: profile?.display_name?.trim() || profile?.email || 'Student',
    studentEmail: profile?.email ?? null,
    classId: row.class_id,
    classCode: cls?.code ?? '—',
    className: cls?.name ?? 'Class',
    departmentId: dept?.id ?? cls?.department_id ?? '',
    departmentCode: dept?.code ?? '—',
    departmentName: dept?.name ?? 'Department',
    academicYear: row.academic_year,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    status: (row.status as StudentMembershipRow['status']) ?? 'active',
    transferReason: row.transfer_reason,
  };
}

export async function loadPlacementSnapshot(scope: StudentPlacementScope, studentId?: string | null): Promise<PlacementSnapshot> {
  if (!scope.campus) throw new Error('Campus is required to load student placements.');
  const supabase = await createClient();

  let deptQuery = supabase.from('departments').select('id, code, name, has_students, status').eq('campus_id', scope.campus.id).eq('has_students', true).eq('status', 'active').order('name');
  if (!scope.isCampusWide && scope.allowedDepartmentIds.length > 0) deptQuery = deptQuery.in('id', scope.allowedDepartmentIds);

  const [deptsRes, classesRes, membersRes, membershipsRes] = await Promise.all([
    deptQuery,
    supabase.from('classes').select('id, department_id, code, academic_year, status, departments!inner(code, has_students, status)').eq('campus_id', scope.campus.id).order('academic_year', { ascending: false }).order('code'),
    supabase.from('campus_memberships').select('user_id, profiles(id, display_name, email, is_active)').eq('campus_id', scope.campus.id).is('valid_to', null),
    supabase.from('student_class_memberships').select('id, student_profile_id, class_id, academic_year, valid_from, valid_to, status, transfer_reason, profiles!student_class_memberships_student_profile_id_fkey(display_name, email), classes(id, code, name, department_id, departments(id, code, name))').eq('campus_id', scope.campus.id).order('valid_from', { ascending: false }),
  ]);
  const firstError = [deptsRes.error, classesRes.error, membersRes.error, membershipsRes.error].find(Boolean);
  if (firstError) throw new Error(`Failed to load student placements: ${firstError.message}`);

  const departments = (deptsRes.data ?? []).map((d) => ({ id: d.id, code: d.code, name: d.name }));
  const allowedDeptIds = new Set(departments.map((d) => d.id));
  const classes: PlacementClassRef[] = (classesRes.data ?? [])
    .map((c) => {
      const dept = unwrapRelation(c.departments as { code: string; has_students: boolean; status: string } | { code: string; has_students: boolean; status: string }[] | null);
      return {
        id: c.id, departmentId: c.department_id, departmentCode: dept?.code ?? '—', code: c.code, academicYear: c.academic_year,
        hasStudents: Boolean(dept?.has_students), isActive: c.status === 'active' && dept?.status === 'active',
      };
    })
    .filter((c) => scope.isCampusWide || allowedDeptIds.has(c.departmentId));

  const students: PlacementStudentRef[] = (membersRes.data ?? []).flatMap((m) => {
    const p = unwrapRelation(m.profiles as { id: string; display_name: string | null; email: string | null; is_active: boolean } | { id: string; display_name: string | null; email: string | null; is_active: boolean }[] | null);
    if (!p) return [];
    return [{ id: p.id, email: p.email, displayName: p.display_name?.trim() || p.email || 'Campus user', isActive: p.is_active }];
  }).sort((a, b) => a.displayName.localeCompare(b.displayName));

  const allMemberships = (membershipsRes.data ?? []).map((r) => mapMembershipRow(r as unknown as Parameters<typeof mapMembershipRow>[0]));
  const memberships = studentId ? allMemberships.filter((m) => m.studentProfileId === studentId) : allMemberships;
  return { campus: scope.campus, departments, classes, students, memberships };
}

export async function loadOwnStudentPlacement(userId: string): Promise<StudentMembershipRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('student_class_memberships')
    .select('id, student_profile_id, class_id, academic_year, valid_from, valid_to, status, transfer_reason, classes(id, code, name, department_id, departments(id, code, name))')
    .eq('student_profile_id', userId)
    .eq('status', 'active')
    .is('valid_to', null)
    .order('academic_year', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapMembershipRow(data as unknown as Parameters<typeof mapMembershipRow>[0]);
}
