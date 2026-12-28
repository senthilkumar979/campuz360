import Link from 'next/link';
import { MODULES } from '@campuz360/contracts';
import { getUser, getUserPermissions, hasSupabaseEnv } from '@campuz360/auth/server';
import { Logo } from '@campuz360/ui';
import { HandbookNav } from '../../components/HandbookNav';
import { ShellFooter } from '../../components/ShellFooter';
import './handbook.css';

export default async function HandbookLayout({ children }: { children: React.ReactNode }) {
  const configured = hasSupabaseEnv();
  const user = configured ? await getUser() : null;
  const permissions = user
    ? await getUserPermissions(user.id)
    : MODULES.map((module) => module.permission);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-extrabold">
            <Logo size={28} />
            Campuz360
          </Link>
          <span className="text-mut">/</span>
          <Link href="/handbook" className="font-semibold text-blue">
            Handbook
          </Link>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-8 lg:grid-cols-[240px_1fr]">
        <div className="order-2 lg:order-1">
          <HandbookNav />
        </div>
        <div className="order-1 lg:order-2">{children}</div>
      </div>
      <ShellFooter email={user?.email} permissions={permissions} />
    </div>
  );
}
