import type { ReactNode } from 'react';
import { CampusModuleIcon, Logo } from '@campuz360/ui';

interface AuthShellProps {
  kicker: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

const AUTH_PANEL_GRADIENT =
  'linear-gradient(135deg, var(--color-ink) 0%, color-mix(in srgb, var(--color-primary) 58%, var(--color-ink)) 42%, var(--color-primary) 100%)';

export function AuthShell({ kicker, title, description, children, footer }: AuthShellProps) {
  return (
    <main className="min-h-screen bg-bg lg:grid lg:grid-cols-[minmax(20rem,0.92fr)_minmax(0,1.08fr)]">
      <aside
        className="relative overflow-hidden px-6 py-8 text-white lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-10 lg:py-12"
        style={{ background: AUTH_PANEL_GRADIENT }}
      >
        <span className="absolute inset-y-0 left-0 w-1 bg-primary-light" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary-light blur-3xl"
          style={{ opacity: 0.42 }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-8 h-48 w-48 rounded-full bg-primary blur-3xl"
          style={{ opacity: 0.38 }}
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
            <Logo size={28} />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">Campuz360</p>
            <p className="text-lg font-extrabold tracking-tight text-white">Nexus identity</p>
          </div>
        </div>
        <div className="relative mt-8 hidden max-w-md lg:block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">One campus account</p>
          <h2 className="mt-3 text-4xl font-extrabold tracking-tight">Sign in once. Reach every service your role allows.</h2>
          <p className="mt-4 text-sm text-white/80">
            Nexus holds campus identity so Flow, Connect, Sphere, Residence, and Pulse can trust the same session.
          </p>
        </div>
        <div className="relative mt-8 hidden items-center gap-3 text-sm text-white/80 lg:flex">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
            <CampusModuleIcon name="nexus" className="h-5 w-5" />
          </span>
          <p className="text-sm text-white/80">Profiles, roles, and access stay in Nexus.</p>
        </div>
      </aside>
      <section className="flex flex-col justify-center px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto w-full max-w-md">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-dark">{kicker}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm text-mut">{description}</p>
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}
