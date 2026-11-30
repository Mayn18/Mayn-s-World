import * as THREE from 'three';
import { groundKind } from '../roads/roadLayer';
import type { TownModel } from '../townModel';
import type { MaterialRegistry } from './materials';
import { addMesh, addQuad, type Point3 } from './geometry';

function tileQuad(x: number, z: number, y: number): readonly Point3[] {
  return [
    [x, y, z],
    [x, y, z + 1],
    [x + 1, y, z + 1],
    [x + 1, y, z],
  ];
}

export function addRoadMeshes(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
): void {
  const surfaces = new Map<string, number[]>();
  const joints: number[] = [];
  const { terrain } = model.terrain;

  const appendSurface = (kind: string, x: number, z: number, level: number) => {
    const positions = surfaces.get(kind) ?? [];
    addQuad(positions, tileQuad(x, z, level * 0.5 + 0.014));
    surfaces.set(kind, positions);
  };

  for (let z = 0; z < terrain.height; z += 1) {
    for (let x = 0; x < terrain.width; x += 1) {
      if (model.roads.decks[z]![x]) {
        const roadKind = terrain.roadTiles[z]![x]?.kind;
        const swatch = roadKind === 'main'
          ? 'material:wallStone'
          : 'material:doorWood';
        appendSurface(swatch, x, z, terrain.levels[z]![x]!);
        continue;
      }

      const kind = groundKind(model.terrain, model.roads, x, z);
      if (!kind) continue;
      appendSurface(`road:${kind}`, x, z, terrain.levels[z]![x]!);

      if (kind === 'main' || kind === 'plaza') {
        const h = terrain.levels[z]![x]! * 0.5 + 0.026;
        for (let row = 0; row < 3; row += 1) {
          const offset = row % 2 === 0 ? 0.03 : 0.16;
          const startX = x + offset;
          const endX = Math.min(x + 0.95, startX + 0.78);
          const midZ = z + 0.18 + row * 0.28;
          addQuad(joints, [
            [startX, h, midZ],
            [startX, h, midZ + 0.018],
            [endX, h, midZ + 0.018],
            [endX, h, midZ],
          ]);
        }
      }
    }
  }

  for (const [swatch, positions] of surfaces) {
    const material = materials.get(
      swatch.startsWith('road:') ? swatch : swatch,
      swatch === 'material:doorWood'
        ? { roughness: 0.76 }
        : { roughness: 0.9 },
    );
    addMesh(root, positions, material, false, true);
  }

  addMesh(root, joints, materials.get('road-joint', { roughness: 0.95 }), false, false);
}
