import { redirect } from 'next/navigation';
import { getUser } from '@campuz360/auth/server';
import { Badge, Button, Card, Logo } from '@campuz360/ui';
import { isUserActive } from '../../lib/access';
import { signOutAction } from '../actions';

export default async function SuspendedPage() {
  const user = await getUser();
  if (!user) redirect('/login');

  const isActive = await isUserActive(user.id);
  if (isActive) redirect('/');

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-12">
      <div className="flex items-center gap-3">
        <Logo />
        <div>
          <Badge tone="warn">Suspended</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight">Account suspended</h1>
        </div>
      </div>
      <Card>
        <p className="text-sm text-ink">
          Your Campuz360 account is currently suspended, so access to Nexus and campus tools is
          paused.
        </p>
        <p className="mt-3 text-sm text-mut">
          Signed in as <strong className="text-ink">{user.email}</strong>. Contact your campus or
          platform administrator to review your account or request reactivation.
        </p>
        <form action={signOutAction} className="mt-6">
          <Button type="submit" variant="outline" className="w-full">
            Sign out
          </Button>
        </form>
      </Card>
    </main>
  );
}
