import { CAMPUS_MODULES, campusHref } from '../lib/campus-nav';
import { CampusFooterModules } from './CampusFooterModules';
import { Logo } from './Logo';

interface CampusFooterProps {
  platformHref?: string;
  permissions?: string[];
  email?: string | null;
  signedIn?: boolean;
}

const pillPrimary =
  'inline-flex h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-ink transition hover:bg-primary-light';
const pillGhost =
  'inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:bg-white/10';
const textLink = 'text-sm text-white/65 transition hover:text-white';

export const CampusFooter = ({
  platformHref = '/',
  permissions = [],
  email = null,
  signedIn,
}: CampusFooterProps) => {
  const modules = CAMPUS_MODULES.filter((module) => permissions.includes(module.permission));
  const href = (path: string) => campusHref(platformHref, path);
  const isSignedIn = signedIn ?? Boolean(email);
  const year = new Date().getFullYear();

  return (
    <footer className="@container relative mt-auto overflow-hidden bg-ink text-white">
      <div className="h-0.5 bg-gradient-to-r from-primary-dark via-primary to-primary-light" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-20 -top-16 h-64 w-64 rounded-full bg-primary/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-8 h-56 w-56 rounded-full bg-primary-dark/25 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <a href={href('/')} className="inline-flex items-center gap-3 text-white">
              <Logo size={32} />
              <span>
                <span className="block text-base font-extrabold tracking-tight">Campuz360</span>
                <span className="block text-[11px] font-medium tracking-wide text-white/55">Campus platform</span>
              </span>
            </a>
            <p className="mt-4 text-sm leading-relaxed text-white/65">
              One platform for identity, workflows, communication, community, housing, and events.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isSignedIn ? (
              <>
                <a href={href('/nexus/profile')} className={pillPrimary}>
                  Profile
                </a>
                <a href={href('/connect/notifications')} className={pillGhost}>
                  Notifications
                </a>
              </>
            ) : (
              <a href={href('/nexus/login')} className={pillPrimary}>
                Sign in
              </a>
            )}
            <a href={href('/handbook')} className={pillGhost}>
              Handbook
            </a>
          </div>
        </div>
        <CampusFooterModules modules={modules} hrefFor={href} />
        <div className="mt-7 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-white/45">© {year} Campuz360 · A MentorBridge initiative</p>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Footer">
            <a href={href('/')} className={textLink}>
              Dashboard
            </a>
            {isSignedIn ? (
              <a href={href('/search')} className={textLink}>
                Search
              </a>
            ) : null}
          </nav>
        </div>
      </div>
    </footer>
  );
};
