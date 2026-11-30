import { describe, expect, it } from 'vitest';
import { rendererModeFromSearch } from './rendererMode';

describe('rendererModeFromSearch', () => {
  it('keeps Canvas as the default until the Three.js path is explicitly selected', () => {
    expect(rendererModeFromSearch('')).toBe('canvas');
    expect(rendererModeFromSearch('?renderer=canvas')).toBe('canvas');
    expect(rendererModeFromSearch('?renderer=three')).toBe('three');
  });
});
