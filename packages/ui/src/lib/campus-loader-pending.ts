export const CAMPUS_PAGE_LOADER_EVENT = 'campus-page-loader';

export interface CampusPageLoaderDetail {
  pending: boolean;
}

export function showCampusPageLoader() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<CampusPageLoaderDetail>(CAMPUS_PAGE_LOADER_EVENT, { detail: { pending: true } }),
  );
}

export function hideCampusPageLoader() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<CampusPageLoaderDetail>(CAMPUS_PAGE_LOADER_EVENT, { detail: { pending: false } }),
  );
}

export async function withCampusPageLoader<T>(work: () => Promise<T>): Promise<T> {
  showCampusPageLoader();
  try {
    return await work();
  } finally {
    hideCampusPageLoader();
  }
}
