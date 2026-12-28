'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HANDBOOK_DOCS } from '../lib/handbook-docs';

const hrefFor = (slug: string) => (slug === 'index' ? '/handbook' : `/handbook/${slug}`);

const HandbookNavList = ({ pathname }: { pathname: string }) => (
  <ul className="space-y-1 text-sm font-semibold">
    {HANDBOOK_DOCS.map((doc) => {
      const href = hrefFor(doc.slug);
      const active = pathname === href;
      return (
        <li key={doc.slug}>
          <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className={
              active
                ? 'block rounded-lg bg-[#e6f7fd] px-2 py-1.5 text-blue'
                : 'block rounded-lg px-2 py-1.5 text-ink hover:bg-[#e6f7fd] hover:text-blue'
            }
          >
            {doc.title}
          </Link>
        </li>
      );
    })}
  </ul>
);

export const HandbookNav = () => {
  const pathname = usePathname();

  return (
    <>
      <details className="h-fit rounded-2xl border border-line bg-card p-4 lg:hidden">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-mut">
          Contents
        </summary>
        <nav className="mt-3" aria-label="Handbook contents">
          <HandbookNavList pathname={pathname} />
        </nav>
      </details>
      <nav
        className="hidden h-fit rounded-2xl border border-line bg-card p-4 lg:sticky lg:top-4 lg:block"
        aria-label="Handbook contents"
      >
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-mut">Contents</p>
        <HandbookNavList pathname={pathname} />
      </nav>
    </>
  );
};
