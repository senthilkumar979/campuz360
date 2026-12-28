import { redirect } from 'next/navigation';
import type { Permission } from '@campuz360/contracts';
import {
  createClient,
  getActiveUser,
  getUser,
  getUserPermissions,
  isUserActive,
  userHasPermission,
} from '@campuz360/auth/server';

export { isUserActive };

export async function requireActiveUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  const isActive = await isUserActive(user.id);
  if (!isActive) redirect('/suspended');
  return user;
}

export async function requireActivePermission(required: Permission | Permission[]) {
  const user = await requireActiveUser();
  const permissions = await getUserPermissions(user.id);
  const requiredList = Array.isArray(required) ? required : [required];
  const isAllowed = requiredList.some((permission) => permissions.includes(permission));
  if (!isAllowed) redirect('/');
  return { user, permissions };
}

export async function getActiveUserForAction() {
  return getActiveUser();
}

export async function getActiveAdminForAction() {
  const user = await getActiveUser();
  if (!user) return null;
  const isAdmin = await userHasPermission(user.id, 'nexus.admin');
  if (!isAdmin) return null;
  const supabase = await createClient();
  return { user, supabase };
}
