export const personalPages = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'about', path: '/about', label: 'About Me' },
  { id: 'projects', path: '/projects', label: 'Projects' },
  { id: 'blog', path: '/blog', label: 'Blog' },
  { id: 'resume', path: '/resume', label: 'Resume' },
  { id: 'contact', path: '/contact', label: 'Contact' },
] as const;

export type PersonalPageId = (typeof personalPages)[number]['id'];

export function isWorldRoute(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/world';
}

export function personalPageFromPath(pathname: string): PersonalPageId | null {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  return personalPages.find((page) => page.path === normalizedPath)?.id ?? null;
}
