import { describe, expect, it } from 'vitest';
import { isWorldRoute } from './route';

describe('isWorldRoute', () => {
  it('matches the town route with or without a trailing slash', () => {
    expect(isWorldRoute('/world')).toBe(true);
    expect(isWorldRoute('/world/')).toBe(true);
  });

  it('keeps the personal site at the root and other paths', () => {
    expect(isWorldRoute('/')).toBe(false);
    expect(isWorldRoute('/about')).toBe(false);
  });
});
