// `inNav` pages are the ones in the header and in the "turn the page" trail, in
// reading order. Other pages are reached from the footer.
export const personalPages = [
  { id: 'home', path: '/', label: 'Home', inNav: true },
  { id: 'about', path: '/about', label: 'About Me', inNav: true },
  { id: 'projects', path: '/projects', label: 'Projects', inNav: true },
  { id: 'blog', path: '/blog', label: 'Notebook', inNav: true },
  { id: 'resume', path: '/resume', label: 'Resume', inNav: true },
  { id: 'contact', path: '/contact', label: 'Contact', inNav: true },
  { id: 'colophon', path: '/colophon', label: 'Colophon', inNav: false },
] as const;

export type PersonalPageId = (typeof personalPages)[number]['id'];

export const trailPages = personalPages.filter((page) => page.inNav);

export function isWorldRoute(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/world';
}

export function personalPageFromPath(pathname: string): PersonalPageId | null {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  return personalPages.find((page) => page.path === normalizedPath)?.id ?? null;
}

// Position in the notebook, from 1, or null for pages outside the trail.
export function folioOf(id: PersonalPageId | null): number | null {
  const index = trailPages.findIndex((page) => page.id === id);
  return index === -1 ? null : index + 1;
}

// The pages either side of this one. The trail wraps, so the last page leads
// back to the first.
export function trailAround(id: PersonalPageId | null) {
  const index = trailPages.findIndex((page) => page.id === id);
  if (index === -1) return null;
  return {
    previous: trailPages[(index - 1 + trailPages.length) % trailPages.length],
    next: trailPages[(index + 1) % trailPages.length],
  };
}
