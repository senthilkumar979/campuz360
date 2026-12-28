'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@campuz360/auth/server';
import { campusNowIso } from '@campuz360/ui';
import { requireActiveUser } from '../../lib/access';
import {
  AVATAR_BUCKET,
  getAvatarPath,
  validateAvatarBytes,
  validateWebpBytes,
} from '../../lib/avatar';

function fail(code: string): never {
  redirect(`/profile?avatarError=${encodeURIComponent(code)}`);
}

export async function uploadAvatarAction(formData: FormData): Promise<void> {
  const user = await requireActiveUser();

  const avatarEntry = formData.get('avatar');
  if (!(avatarEntry instanceof File)) {
    fail('missing_file');
  }

  const originalEntry = formData.get('originalFile');
  if (originalEntry !== null) {
    if (!(originalEntry instanceof File)) {
      fail('invalid_type');
    }
    if (originalEntry.size === 0) {
      fail('empty_file');
    }
    const originalBytes = new Uint8Array(await originalEntry.arrayBuffer());
    const originalResult = validateAvatarBytes(originalEntry.type, originalEntry.size, originalBytes);
    if (!originalResult.ok) {
      fail(originalResult.error);
    }
  }

  const webpBytes = new Uint8Array(await avatarEntry.arrayBuffer());
  const webpResult = validateWebpBytes(avatarEntry.type, avatarEntry.size, webpBytes);
  if (!webpResult.ok) {
    fail(webpResult.error);
  }

  const avatarPath = getAvatarPath(user.id);
  const supabase = await createClient();
  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(avatarPath, webpBytes, {
      contentType: 'image/webp',
      upsert: true,
    });

  if (uploadError) {
    console.error('[nexus:avatar] storage upload failed', {
      name: uploadError.name,
      message: uploadError.message,
    });
    fail('upload_failed');
  }

  const { data: updatedProfile, error: profileError } = await supabase
    .from('profiles')
    .update({
      avatar_path: avatarPath,
      updated_at: campusNowIso(),
    })
    .eq('id', user.id)
    .select('id')
    .maybeSingle();

  if (profileError || !updatedProfile) {
    console.error('[nexus:avatar] profiles update failed', {
      code: profileError?.code ?? 'NO_ROW_UPDATED',
      message: profileError?.message ?? 'No profile row was updated.',
      details: profileError?.details ?? null,
      hint: profileError?.hint ?? null,
    });
    fail('profile_update_failed');
  }

  revalidatePath('/profile');
  redirect('/profile?avatar=updated');
}
