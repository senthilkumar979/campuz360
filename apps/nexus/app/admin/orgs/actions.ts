'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { createClient } from '@campuz360/auth/server';
import { requireAdminCapability } from '@/lib/admin-grants-server';
import {
  assignMemberSchema,
  createOrgSchema,
  removeMemberSchema,
  type OrgErrorCode,
  type OrgSuccessCode,
} from './org-schemas';

const ORGS_REDIRECT_PATH = '/admin/orgs';
const ORGS_REVALIDATE_PATH = '/nexus/admin/orgs';

function redirectError(code: OrgErrorCode): never {
  redirect(`${ORGS_REDIRECT_PATH}?error=${code}`);
}

function redirectSuccess(code: OrgSuccessCode): never {
  revalidatePath(ORGS_REVALIDATE_PATH);
  redirect(`${ORGS_REDIRECT_PATH}?success=${code}`);
}

async function requireOrgAdmin() {
  const auth = await requireAdminCapability('manage_organisation');
  if (!auth.ok) redirect(auth.status === 401 ? '/login' : '/');
  return auth;
}

function handleDbError(context: string, error: { code?: string } | null): never {
  console.error(`[nexus:orgs] ${context}:`, error?.code ?? 'unknown');
  if (error?.code === '42501') redirectError('permission_denied');
  redirectError('action_failed');
}

async function recordAudit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  actorId: string,
  targetId: string | null,
  action: string,
  meta: Record<string, unknown>,
): Promise<boolean> {
  const { error } = await supabase.from('audit_events').insert({
    actor_id: actorId,
    target_id: targetId,
    action,
    meta,
  });
  if (error) {
    console.error('[nexus:orgs] audit insert failed:', error.code ?? 'unknown');
    return false;
  }
  return true;
}

export async function createOrgAction(formData: FormData): Promise<void> {
  const { user: actor, supabase } = await requireOrgAdmin();
  const rawParentId = formData.get('parentId');
  const parsed = createOrgSchema.safeParse({
    name: String(formData.get('name') ?? ''),
    parentId: rawParentId === null ? undefined : String(rawParentId),
  });
  if (!parsed.success) {
    redirectError(parsed.error.issues[0]?.path[0] === 'parentId' ? 'invalid_parent' : 'invalid_org_name');
  }

  const { name, parentId } = parsed.data;
  if (parentId !== null) {
    const { data: parent, error: parentErr } = await supabase
      .from('org_units')
      .select('id')
      .eq('id', parentId)
      .maybeSingle();
    if (parentErr) handleDbError('createOrg parent lookup', parentErr);
    if (!parent) redirectError('parent_not_found');
  }

  const { data: created, error } = await supabase
    .from('org_units')
    .insert({ name, parent_id: parentId })
    .select('id')
    .single();
  if (error || !created) handleDbError('createOrg insert', error);

  const audited = await recordAudit(supabase, actor.id, null, 'org.create', { orgUnitId: created.id, name, parentId });
  if (!audited) {
    revalidatePath(ORGS_REVALIDATE_PATH);
    redirectError('audit_failed');
  }
  redirectSuccess('org_created');
}

export async function assignMemberAction(formData: FormData): Promise<void> {
  const { user: actor, supabase } = await requireOrgAdmin();
  const parsed = assignMemberSchema.safeParse({
    orgId: String(formData.get('orgId') ?? ''),
    userId: String(formData.get('userId') ?? ''),
  });
  if (!parsed.success) redirectError('invalid_member');

  const { orgId, userId } = parsed.data;
  const { error } = await supabase.from('org_memberships').insert({ org_unit_id: orgId, user_id: userId });
  if (error) {
    if (error.code === '23505') redirectError('duplicate_member');
    if (error.code === '23503') {
      const { data: org } = await supabase.from('org_units').select('id').eq('id', orgId).maybeSingle();
      redirectError(org ? 'user_not_found' : 'org_not_found');
    }
    handleDbError('assignMember insert', error);
  }

  const audited = await recordAudit(supabase, actor.id, userId, 'org.member.assign', { orgUnitId: orgId });
  if (!audited) {
    revalidatePath(ORGS_REVALIDATE_PATH);
    redirectError('audit_failed');
  }
  redirectSuccess('member_assigned');
}

export async function removeMemberAction(formData: FormData): Promise<void> {
  const { user: actor, supabase } = await requireOrgAdmin();
  const parsed = removeMemberSchema.safeParse({
    membershipId: String(formData.get('membershipId') ?? ''),
    orgId: String(formData.get('orgId') ?? ''),
  });
  if (!parsed.success) redirectError('invalid_member');

  const { membershipId, orgId } = parsed.data;
  const { data: deleted, error } = await supabase
    .from('org_memberships')
    .delete()
    .eq('id', membershipId)
    .eq('org_unit_id', orgId)
    .select('id, user_id')
    .maybeSingle();
  if (error) handleDbError('removeMember delete', error);
  if (!deleted) redirectError('membership_not_found');

  const audited = await recordAudit(supabase, actor.id, deleted.user_id, 'org.member.remove', { orgUnitId: orgId, membershipId });
  if (!audited) {
    revalidatePath(ORGS_REVALIDATE_PATH);
    redirectError('audit_failed');
  }
  redirectSuccess('member_removed');
}
