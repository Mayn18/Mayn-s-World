import { appearanceForTown } from './buildings/styles';
import type { Appearance } from './buildings/style';
import { planDecor, tileKey, type PlacedFigure, type PlacedPlant } from './decor/plan';
import type { Prop } from './data/decor';
import type { Building } from './data/buildings';
import { townBuildings, townDecor, townWalls } from './data/loader';
import { townRoadLayer } from './roads/town';
import type { RoadLayer } from './roads/roadLayer';
import { townModel } from './terrain/town';
import type { TerrainModel } from './terrain/model';

export interface PlacedBuilding {
  building: Building;
  level: number;
  appearance: Appearance | null;
}

export interface WallTile {
  x: number;
  y: number;
  along: 'x' | 'y';
}

export interface PlacedPlantAt {
  x: number;
  y: number;
  plant: PlacedPlant;
}

export interface PlacedFigureAt {
  x: number;
  y: number;
  figure: PlacedFigure;
}

export interface PlacedProp extends Prop {
  key: string;
}

export interface TownModel {
  terrain: TerrainModel;
  roads: RoadLayer;
  buildings: readonly PlacedBuilding[];
  walls: readonly WallTile[];
  plants: readonly PlacedPlantAt[];
  figures: readonly PlacedFigureAt[];
  props: readonly PlacedProp[];
  decor: typeof townDecor;
}

const NON_RESIDENTIAL_KINDS = new Set([
  'tower',
  'keep',
  'gate',
  'windmill',
  'fountain',
  'stall',
  'bandstand',
  'cathedral',
]);

function placeWalls(runs: readonly { points: [number, number][] }[]): WallTile[] {
  const tiles = new Map<number, WallTile>();
  for (const { points } of runs) {
    for (let index = 0; index + 1 < points.length; index += 1) {
      const [x0, y0] = points[index]!;
      const [x1, y1] = points[index + 1]!;
      const along = y0 === y1 ? 'x' : 'y';
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) {
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) {
          tiles.set(tileKey(x, y), { x, y, along });
        }
      }
    }
  }
  return [...tiles.values()];
}

function flattenPlacements<T>(
  placements: ReadonlyMap<number, readonly T[]>,
): { x: number; y: number; item: T }[] {
  const flattened: { x: number; y: number; item: T }[] = [];
  for (const [key, items] of placements) {
    const x = key % 1000;
    const y = Math.floor(key / 1000);
    for (const item of items) flattened.push({ x, y, item });
  }
  return flattened;
}

export function createTownModel(
  terrain: TerrainModel = townModel,
  roads: RoadLayer = townRoadLayer,
  buildings: readonly Building[] = townBuildings,
): TownModel {
  const appearances = appearanceForTown(buildings);
  const decorPlan = planDecor(terrain, roads, [...buildings], townWalls, townDecor);

  return {
    terrain,
    roads,
    buildings: buildings.map((building) => ({
      building,
      level: terrain.surface[building.y]![building.x]!,
      appearance: NON_RESIDENTIAL_KINDS.has(building.kind)
        ? null
        : appearances.get(building.id) ?? null,
    })),
    walls: placeWalls(townWalls),
    plants: flattenPlacements(decorPlan.plants).map(({ x, y, item }) => ({
      x,
      y,
      plant: item as PlacedPlant,
    })),
    figures: flattenPlacements(decorPlan.figures).map(({ x, y, item }) => ({
      x,
      y,
      figure: item as PlacedFigure,
    })),
    props: townDecor.props.map((prop) => ({
      ...prop,
      key: `${prop.t}:${prop.x}:${prop.y}`,
    })),
    decor: townDecor,
  };
}

export const townWorld: TownModel = createTownModel();
