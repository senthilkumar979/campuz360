import Link from 'next/link';
import { Badge, Button } from '@campuz360/ui';
import { shellSignOut } from '../app/actions';

interface HomeHeroProps {
  email?: string | null;
  displayName?: string | null;
}

const SHELL_HERO_COLOR = '#00b3ee';

export const HomeHero = ({ email, displayName }: HomeHeroProps) => {
  const greeting = displayName?.trim() || email;
  return (
    <section
      className="relative mb-8 overflow-hidden rounded-[32px] px-6 py-10 text-white md:px-10 md:py-12"
      style={{
        background: `linear-gradient(135deg, #0f172a 0%, color-mix(in srgb, ${SHELL_HERO_COLOR} 58%, #0f172a) 42%, ${SHELL_HERO_COLOR} 100%)`,
      }}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: SHELL_HERO_COLOR }} aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary-light blur-3xl"
        style={{ opacity: 0.42 }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full blur-3xl"
        style={{ background: SHELL_HERO_COLOR, opacity: 0.38 }}
        aria-hidden="true"
      />
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)] lg:items-end">
        <div>
          <Badge className="bg-white/12 text-white">{email ? 'Campus desk' : 'A MentorBridge initiative'}</Badge>
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">
            {greeting ? (
              <>
                Welcome back, <span className="text-white">{greeting}</span>
              </>
            ) : (
              <>
                One platform.{' '}
                <span className="text-white">Connected campus experiences.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-sm text-white/80">
            {email
              ? 'Your leave, inbox, events, housing, and communities in one place.'
              : 'Seven independently deployable microfrontends for identity, workflows, communication, community, housing and events.'}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {email ? (
              <Button asChild>
                <a href="#attention">See what needs attention</a>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/nexus/login">Sign in with Nexus</Link>
              </Button>
            )}
            <Button asChild variant="ghost" className="border-white/25 text-white hover:bg-white/10">
              <Link href="/handbook">Open handbook</Link>
            </Button>
          </div>
        </div>
        <aside className="rounded-3xl border border-white/15 bg-ink/35 p-5 backdrop-blur-sm">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">{email ? 'Signed in' : 'Campus desk'}</p>
          <p className="mt-2 text-lg font-bold text-white">{greeting ?? 'Welcome to Campuz360'}</p>
          <p className="mt-2 text-sm text-white/85">
            {email
              ? 'Open your profile, or jump into a campus service from the sidebar.'
              : 'Sign in to search communities and events, and to open the modules assigned to your role.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {email ? (
              <>
                <a href="/nexus/profile" className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-ink hover:bg-primary-light">
                  View profile
                </a>
                <form action={shellSignOut}>
                  <button type="submit" className="rounded-full border border-white/20 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <Link href="/nexus/login" className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-ink hover:bg-primary-light">
                Continue with Nexus
              </Link>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
