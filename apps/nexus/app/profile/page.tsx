import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import { Button, Card, Input, Label, ModuleChrome } from '@campuz360/ui';
import {
  AVATAR_BUCKET,
  AVATAR_SIGNED_URL_TTL_SECONDS,
  getAvatarErrorMessage,
  getInitials,
} from '../../lib/avatar';
import { updateProfileAction } from '../actions';
import { AvatarUploadForm } from './AvatarUploadForm';

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ avatar?: string; avatarError?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect('/login');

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

  return (
    <ModuleChrome title="Nexus" emoji="🔐" color="#00b3ee" homeHref="/nexus" nav={[{ href: '/nexus', label: 'Dashboard' }]}>
      <h1 className="mb-4 text-3xl font-extrabold">My profile</h1>
      <div className="grid max-w-2xl gap-6">
        <Card accent="#00b3ee">
          <div className="flex flex-wrap items-center gap-5">
            {signedAvatarUrl ? (
              <img
                src={signedAvatarUrl}
                alt={profile?.display_name ? `${profile.display_name} avatar` : 'Profile avatar'}
                width={80}
                height={80}
                className="h-20 w-20 rounded-full border border-line object-cover"
              />
            ) : (
              <div
                aria-label="Avatar initials placeholder"
                className="flex h-20 w-20 items-center justify-center rounded-full border border-line bg-bg text-xl font-bold text-primary-dark"
              >
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-3">
              {avatarUpdated ? (
                <p role="status" className="rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-success">
                  Avatar updated.
                </p>
              ) : null}
              {avatarErrorMessage ? (
                <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-danger">
                  {avatarErrorMessage}
                </p>
              ) : null}
              <AvatarUploadForm />
            </div>
          </div>
        </Card>
        <Card>
          <form action={updateProfileAction} className="max-w-md space-y-4">
            <div className="space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input id="displayName" name="displayName" defaultValue={profile?.display_name ?? ''} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" name="phone" defaultValue={profile?.phone ?? ''} />
            </div>
            <p className="text-sm text-mut">Email: {profile?.email ?? user.email}</p>
            <Button type="submit">Save profile</Button>
          </form>
        </Card>
      </div>
    </ModuleChrome>
  );
}
