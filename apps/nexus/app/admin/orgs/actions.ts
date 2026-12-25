'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient, getUser, userHasPermission } from '@campuz360/auth/server';
import {
  assignMemberSchema,
  createOrgSchema,
  ORG_FLASH_COOKIE,
  removeMemberSchema,
  type OrgErrorCode,
  type OrgSuccessCode,
} from './org-schemas';

const ORGS_ROUTE = '/admin/orgs';

function redirectError(code: OrgErrorCode): never {
  redirect(`${ORGS_ROUTE}?error=${code}`);
}

async function finishSuccess(code: OrgSuccessCode): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ORG_FLASH_COOKIE, `${code}:${Date.now()}`, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 5,
  });
  revalidatePath(ORGS_ROUTE);
}

async function requireNexusAdmin() {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!(await userHasPermission(user.id, 'nexus.admin'))) redirect('/');
  return user;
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
) {
  await supabase.from('audit_events').insert({ actor_id: actorId, target_id: targetId, action, meta });
}

export async function createOrgAction(formData: FormData): Promise<void> {
  const actor = await requireNexusAdmin();
  const rawParentId = formData.get('parentId');
  const parsed = createOrgSchema.safeParse({
    name: String(formData.get('name') ?? ''),
    parentId: rawParentId === null ? undefined : String(rawParentId),
  });
  if (!parsed.success) {
    redirectError(parsed.error.issues[0]?.path[0] === 'parentId' ? 'invalid_parent' : 'invalid_org_name');
  }

  const supabase = await createClient();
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

  await recordAudit(supabase, actor.id, null, 'org.create', { orgUnitId: created.id, name, parentId });
  await finishSuccess('org_created');
}

export async function assignMemberAction(formData: FormData): Promise<void> {
  const actor = await requireNexusAdmin();
  const parsed = assignMemberSchema.safeParse({
    orgId: String(formData.get('orgId') ?? ''),
    userId: String(formData.get('userId') ?? ''),
  });
  if (!parsed.success) redirectError('invalid_member');

  const supabase = await createClient();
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

  await recordAudit(supabase, actor.id, userId, 'org.member.assign', { orgUnitId: orgId });
  await finishSuccess('member_assigned');
}

export async function removeMemberAction(formData: FormData): Promise<void> {
  const actor = await requireNexusAdmin();
  const parsed = removeMemberSchema.safeParse({
    membershipId: String(formData.get('membershipId') ?? ''),
    orgId: String(formData.get('orgId') ?? ''),
  });
  if (!parsed.success) redirectError('invalid_member');

  const supabase = await createClient();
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

  await recordAudit(supabase, actor.id, deleted.user_id, 'org.member.remove', { orgUnitId: orgId, membershipId });
  await finishSuccess('member_removed');
}
