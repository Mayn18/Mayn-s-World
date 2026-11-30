export const SITE_COLOR_MODE_STORAGE_KEY = 'mayns-world:site-color-mode';

export type SiteColorMode = 'light' | 'dark';

type SiteModeStorage = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): SiteModeStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
}

export function loadSiteColorMode(
  storage: SiteModeStorage | null = browserStorage(),
  prefersDark = systemPrefersDark(),
): SiteColorMode {
  try {
    const saved = storage?.getItem(SITE_COLOR_MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Use the system preference when saved settings cannot be read.
  }
  return prefersDark ? 'dark' : 'light';
}

export function saveSiteColorMode(
  mode: SiteColorMode,
  storage: SiteModeStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(SITE_COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    // The selected mode still applies for this visit.
  }
}
