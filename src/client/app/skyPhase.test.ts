import { describe, expect, it } from 'vitest';
import { themes } from '../world/themes';
import {
  SKY_CAPTION,
  nextSkyPhase,
  SKY_PEEK_CAPTION,
  SKY_PHASES,
  SKY_THEME,
  skyPhaseForHour,
  skyPhaseFromSearch,
} from './skyPhase';

describe('skyPhaseForHour', () => {
  it('covers all 24 hours with the four phases', () => {
    const seen = new Set<string>();
    for (let hour = 0; hour < 24; hour += 1) seen.add(skyPhaseForHour(hour));
    expect([...seen].sort()).toEqual([...SKY_PHASES].sort());
  });

  it('places the boundaries where the picture changes', () => {
    expect(skyPhaseForHour(4)).toBe('night');
    expect(skyPhaseForHour(5)).toBe('dawn');
    expect(skyPhaseForHour(8)).toBe('day');
    expect(skyPhaseForHour(16)).toBe('day');
    expect(skyPhaseForHour(17)).toBe('dusk');
    expect(skyPhaseForHour(20)).toBe('night');
    expect(skyPhaseForHour(0)).toBe('night');
  });
});

describe('sky phase tables', () => {
  it('maps every phase to a registered theme and a caption', () => {
    for (const phase of SKY_PHASES) {
      expect(themes[SKY_THEME[phase]]).toBeDefined();
      expect(SKY_CAPTION[phase].length).toBeGreaterThan(0);
    }
  });
});

describe('skyPhaseFromSearch', () => {
  it('accepts only the four known phases', () => {
    expect(skyPhaseFromSearch('?sky=night')).toBe('night');
    expect(skyPhaseFromSearch('?renderer=three&sky=dawn')).toBe('dawn');
    expect(skyPhaseFromSearch('?sky=midnight')).toBeNull();
    expect(skyPhaseFromSearch('')).toBeNull();
  });
});

describe('peeking at another hour', () => {
  it('cycles through every phase and back', () => {
    let phase = SKY_PHASES[0];
    const visited = [phase];
    for (let i = 0; i < SKY_PHASES.length; i += 1) {
      phase = nextSkyPhase(phase);
      visited.push(phase);
    }
    expect(visited.slice(0, 4)).toEqual([...SKY_PHASES]);
    expect(visited[4]).toBe(SKY_PHASES[0]);
  });

  it('has a caption for every phase', () => {
    for (const phase of SKY_PHASES) expect(SKY_PEEK_CAPTION[phase].length).toBeGreaterThan(0);
  });
});
