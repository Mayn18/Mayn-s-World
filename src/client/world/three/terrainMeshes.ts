import * as THREE from 'three';
import type { TerrainModel } from '../terrain/model';
import type { MaterialRegistry } from './materials';
import { addMesh, addQuad, type Point3 } from './geometry';

function tileTop(x: number, z: number, y: number): readonly Point3[] {
  return [
    [x, y, z],
    [x, y, z + 1],
    [x + 1, y, z + 1],
    [x + 1, y, z],
  ];
}

function buildSurfaces(model: TerrainModel): Map<string, number[]> {
  const surfaces = new Map<string, number[]>();
  const append = (key: string, points: readonly Point3[]) => {
    const positions = surfaces.get(key) ?? [];
    addQuad(positions, points);
    surfaces.set(key, positions);
  };

  const { width, height, water, levels } = model.terrain;
  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      if (water[z]![x]) {
        const shore = Math.min(3, model.shore[z]![x]!);
        const elevation = model.surface[z]![x]!;
        append(`water:${shore}`, tileTop(x, z, elevation * 0.5));
      } else {
        append(`ground:${levels[z]![x]}`, tileTop(x, z, levels[z]![x]! * 0.5));
      }
    }
  }
  return surfaces;
}

function buildFaces(model: TerrainModel): Map<string, number[]> {
  const faces = new Map<string, number[]>();
  const append = (key: string, points: readonly Point3[]) => {
    const positions = faces.get(key) ?? [];
    addQuad(positions, points);
    faces.set(key, positions);
  };
  const { width, height } = model.terrain;

  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const { south, east } = model.faces[z]![x]!;
      if (south) {
        const y0 = south.top * 0.5;
        const y1 = south.bottom * 0.5;
        append(`edge:${south.kind}:lit`, [
          [x, y0, z + 1],
          [x, y1, z + 1],
          [x + 1, y1, z + 1],
          [x + 1, y0, z + 1],
        ]);
      }
      if (east) {
        const y0 = east.top * 0.5;
        const y1 = east.bottom * 0.5;
        append(`edge:${east.kind}:shade`, [
          [x + 1, y0, z],
          [x + 1, y0, z + 1],
          [x + 1, y1, z + 1],
          [x + 1, y1, z],
        ]);
      }
    }
  }
  return faces;
}

export interface TerrainMeshes {
  water: THREE.Group;
}

export function addTerrainMeshes(
  root: THREE.Group,
  model: TerrainModel,
  materials: MaterialRegistry,
): TerrainMeshes {
  const surfaces = buildSurfaces(model);
  const water = new THREE.Group();
  water.name = 'water-motion-layer';
  water.userData.dynamic = true;
  root.add(water);
  for (const [swatch, positions] of surfaces) {
    const isWater = swatch.startsWith('water:');
    const target = isWater ? water : root;
    addMesh(
      target,
      positions,
      materials.get(swatch, isWater
        ? { roughness: 0.28, metalness: 0.08 }
        : { roughness: 0.94 }),
      false,
      true,
    );
  }

  const faces = buildFaces(model);
  for (const [swatch, positions] of faces) {
    addMesh(root, positions, materials.get(swatch, { roughness: 0.94 }), false, true);
  }

  return { water };
}
