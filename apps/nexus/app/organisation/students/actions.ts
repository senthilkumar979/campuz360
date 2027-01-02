'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@campuz360/auth/server';
import { requireStudentPlacementScope } from '@/lib/student-memberships-queries';
import {
  studentPlacementSchema,
  type PlacementErrorCode,
  type PlacementSuccessCode,
} from '@/lib/student-memberships-schemas';
import { z } from 'zod';

const REDIRECT_PATH = '/organisation/students';
const STUDENTS_REVALIDATE_PATH = '/nexus/organisation/students';
const PROFILE_REVALIDATE_PATH = '/nexus/profile';

const bulkCommitSchema = z.array(studentPlacementSchema).min(1).max(200);

function fail(code: PlacementErrorCode, studentId?: string | null): never {
  const studentQs = studentId ? `&studentId=${encodeURIComponent(studentId)}` : '';
  redirect(`${REDIRECT_PATH}?error=${code}${studentQs}&flash=${Date.now().toString(36)}`);
}

function succeed(code: PlacementSuccessCode, studentId?: string | null): never {
  revalidatePath(STUDENTS_REVALIDATE_PATH);
  revalidatePath(PROFILE_REVALIDATE_PATH);
  const studentQs = studentId ? `&studentId=${encodeURIComponent(studentId)}` : '';
  redirect(`${REDIRECT_PATH}?success=${code}${studentQs}&flash=${Date.now().toString(36)}`);
}

function mapPlacementDbError(error: { code?: string; message?: string } | null): PlacementErrorCode {
  const code = error?.code;
  const msg = (error?.message ?? '').toLowerCase();
  if (code === '42501') return 'permission_denied';
  if (code === '23505') return 'already_assigned';
  if (code === '23514') {
    if (msg.includes('does not belong to the selected department')) return 'dept_class_mismatch';
    if (msg.includes('student-facing')) return 'non_student_department';
    if (msg.includes('transfer reason')) return 'transfer_reason_required';
    if (msg.includes('active')) return 'inactive_target';
  }
  if (code === '23503') return 'inactive_target';
  return 'action_failed';
}

export async function assignOrTransferStudentAction(formData: FormData): Promise<void> {
  const scope = await requireStudentPlacementScope();
  if (!scope.campus) fail('no_campus');

  const rawStudentId = String(formData.get('studentProfileId') ?? '');
  const parsed = studentPlacementSchema.safeParse({
    studentProfileId: rawStudentId,
    departmentId: String(formData.get('departmentId') ?? ''),
    classId: String(formData.get('classId') ?? ''),
    academicYear: String(formData.get('academicYear') ?? ''),
    validFrom: String(formData.get('validFrom') ?? ''),
    reason: formData.get('reason') ? String(formData.get('reason')) : undefined,
  });
  if (!parsed.success) fail('invalid_input', rawStudentId || null);

  const { studentProfileId, departmentId, classId, academicYear, validFrom, reason } = parsed.data;
  if (!scope.isCampusWide && scope.allowedDepartmentIds.length > 0 && !scope.allowedDepartmentIds.includes(departmentId)) {
    fail('permission_denied', studentProfileId);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('assign_or_transfer_student_class', {
    p_student_profile_id: studentProfileId,
    p_department_id: departmentId,
    p_class_id: classId,
    p_academic_year: academicYear,
    p_valid_from: validFrom,
    p_transfer_reason: reason,
  });
  if (error) fail(mapPlacementDbError(error), studentProfileId);
  succeed('assigned', studentProfileId);
}

export async function commitBulkPlacementAction(formData: FormData): Promise<void> {
  const scope = await requireStudentPlacementScope();
  if (!scope.campus) fail('no_campus');

  let rawRows: unknown;
  try {
    rawRows = JSON.parse(String(formData.get('payload') ?? '[]'));
  } catch {
    fail('bulk_invalid');
  }

  const parsed = bulkCommitSchema.safeParse(rawRows);
  if (!parsed.success) fail('bulk_invalid');

  if (!scope.isCampusWide && scope.allowedDepartmentIds.length > 0) {
    const outOfScope = parsed.data.some((row) => !scope.allowedDepartmentIds.includes(row.departmentId));
    if (outOfScope) fail('permission_denied');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('bulk_assign_student_classes', {
    p_rows: parsed.data,
  });
  if (error) fail(mapPlacementDbError(error));
  succeed('bulk_committed');
}
