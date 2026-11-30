import { describe, expect, it } from 'vitest';
import { isWorldRoute, personalPageFromPath } from './route';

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

describe('personalPageFromPath', () => {
  it('resolves every navigation destination and trailing slashes', () => {
    expect(personalPageFromPath('/')).toBe('home');
    expect(personalPageFromPath('/about/')).toBe('about');
    expect(personalPageFromPath('/projects')).toBe('projects');
    expect(personalPageFromPath('/blog')).toBe('blog');
    expect(personalPageFromPath('/resume')).toBe('resume');
    expect(personalPageFromPath('/contact')).toBe('contact');
  });

  it('returns null for paths that are not personal pages', () => {
    expect(personalPageFromPath('/missing')).toBeNull();
  });
});
