import { describe, expect, it, vi } from 'vitest';
import {
  loadSiteColorMode,
  saveSiteColorMode,
  SITE_COLOR_MODE_STORAGE_KEY,
} from './siteColorMode';

describe('site color mode', () => {
  it('uses a saved preference before the system preference', () => {
    const storage = { getItem: vi.fn(() => 'light'), setItem: vi.fn() };
    expect(loadSiteColorMode(storage, true)).toBe('light');
  });

  it('uses the system preference when no saved preference exists', () => {
    const storage = { getItem: vi.fn(() => null), setItem: vi.fn() };
    expect(loadSiteColorMode(storage, true)).toBe('dark');
  });

  it('persists the selected preference', () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn() };
    saveSiteColorMode('dark', storage);
    expect(storage.setItem).toHaveBeenCalledWith(SITE_COLOR_MODE_STORAGE_KEY, 'dark');
  });
});
