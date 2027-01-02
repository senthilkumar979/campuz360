'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@campuz360/auth/server';
import { requireOrganisationManager } from '@/lib/organisation-queries';
import {
  departmentCreateSchema,
  departmentStatusSchema,
  departmentUpdateSchema,
  hodAssignmentSchema,
  nodePositionSchema,
  reportingEdgeSchema,
  type OrgBuilderErrorCode,
  type OrgBuilderSuccessCode,
} from '@/lib/organisation-schemas';

const REDIRECT_PATH = '/organisation/builder';
const BUILDER_REVALIDATE_PATH = '/nexus/organisation/builder';
const PEOPLE_REVALIDATE_PATH = '/nexus/organisation/people';

function fail(code: OrgBuilderErrorCode): never {
  redirect(`${REDIRECT_PATH}?error=${code}&flash=${Date.now().toString(36)}`);
}

function succeed(code: OrgBuilderSuccessCode): never {
  revalidatePath(BUILDER_REVALIDATE_PATH);
  revalidatePath(PEOPLE_REVALIDATE_PATH);
  redirect(`${REDIRECT_PATH}?success=${code}&flash=${Date.now().toString(36)}`);
}

function mapDbError(error: { code?: string; message?: string } | null): OrgBuilderErrorCode {
  const code = error?.code;
  const msg = (error?.message ?? '').toLowerCase();
  if (code === '42501') return 'permission_denied';
  if (code === '22023') return 'no_campus';
  if (code === 'P0002') return 'department_not_found';
  if (code === '23505') return msg.includes('hod') ? 'hod_conflict' : 'duplicate_department';
  if (code === '23514') return msg.includes('inactive') ? 'inactive_parent' : 'reporting_cycle';
  if (code === '23503') return msg.includes('campus') || msg.includes('user') ? 'cross_campus_user' : 'invalid_parent';
  return 'action_failed';
}

async function requireManagerWithCampus() {
  const { userId, campus } = await requireOrganisationManager();
  if (!campus) fail('no_campus');
  return { userId, campus };
}

export async function createDepartmentAction(formData: FormData): Promise<void> {
  await requireManagerWithCampus();
  const parsed = departmentCreateSchema.safeParse({
    code: String(formData.get('code') ?? ''),
    name: String(formData.get('name') ?? ''),
    description: String(formData.get('description') ?? ''),
    departmentType: String(formData.get('departmentType') ?? 'academic'),
    hasStudents: formData.get('hasStudents') === 'true' || formData.get('hasStudents') === 'on',
    parentType: String(formData.get('parentType') ?? 'principal'),
    parentDepartmentId: formData.get('parentDepartmentId') ? String(formData.get('parentDepartmentId')) : undefined,
  });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { code, name, description, departmentType, hasStudents, parentType, parentDepartmentId } = parsed.data;
  const { error } = await supabase.rpc('create_department_with_edge', {
    p_code: code,
    p_name: name,
    p_description: description,
    p_department_type: departmentType,
    p_has_students: hasStudents,
    p_parent_type: parentType,
    p_parent_department_id: parentDepartmentId,
  });
  if (error) fail(mapDbError(error));
  succeed('department_created');
}

export async function updateDepartmentAction(formData: FormData): Promise<void> {
  await requireManagerWithCampus();
  const parsed = departmentUpdateSchema.safeParse({
    departmentId: String(formData.get('departmentId') ?? ''),
    code: String(formData.get('code') ?? ''),
    name: String(formData.get('name') ?? ''),
    description: String(formData.get('description') ?? ''),
    departmentType: String(formData.get('departmentType') ?? 'academic'),
    hasStudents: formData.get('hasStudents') === 'true' || formData.get('hasStudents') === 'on',
  });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { departmentId, code, name, description, departmentType, hasStudents } = parsed.data;
  const { error } = await supabase.rpc('update_department', {
    p_department_id: departmentId,
    p_code: code,
    p_name: name,
    p_description: description,
    p_department_type: departmentType,
    p_has_students: hasStudents,
  });
  if (error) fail(mapDbError(error));
  succeed('department_updated');
}

export async function setDepartmentStatusAction(formData: FormData): Promise<void> {
  await requireManagerWithCampus();
  const parsed = departmentStatusSchema.safeParse({ departmentId: String(formData.get('departmentId') ?? ''), status: String(formData.get('status') ?? '') });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { departmentId, status } = parsed.data;
  const { error } = await supabase.rpc('set_department_status', {
    p_department_id: departmentId,
    p_status: status,
  });
  if (error) fail(mapDbError(error));
  succeed(status === 'inactive' ? 'department_deactivated' : 'department_restored');
}

export async function saveReportingParentAction(formData: FormData): Promise<void> {
  await requireManagerWithCampus();
  const parsed = reportingEdgeSchema.safeParse({
    departmentId: String(formData.get('departmentId') ?? ''),
    parentType: String(formData.get('parentType') ?? ''),
    parentDepartmentId: formData.get('parentDepartmentId') ? String(formData.get('parentDepartmentId')) : undefined,
  });
  if (!parsed.success) fail('invalid_parent');

  const supabase = await createClient();
  const { departmentId, parentType, parentDepartmentId } = parsed.data;
  const { error } = await supabase.rpc('update_department_reporting_parent', {
    p_department_id: departmentId,
    p_parent_type: parentType,
    p_parent_department_id: parentDepartmentId,
  });
  if (error) fail(mapDbError(error));
  succeed('reporting_updated');
}

export async function assignPrimaryHodAction(formData: FormData): Promise<void> {
  await requireManagerWithCampus();
  const parsed = hodAssignmentSchema.safeParse({ departmentId: String(formData.get('departmentId') ?? ''), userId: String(formData.get('userId') ?? ''), roleKey: 'hod' });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { departmentId, userId: targetUserId } = parsed.data;
  const { error } = await supabase.rpc('assign_department_primary_hod', {
    p_department_id: departmentId,
    p_user_id: targetUserId,
  });
  if (error) fail(mapDbError(error));
  succeed('hod_assigned');
}

export async function saveNodePositionAction(formData: FormData): Promise<void> {
  const { userId, campus } = await requireManagerWithCampus();
  const parsed = nodePositionSchema.safeParse({ nodeKey: String(formData.get('nodeKey') ?? ''), x: Number(formData.get('x')), y: Number(formData.get('y')) });
  if (!parsed.success) return;

  const supabase = await createClient();
  const { error } = await supabase.from('org_node_positions').upsert(
    { campus_id: campus.id, node_key: parsed.data.nodeKey, x: parsed.data.x, y: parsed.data.y, updated_at: new Date().toISOString(), updated_by: userId },
    { onConflict: 'campus_id,node_key' },
  );
  if (error) throw new Error(`Failed to save node position: ${error.message}`);
  revalidatePath(BUILDER_REVALIDATE_PATH);
}
