'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient, getUser } from '@campuz360/auth/server';

const unsuspendUserSchema = z.object({
  userId: z.string().uuid(),
});

export async function unsuspendUserAction(formData: FormData): Promise<void> {
  const parsed = unsuspendUserSchema.safeParse({
    userId: formData.get('userId'),
  });
  if (!parsed.success) return;

  const user = await getUser();
  if (!user) return;

  const targetId = parsed.data.userId;
  if (targetId === user.id) return;

  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', {
    p_user_id: user.id,
    p_permission: 'nexus.admin',
  });
  if (!allowed) return;

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetId)
    .eq('is_active', false)
    .select('id')
    .maybeSingle();
  if (error || !updated) return;

  await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'user.unsuspend',
    meta: {},
  });

  revalidatePath('/directory');
  revalidatePath('/');
}
