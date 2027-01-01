import { z } from 'zod';
import { createClient, getUserPermissions } from '@campuz360/auth/server';

const uuidSchema = z.string().uuid();

export function readUuid(formData: FormData, name: string) {
  const value = formData.get(name);
  const parsed = typeof value === 'string' ? uuidSchema.safeParse(value) : null;
  if (!parsed?.success) {
    throw new Error(`Invalid ${name}.`);
  }
  return parsed.data;
}

export function hasModeratorAccess(
  role: string | null | undefined,
  status: string | null | undefined,
  permissions: string[],
) {
  return (
    (role === 'moderator' && status === 'active') ||
    permissions.includes('sphere.moderate') ||
    permissions.includes('sphere.admin')
  );
}

export async function ensureActiveMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  communityId: string,
) {
  const { data: membership, error } = await supabase
    .from('sphere_memberships')
    .select('status')
    .eq('community_id', communityId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error('Could not verify community membership.');
  if (membership?.status !== 'active') {
    throw new Error('An active community membership is required.');
  }
}

export async function canModerateCommunity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  communityId: string,
) {
  const { data: membership, error } = await supabase
    .from('sphere_memberships')
    .select('role, status')
    .eq('community_id', communityId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error('Could not verify community permissions.');

  const permissions = await getUserPermissions(userId);
  return hasModeratorAccess(membership?.role, membership?.status, permissions);
}
