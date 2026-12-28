import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Permission } from '@campuz360/contracts';
import { getSupabaseEnv, hasSupabaseEnv } from './env';
import { NEXUS_LOGIN_PATH, NEXUS_SUSPENDED_PATH, shellUrl } from './urls';

export { hasSupabaseEnv };

interface CookieToSet {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

export const createClient = cache(async () => {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — middleware will refresh sessions.
        }
      },
    },
  });
});

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
});

export const getUserPermissions = cache(async (userId: string): Promise<Permission[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_user_permissions', { p_user_id: userId });
  if (error || !data) return [];
  return data as Permission[];
});

export async function userHasPermission(userId: string, permission: Permission) {
  const permissions = await getUserPermissions(userId);
  return permissions.includes(permission);
}

export async function isUserActive(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return false;
  return data.is_active === true;
}

export async function requireActiveUser() {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const isActive = await isUserActive(user.id);
  if (!isActive) redirect(shellUrl(NEXUS_SUSPENDED_PATH));
  return user;
}

export async function getActiveUser() {
  const user = await getUser();
  if (!user) return null;
  const isActive = await isUserActive(user.id);
  if (!isActive) return null;
  return user;
}
