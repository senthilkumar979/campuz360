import { buildQueryHref, type ListView } from '../lib/list-query';

interface ViewToggleProps {
  pathname: string;
  view: ListView;
  params?: Record<string, string | number | undefined>;
  label?: string;
}

export const ViewToggle = ({ pathname, view, params = {}, label = 'List view' }: ViewToggleProps) => {
  const hrefFor = (next: ListView) => buildQueryHref(pathname, { ...params, view: next, page: 1 });

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-2xl border border-line bg-white p-1 shadow-sm"
    >
      {(
        [
          ['table', 'Table view'],
          ['cards', 'Cards view'],
        ] as const
      ).map(([value, text]) => {
        const isActive = view === value;
        return (
          <a
            key={value}
            href={hrefFor(value)}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${
              isActive ? 'bg-ink text-white' : 'text-ink hover:bg-bg'
            }`}
          >
            {value === 'table' ? <TableGlyph /> : <CardsGlyph />}
            {text}
          </a>
        );
      })}
    </div>
  );
};

const TableGlyph = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="3" y="4" width="14" height="12" rx="2" />
    <path d="M3 8h14M8 8v8" />
  </svg>
);

const CardsGlyph = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="3" y="3.5" width="6" height="6" rx="1.4" />
    <rect x="11" y="3.5" width="6" height="6" rx="1.4" />
    <rect x="3" y="11.5" width="6" height="6" rx="1.4" />
    <rect x="11" y="11.5" width="6" height="6" rx="1.4" />
  </svg>
);
