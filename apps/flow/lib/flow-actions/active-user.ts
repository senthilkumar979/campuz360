import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';

async function isFlowUserActive(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', userId)
    .maybeSingle();
  return !error && data?.is_active === true;
}

export async function getFlowActiveUser() {
  const user = await getUser();
  if (!user || !(await isFlowUserActive(user.id))) return null;
  return user;
}

export async function requireFlowActiveUser() {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  if (!(await isFlowUserActive(user.id))) redirect(shellUrl('/nexus/suspended'));
  return user;
}
