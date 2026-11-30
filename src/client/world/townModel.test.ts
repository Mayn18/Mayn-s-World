import { describe, expect, it } from 'vitest';
import { townWorld, createTownModel } from './townModel';

describe('town world model', () => {
  it('adapts the validated 80 by 60 layout without changing its placements', () => {
    expect(townWorld.terrain.terrain.width).toBe(80);
    expect(townWorld.terrain.terrain.height).toBe(60);
    expect(townWorld.buildings).toHaveLength(98);
    expect(townWorld.buildings.filter(({ building }) => building.destination)).toHaveLength(6);
    expect(townWorld.props).toHaveLength(128);
    expect(townWorld.walls.length).toBeGreaterThan(0);

    for (const { building } of townWorld.buildings) {
      expect(building.x).toBeGreaterThanOrEqual(0);
      expect(building.y).toBeGreaterThanOrEqual(0);
      expect(building.x + building.w).toBeLessThanOrEqual(80);
      expect(building.y + building.d).toBeLessThanOrEqual(60);
    }
  });

  it('keeps recipe and vegetation placement deterministic', () => {
    const second = createTownModel();
    expect(second.buildings).toEqual(townWorld.buildings);
    expect(second.plants).toEqual(townWorld.plants);
    expect(second.figures).toEqual(townWorld.figures);
  });

});
