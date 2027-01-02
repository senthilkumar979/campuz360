import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import { isKnownAuthRole, type AutPermissionCode } from '@campuz360/contracts';
import type {
  CampusPerson,
  CampusRecord,
  ClassRecord,
  DepartmentRecord,
  LeadershipAssignmentRecord,
  NodePositionRecord,
  OrganisationSnapshot,
  ReportingEdgeRecord,
} from './organisation-graph';
import type {
  DepartmentStatus,
  DepartmentType,
  LeadershipRole,
  ReportingParentType,
} from './organisation-schemas';
import { unwrapRelation } from './roles';

export const ORGANISATION_MANAGE_PERMISSION: AutPermissionCode = 'organisation.manage';

export async function canManageOrganisation(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('has_permission', {
    p_user_id: userId,
    p_permission: ORGANISATION_MANAGE_PERMISSION,
  });
  return !error && Boolean(data);
}

/** Resolves the actor's active primary campus strictly on the server. */
export async function resolveActorCampus(userId: string): Promise<CampusRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('campus_memberships')
    .select('campus_id, is_primary, campuses(id, code, name, is_active)')
    .eq('user_id', userId)
    .is('valid_to', null)
    .order('is_primary', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const campus = unwrapRelation(
    data.campuses as { id: string; code: string; name: string; is_active: boolean } | { id: string; code: string; name: string; is_active: boolean }[] | null,
  );
  if (!campus || !campus.is_active) return null;
  return { id: campus.id, code: campus.code, name: campus.name };
}

export async function requireOrganisationManager(): Promise<{ userId: string; campus: CampusRecord | null }> {
  const user = await getUser();
  if (!user) redirect('/login');
  const allowed = await canManageOrganisation(user.id);
  if (!allowed) redirect('/');
  const campus = await resolveActorCampus(user.id);
  return { userId: user.id, campus };
}

/** Canonical organisation read shared by Builder and People & Reporting Hierarchy. */
export async function loadOrganisationSnapshot(campus: CampusRecord): Promise<OrganisationSnapshot> {
  const supabase = await createClient();
  const [deptsRes, classesRes, edgesRes, leadershipRes, positionsRes, membersRes] = await Promise.all([
    supabase
      .from('departments')
      .select('id, campus_id, code, name, description, department_type, has_students, status')
      .eq('campus_id', campus.id)
      .order('name'),
    supabase
      .from('classes')
      .select('id, campus_id, department_id, code, name, status')
      .eq('campus_id', campus.id)
      .order('name'),
    supabase
      .from('org_reporting_edges')
      .select('id, campus_id, department_id, parent_type, parent_department_id, effective_from, effective_to')
      .eq('campus_id', campus.id)
      .order('effective_from', { ascending: false }),
    supabase
      .from('department_leadership_assignments')
      .select('id, campus_id, department_id, user_id, role_key, is_primary, effective_from, effective_to')
      .eq('campus_id', campus.id)
      .order('effective_from', { ascending: false }),
    supabase
      .from('org_node_positions')
      .select('node_key, x, y')
      .eq('campus_id', campus.id),
    supabase
      .from('campus_memberships')
      .select('user_id, profiles(id, display_name, email, is_active)')
      .eq('campus_id', campus.id)
      .is('valid_to', null),
  ]);

  const firstError = [
    deptsRes.error,
    classesRes.error,
    edgesRes.error,
    leadershipRes.error,
    positionsRes.error,
    membersRes.error,
  ].find(Boolean);
  if (firstError) {
    throw new Error(`Failed to load organisation snapshot: ${firstError.message}`);
  }

  const departments: DepartmentRecord[] = (deptsRes.data ?? []).map((row) => ({
    id: row.id,
    campusId: row.campus_id,
    code: row.code,
    name: row.name,
    description: row.description ?? '',
    departmentType: row.department_type as DepartmentType,
    hasStudents: Boolean(row.has_students),
    status: row.status as DepartmentStatus,
  }));
  const classes: ClassRecord[] = (classesRes.data ?? []).map((row) => ({
    id: row.id,
    campusId: row.campus_id,
    departmentId: row.department_id,
    code: row.code,
    name: row.name,
    status: row.status as DepartmentStatus,
  }));
  const reportingEdges: ReportingEdgeRecord[] = (edgesRes.data ?? []).map((row) => ({
    id: row.id,
    campusId: row.campus_id,
    departmentId: row.department_id,
    parentType: row.parent_type as ReportingParentType,
    parentDepartmentId: row.parent_department_id,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
  }));
  const leadershipAssignments: LeadershipAssignmentRecord[] = (leadershipRes.data ?? [])
    .filter((row) => isKnownAuthRole(row.role_key))
    .map((row) => ({
      id: row.id,
      campusId: row.campus_id,
      departmentId: row.department_id,
      userId: row.user_id,
      roleKey: row.role_key as LeadershipRole,
      isPrimary: Boolean(row.is_primary),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
    }));
  const positions: NodePositionRecord[] = (positionsRes.data ?? []).map((row) => ({
    nodeKey: row.node_key,
    x: Number(row.x),
    y: Number(row.y),
  }));
  const members: CampusPerson[] = [];
  for (const row of membersRes.data ?? []) {
    const profile = unwrapRelation(
      row.profiles as { id: string; display_name: string | null; email: string | null; is_active: boolean } | { id: string; display_name: string | null; email: string | null; is_active: boolean }[] | null,
    );
    if (!profile || !profile.is_active) continue;
    members.push({ id: profile.id, displayName: profile.display_name?.trim() || profile.email || 'Campus user', email: profile.email });
  }
  members.sort((a, b) => a.displayName.localeCompare(b.displayName));

  return { campus, departments, classes, reportingEdges, leadershipAssignments, positions, members };
}
