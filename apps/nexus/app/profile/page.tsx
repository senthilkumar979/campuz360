import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { Button, CampusCopyButton, CampusFlashToasts, CampusToastForm, DialogFormFooter, FormModal, Input, Label, ModuleChrome, PageIntro } from '@campuz360/ui';
import {
  AVATAR_BUCKET,
  AVATAR_SIGNED_URL_TTL_SECONDS,
  getAvatarErrorMessage,
  getInitials,
} from '@/lib/avatar';
import { updateProfileAction } from '../actions';
import { AvatarUploadForm } from './AvatarUploadForm';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { nexusNav } from '@/lib/nav';
import { loadOwnStudentPlacement } from '@/lib/student-memberships-queries';

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ avatar?: string; avatarError?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect('/login');

  const permissions = await getUserPermissions(user.id);
  const { avatar, avatarError } = await searchParams;
  const supabase = await createClient();
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();

  let signedAvatarUrl: string | null = null;
  if (profile?.avatar_path && profile.avatar_path.startsWith(`${user.id}/`)) {
    const { data: signed, error: signError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(profile.avatar_path, AVATAR_SIGNED_URL_TTL_SECONDS);
    if (signError) {
      console.error('[nexus:avatar] signed URL failed', {
        name: signError.name,
        message: signError.message,
      });
    }
    signedAvatarUrl = signed?.signedUrl ?? null;
  }

  const avatarErrorMessage = getAvatarErrorMessage(avatarError);
  const avatarUpdated = avatar === 'updated';
  const initials = getInitials(profile?.display_name, profile?.email ?? user.email);
  const [inbox, placement] = await Promise.all([
    loadCampusInboxPreview(user.id),
    loadOwnStudentPlacement(user.id),
  ]);

  return (
    <ModuleChrome title="Nexus" moduleId="nexus" color="#00b3ee" homeHref="/nexus" currentPath="/nexus/profile" nav={nexusNav(permissions)} permissions={permissions} {...inbox}>
      <CampusFlashToasts
        message={avatarUpdated ? 'Avatar updated.' : avatarErrorMessage}
        tone={avatarErrorMessage ? 'error' : 'success'}
        clearHref="/nexus/profile"
      />
      <PageIntro kicker="Nexus" title="My profile" description="Keep your campus identity, photo, and contact details current." />
      <section className="overflow-hidden rounded-[32px] border border-line bg-white shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
        <div className="bg-ink px-6 py-8 text-white">
          <div className="flex flex-wrap items-center gap-5">
            {signedAvatarUrl ? (
              <img
                src={signedAvatarUrl}
                alt={profile?.display_name ? `${profile.display_name} avatar` : 'Profile avatar'}
                width={88}
                height={88}
                className="h-[88px] w-[88px] rounded-full border border-white/20 object-cover"
              />
            ) : (
              <div
                aria-label="Avatar initials placeholder"
                className="flex h-[88px] w-[88px] items-center justify-center rounded-full border border-white/20 bg-white/10 text-2xl font-bold"
              >
                {initials}
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Campus profile</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight">{profile?.display_name || 'No display name'}</h2>
              <p className="mt-1 text-sm text-white/70">{profile?.email ?? user.email}</p>
            </div>
          </div>
        </div>
        <div className="grid gap-4 p-6 md:grid-cols-3">
          <div className="rounded-2xl bg-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mut">Display name</p>
            <p className="mt-2 font-bold">{profile?.display_name || 'Not set'}</p>
          </div>
          <div className="rounded-2xl bg-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mut">Phone</p>
            <p className="mt-2 font-bold">{profile?.phone || 'Not set'}</p>
          </div>
          <div className="rounded-2xl bg-bg p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mut">Email</p>
            <p className="mt-2 font-bold">{profile?.email ?? user.email}</p>
            <div className="mt-2">
              <CampusCopyButton
                value={profile?.email ?? user.email ?? ''}
                label="Copy email"
                title="Email ready"
                description="Copy this campus email to the clipboard."
              />
            </div>
          </div>
          {placement ? (
            <div className="rounded-2xl bg-bg p-4 md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mut">Academic placement (read-only)</p>
              <p className="mt-2 font-bold text-ink">
                {placement.departmentName} ({placement.departmentCode}) · {placement.className} ({placement.classCode})
              </p>
              <p className="mt-1 text-xs text-mut">Academic year {placement.academicYear}</p>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line px-6 py-4">
          <FormModal label="Change photo" className="group">
            <AvatarUploadForm />
          </FormModal>
          <FormModal label="Edit profile" className="group">
            <CampusToastForm
              action={updateProfileAction}
              className="space-y-4"
              loading="Saving profile..."
              success={{ title: 'Profile saved', description: 'Your campus identity details are updated.' }}
              error={{ title: 'Could not save profile', description: 'Please try again in a moment.' }}
            >
              <div className="space-y-2">
                <Label htmlFor="displayName">Display name</Label>
                <Input id="displayName" name="displayName" defaultValue={profile?.display_name ?? ''} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" defaultValue={profile?.phone ?? ''} />
              </div>
              <DialogFormFooter primary={<Button type="submit">Save profile</Button>} />
            </CampusToastForm>
          </FormModal>
        </div>
      </section>
    </ModuleChrome>
  );
}
