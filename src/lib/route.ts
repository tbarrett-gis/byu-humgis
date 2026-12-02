/* The two pages: the welcome page at the site's root, and the map in
   health-atlas/. Each is a real folder with its own index.html, so they work on
   any server, in any folder (such as /humgis/), with no server setup. */

type Page = 'home' | 'atlas';

const ATLAS = /health-atlas\/?(index\.html)?$/;

/** The site's root folder, such as /humgis/, worked out from the address. */
const ROOT = window.location.pathname.replace(ATLAS, '').replace(/[^/]*$/, '');

export function currentPage(): Page {
  return ATLAS.test(window.location.pathname) ? 'atlas' : 'home';
}

/** A page's address. Keeps settings such as ?flags=off from page to page. */
export function urlOf(page: Page): string {
  return (page === 'atlas' ? `${ROOT}health-atlas/` : ROOT) + window.location.search;
}

/** Change the address without reloading. App.tsx listens for the back button. */
export function navigate(page: Page) {
  if (currentPage() !== page) window.history.pushState(null, '', urlOf(page));
}

/** A file in public/, such as the logos. */
export function asset(path: string): string {
  return ROOT + path;
}

/** True when someone has asked their device for less motion. */
export const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
