import type { createClient } from '@campuz360/auth/server';

export const APPROVER_PERMISSIONS = ['flow.leave.approve', 'flow.admin'] as const;

type FlowSupabaseClient = Awaited<ReturnType<typeof createClient>>;

function logLookupFailure(step: string, error: { code?: string; message?: string }) {
  console.error('[flow:submit] approver lookup failed', {
    step,
    code: error.code,
    message: error.message,
  });
}

export async function getActiveFlowApproverIds(
  supabase: FlowSupabaseClient,
  requesterId: string,
): Promise<string[]> {
  const { data: permissions, error: permissionsError } = await supabase
    .from('permissions')
    .select('id')
    .in('key', [...APPROVER_PERMISSIONS]);
  if (permissionsError) {
    logLookupFailure('permissions', permissionsError);
    return [];
  }
  const permissionIds = (permissions ?? []).map((row) => row.id);
  if (!permissionIds.length) return [];

  const { data: rolePermissions, error: rolePermissionsError } = await supabase
    .from('role_permissions')
    .select('role_id')
    .in('permission_id', permissionIds);
  if (rolePermissionsError) {
    logLookupFailure('role_permissions', rolePermissionsError);
    return [];
  }
  const roleIds = [...new Set((rolePermissions ?? []).map((row) => row.role_id))];
  if (!roleIds.length) return [];

  const { data: userRoles, error: userRolesError } = await supabase
    .from('user_roles')
    .select('user_id')
    .in('role_id', roleIds);
  if (userRolesError) {
    logLookupFailure('user_roles', userRolesError);
    return [];
  }
  const candidateIds = [
    ...new Set((userRoles ?? []).map((row) => row.user_id).filter((id) => id !== requesterId)),
  ];
  if (!candidateIds.length) return [];

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id')
    .in('id', candidateIds)
    .eq('is_active', true);
  if (profilesError) {
    logLookupFailure('profiles', profilesError);
    return [];
  }

  return [...new Set((profiles ?? []).map((row) => row.id).filter((id) => id !== requesterId))];
}

export async function notifyFlowApprovers(
  supabase: FlowSupabaseClient,
  requesterId: string,
): Promise<void> {
  const approverIds = await getActiveFlowApproverIds(supabase, requesterId);
  if (!approverIds.length) return;

  await Promise.allSettled(
    approverIds.map(async (approverId) => {
      const { error } = await supabase.rpc('create_notification', {
        p_user_id: approverId,
        p_title: 'New leave request pending approval',
        p_message: 'A student submitted a leave request awaiting advisor review.',
        p_link: '/flow/tasks',
        p_category: 'workflow',
      });
      if (error) {
        console.error('[flow:submit] approver notification failed', {
          code: error.code,
          message: error.message,
        });
      }
    }),
  );
}
