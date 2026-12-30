import type { createClient } from '@campuz360/auth/server';
import type { Permission } from '@campuz360/contracts';
import { canViewAnnouncement, type AnnouncementAudience } from './announcements';

type ConnectClient = Awaited<ReturnType<typeof createClient>>;

interface PermissionKeyRow {
  key: string;
}

interface RolePermissionRow {
  permissions: PermissionKeyRow | PermissionKeyRow[] | null;
}

interface RoleRow {
  role_permissions: RolePermissionRow[] | null;
}

interface UserRoleRow {
  user_id: string;
  roles: RoleRow | RoleRow[] | null;
}

function extractPermissions(row: UserRoleRow): Permission[] {
  const roles = Array.isArray(row.roles) ? row.roles : row.roles ? [row.roles] : [];
  const keys: Permission[] = [];
  for (const role of roles) {
    for (const rp of role.role_permissions ?? []) {
      const perms = Array.isArray(rp.permissions)
        ? rp.permissions
        : rp.permissions
          ? [rp.permissions]
          : [];
      for (const p of perms) keys.push(p.key as Permission);
    }
  }
  return keys;
}

export async function resolveAudienceRecipientIds(
  supabase: ConnectClient,
  audience: AnnouncementAudience,
  authorId: string,
): Promise<string[]> {
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id')
    .eq('is_active', true)
    .limit(200);
  const activeIds = (profiles ?? []).map((p: { id: string }) => p.id);
  if (!activeIds.length || audience === 'all') return activeIds;

  const { data: roleRows, error } = await supabase
    .from('user_roles')
    .select('user_id, roles(role_permissions(permissions(key)))')
    .in('user_id', activeIds);
  if (error) return activeIds.filter((id) => id === authorId);

  const permissionsByUser = new Map<string, Set<Permission>>();
  for (const row of (roleRows ?? []) as UserRoleRow[]) {
    const existing = permissionsByUser.get(row.user_id) ?? new Set<Permission>();
    for (const key of extractPermissions(row)) existing.add(key);
    permissionsByUser.set(row.user_id, existing);
  }

  return activeIds.filter((userId) =>
    canViewAnnouncement(
      { audience, author_id: authorId },
      { userId, permissions: Array.from(permissionsByUser.get(userId) ?? []) },
    ),
  );
}
