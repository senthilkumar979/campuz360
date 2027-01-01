import { createClient, getUser } from '@campuz360/auth/server';

export async function isProfileActive(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return false;
  return data.is_active === true;
}

export async function getActiveResidentUser() {
  const user = await getUser();
  if (!user) return null;
  const isActive = await isProfileActive(user.id);
  if (!isActive) return null;
  return user;
}
