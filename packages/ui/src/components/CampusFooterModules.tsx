import { CampusModuleIcon } from './CampusModuleIcon';
import type { CampusModuleLink } from '../lib/campus-nav';

interface CampusFooterModulesProps {
  modules: CampusModuleLink[];
  hrefFor: (path: string) => string;
}

export const CampusFooterModules = ({ modules, hrefFor }: CampusFooterModulesProps) => {
  if (modules.length === 0) return null;

  return (
    <nav className="mt-7" aria-label="Campus modules">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">Campus services</p>
      <ul className="grid gap-2 @min-[36rem]:grid-cols-2 @min-[52rem]:grid-cols-3">
        {modules.map((module) => (
          <li key={module.path}>
            <a
              href={hrefFor(module.path)}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-white transition hover:border-primary/45 hover:bg-white/10"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/8 text-base"
                aria-hidden="true"
              >
                <CampusModuleIcon name={module.id} className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{module.name}</span>
                <span className="block truncate text-xs text-white/50">{module.description}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
