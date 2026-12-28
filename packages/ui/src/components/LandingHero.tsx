import type { ReactNode } from 'react';
import { Badge } from './Badge';
import { CampusModuleIcon, type CampusModuleIconName, type CampusModuleId } from './CampusModuleIcon';

export interface LandingHeroProps {
  kicker: string;
  title: string;
  description: string;
  module: CampusModuleId;
  color: string;
  icon?: CampusModuleIconName;
  tone?: 'ink' | 'color';
  aside?: ReactNode;
}

export const LandingHero = ({
  kicker,
  title,
  description,
  module,
  color,
  icon,
  tone = 'color',
  aside,
}: LandingHeroProps) => (
  <section
    className={`relative mb-5 overflow-hidden rounded-[24px] px-5 py-5 text-white md:px-6 ${tone === 'ink' ? 'bg-ink' : ''}`}
    style={
      tone === 'color'
        ? {
            background: `linear-gradient(135deg, #0f172a 0%, color-mix(in srgb, ${color} 58%, #0f172a) 42%, ${color} 100%)`,
          }
        : undefined
    }
  >
    <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} aria-hidden="true" />
    <div
      className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full blur-3xl"
      style={{ background: tone === 'color' ? '#33c2f1' : color, opacity: tone === 'color' ? 0.42 : 0.28 }}
      aria-hidden="true"
    />
    {tone === 'color' ? (
      <div
        className="pointer-events-none absolute -bottom-16 left-8 h-36 w-36 rounded-full blur-3xl"
        style={{ background: color, opacity: 0.38 }}
        aria-hidden="true"
      />
    ) : null}
    <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(13rem,0.75fr)] lg:items-end">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white">
            <CampusModuleIcon name={icon ?? module} className="h-5 w-5" />
          </span>
          <Badge className="bg-white/12 text-white">{kicker}</Badge>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
        <p className="mt-2 max-w-xl text-sm text-white/70">{description}</p>
      </div>
      {aside ? (
        <aside className="rounded-2xl border border-white/15 bg-ink/35 p-4 backdrop-blur-sm">{aside}</aside>
      ) : null}
    </div>
  </section>
);
