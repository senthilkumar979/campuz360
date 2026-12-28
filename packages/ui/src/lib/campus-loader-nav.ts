export interface CampusLoaderClickLike {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface CampusLoaderAnchorLike {
  href: string;
  target: string;
  hasAttribute(name: string): boolean;
  getAttribute(name: string): string | null;
}

export interface CampusLoaderLocationLike {
  href: string;
  origin: string;
}

export type CampusLoaderKind = 'route' | 'page';

export function campusLoaderKindForHref(
  location: CampusLoaderLocationLike,
  nextHref: string,
): CampusLoaderKind | null {
  let next: URL;
  try {
    next = new URL(nextHref, location.href);
  } catch {
    return null;
  }

  if (next.origin !== location.origin) return null;

  const current = new URL(location.href);
  if (next.pathname === current.pathname && next.search === current.search) return null;
  return next.pathname === current.pathname ? 'page' : 'route';
}

export function shouldShowCampusLoaderForClick(
  event: CampusLoaderClickLike,
  anchor: CampusLoaderAnchorLike,
  location: CampusLoaderLocationLike,
): boolean {
  return campusLoaderKindForClick(event, anchor, location) !== null;
}

export function campusLoaderKindForClick(
  event: CampusLoaderClickLike,
  anchor: CampusLoaderAnchorLike,
  location: CampusLoaderLocationLike,
): CampusLoaderKind | null {
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  if (anchor.target && anchor.target !== '_self') return null;
  if (anchor.hasAttribute('download')) return null;

  const hrefAttr = anchor.getAttribute('href');
  if (!hrefAttr || hrefAttr.startsWith('#')) return null;
  if (/^(mailto:|tel:|javascript:)/i.test(hrefAttr)) return null;

  return campusLoaderKindForHref(location, anchor.href);
}

export function hrefFromGetForm(form: HTMLFormElement, locationHref: string): string {
  const action = form.getAttribute('action');
  const url = new URL(action && action.length > 0 ? action : locationHref, locationHref);
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form).entries()) {
    if (typeof value === 'string') params.append(key, value);
  }
  url.search = params.toString();
  url.hash = '';
  return url.href;
}

export function sameCampusUrl(left: string, right: string): boolean {
  try {
    const a = new URL(left);
    const b = new URL(right, left);
    return a.origin === b.origin && a.pathname === b.pathname && a.search === b.search;
  } catch {
    return false;
  }
}

export function campusBasePath(publicPathname: string, nextPathname: string): string {
  if (!nextPathname || nextPathname === '/') {
    return publicPathname === '/' ? '' : publicPathname.replace(/\/$/, '');
  }
  if (publicPathname === nextPathname) return '';
  if (publicPathname.endsWith(nextPathname)) {
    return publicPathname.slice(0, publicPathname.length - nextPathname.length).replace(/\/$/, '');
  }
  return '';
}

export function toNextAppHref(targetHref: string, publicPathname: string, nextPathname: string): string {
  const target = new URL(targetHref, `http://campuz.local${publicPathname}`);
  const basePath = campusBasePath(publicPathname, nextPathname);
  let pathname = target.pathname;
  if (basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))) {
    pathname = pathname.slice(basePath.length) || '/';
  }
  return `${pathname}${target.search}`;
}
