import Link from 'next/link';
import { accountInitials } from '../lib/shell-nav';
import { shellSignOut } from '../app/actions';

interface ShellSessionActionsProps {
  email?: string | null;
  compact?: boolean;
}

export const ShellSessionActions = ({ email, compact = false }: ShellSessionActionsProps) => {
  if (!email) {
    return (
      <Link
        href="/nexus/login"
        className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
      >
        Sign in
      </Link>
    );
  }

  const initials = accountInitials(email);

  if (compact) {
    return (
      <div className="flex flex-col gap-3">
        <a href="/nexus/profile" title={email} className="flex items-center gap-2 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
            {initials}
          </span>
          <span className="truncate text-sm font-semibold">{email}</span>
        </a>
        <form action={shellSignOut}>
          <button
            type="submit"
            className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-white hover:bg-white/10"
          >
            Sign out
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <a
        href="/nexus/profile"
        title={email}
        className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-bg py-1 pl-1 pr-3 text-ink hover:border-primary"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
          {initials}
        </span>
        <span className="hidden max-w-[8rem] truncate text-sm text-mut sm:inline md:max-w-[11rem]">
          {email}
        </span>
      </a>
      <form action={shellSignOut}>
        <button
          type="submit"
          className="h-10 rounded-full border border-line px-3 text-sm font-semibold hover:border-primary"
        >
          Sign out
        </button>
      </form>
    </div>
  );
};
