'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@campuz360/auth/server';
import { requireClassManagerScope } from '@/lib/classes-queries';
import {
  classCreateSchema,
  classInchargeSchema,
  classStatusSchema,
  classUpdateSchema,
  type ClassErrorCode,
  type ClassSuccessCode,
} from '@/lib/classes-schemas';

const REDIRECT_PATH = '/organisation/classes';
const CLASSES_REVALIDATE_PATH = '/nexus/organisation/classes';
const BUILDER_REVALIDATE_PATH = '/nexus/organisation/builder';
const PEOPLE_REVALIDATE_PATH = '/nexus/organisation/people';

function fail(code: ClassErrorCode): never {
  redirect(`${REDIRECT_PATH}?error=${code}&flash=${Date.now().toString(36)}`);
}

function succeed(code: ClassSuccessCode): never {
  revalidatePath(CLASSES_REVALIDATE_PATH);
  revalidatePath(BUILDER_REVALIDATE_PATH);
  revalidatePath(PEOPLE_REVALIDATE_PATH);
  redirect(`${REDIRECT_PATH}?success=${code}&flash=${Date.now().toString(36)}`);
}

function mapClassDbError(error: { code?: string; message?: string } | null): ClassErrorCode {
  const code = error?.code;
  const msg = (error?.message ?? '').toLowerCase();
  if (code === '42501') return 'permission_denied';
  if (code === 'P0002') return 'class_not_found';
  if (code === '23505') return 'duplicate_class';
  if (code === '23514') {
    if (msg.includes('professor') || msg.includes('hod')) return 'ineligible_teacher';
    return 'non_student_department';
  }
  return 'action_failed';
}

async function requireScopeWithCampus() {
  const scope = await requireClassManagerScope();
  if (!scope.campus) fail('no_campus');
  return scope;
}

export async function createClassAction(formData: FormData): Promise<void> {
  const scope = await requireScopeWithCampus();
  const parsed = classCreateSchema.safeParse({
    departmentId: String(formData.get('departmentId') ?? ''),
    code: String(formData.get('code') ?? ''),
    name: String(formData.get('name') ?? ''),
    academicYear: String(formData.get('academicYear') ?? ''),
    section: formData.get('section') ? String(formData.get('section')) : undefined,
  });
  if (!parsed.success) fail('invalid_input');

  const { departmentId, code, name, academicYear, section } = parsed.data;
  if (!scope.isCampusWide && !scope.allowedDepartmentIds.includes(departmentId)) {
    fail('permission_denied');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('create_class', {
    p_department_id: departmentId,
    p_code: code,
    p_name: name,
    p_academic_year: academicYear,
    p_section: section,
  });
  if (error) fail(mapClassDbError(error));
  succeed('class_created');
}

export async function updateClassAction(formData: FormData): Promise<void> {
  await requireScopeWithCampus();
  const parsed = classUpdateSchema.safeParse({
    classId: String(formData.get('classId') ?? ''),
    code: String(formData.get('code') ?? ''),
    name: String(formData.get('name') ?? ''),
    academicYear: String(formData.get('academicYear') ?? ''),
    section: formData.get('section') ? String(formData.get('section')) : undefined,
  });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { classId, code, name, academicYear, section } = parsed.data;
  const { error } = await supabase.rpc('update_class', {
    p_class_id: classId,
    p_code: code,
    p_name: name,
    p_academic_year: academicYear,
    p_section: section,
  });
  if (error) fail(mapClassDbError(error));
  succeed('class_updated');
}

export async function setClassStatusAction(formData: FormData): Promise<void> {
  await requireScopeWithCampus();
  const parsed = classStatusSchema.safeParse({
    classId: String(formData.get('classId') ?? ''),
    status: String(formData.get('status') ?? ''),
  });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { error } = await supabase.rpc('set_class_status', {
    p_class_id: parsed.data.classId,
    p_status: parsed.data.status,
  });
  if (error) fail(mapClassDbError(error));
  succeed(parsed.data.status === 'inactive' ? 'class_deactivated' : 'class_restored');
}

export async function assignClassInchargeAction(formData: FormData): Promise<void> {
  await requireScopeWithCampus();
  const parsed = classInchargeSchema.safeParse({
    classId: String(formData.get('classId') ?? ''),
    userId: String(formData.get('userId') ?? ''),
  });
  if (!parsed.success) fail('invalid_input');

  const supabase = await createClient();
  const { error } = await supabase.rpc('assign_class_incharge', {
    p_class_id: parsed.data.classId,
    p_user_id: parsed.data.userId,
  });
  if (error) fail(mapClassDbError(error));
  succeed('incharge_assigned');
}
