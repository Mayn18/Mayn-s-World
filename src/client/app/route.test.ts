import { describe, expect, it } from 'vitest';
import { folioOf, isWorldRoute, personalPageFromPath, trailAround, trailPages } from './route';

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
    expect(personalPageFromPath('/colophon')).toBe('colophon');
  });

  it('returns null for paths that are not personal pages', () => {
    expect(personalPageFromPath('/missing')).toBeNull();
  });
});

describe('the notebook trail', () => {
  it('keeps the colophon out of the main trail', () => {
    expect(trailPages.map((page) => page.id)).toEqual([
      'home', 'about', 'projects', 'blog', 'resume', 'contact',
    ]);
    expect(folioOf('colophon')).toBeNull();
    expect(trailAround('colophon')).toBeNull();
  });

  it('numbers pages from one', () => {
    expect(folioOf('home')).toBe(1);
    expect(folioOf('contact')).toBe(6);
  });

  it('wraps around at both ends', () => {
    expect(trailAround('home')?.previous.id).toBe('contact');
    expect(trailAround('contact')?.next.id).toBe('home');
    expect(trailAround('projects')).toMatchObject({
      previous: { id: 'about' },
      next: { id: 'blog' },
    });
  });
});
