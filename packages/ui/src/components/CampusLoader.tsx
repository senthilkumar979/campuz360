import { CampusLoaderMark } from './CampusLoaderMark';
import { cn } from '../lib/cn';

export interface CampusLoaderProps {
  overlay?: boolean;
  dim?: boolean;
}

export const CampusLoader = ({ overlay = false, dim = false }: CampusLoaderProps) => (
  <div
    className={cn(
      'campus-loader flex flex-col items-center justify-center px-4',
      overlay ? 'fixed inset-0 z-[80]' : 'min-h-screen',
      dim ? 'bg-bg/70' : 'bg-bg',
    )}
    role="status"
    aria-live="polite"
    aria-busy="true"
    aria-label="Loading Campuz360"
    data-campus-loader=""
    data-campus-loader-dim={dim ? '' : undefined}
  >
    <CampusLoaderMark />
    <p className="campus-loader-copy mt-5 text-center">
      <span className="campus-loader-copy-motion block text-lg font-extrabold tracking-tight text-ink">
        Campuz360
      </span>
      <span className="campus-loader-copy-motion mt-1 block text-mut">Connecting campus</span>
      <span className="campus-loader-copy-static hidden text-lg font-extrabold tracking-tight text-ink">
        Loading Campuz360
      </span>
    </p>
  </div>
);
