import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addBox, mergeStaticMeshes } from './geometry';

describe('static geometry merging', () => {
  it('preserves indexed triangles and keeps separate meshes disconnected', () => {
    const root = new THREE.Group();
    const material = new THREE.MeshStandardMaterial();
    addBox(root, material, 0, 0, 0, 1, 1, 1, false);
    addBox(root, material, 100, 0, 0, 1, 1, 1, false);

    mergeStaticMeshes(root);
    const merged = root.children[0] as THREE.Mesh;
    const positions = merged.geometry.getAttribute('position');
    expect(positions.count).toBe(72);

    for (let vertex = 0; vertex < positions.count; vertex += 3) {
      const points = [0, 1, 2].map((offset) => new THREE.Vector3(
        positions.getX(vertex + offset),
        positions.getY(vertex + offset),
        positions.getZ(vertex + offset),
      ));
      for (let edge = 0; edge < 3; edge += 1) {
        expect(points[edge]!.distanceTo(points[(edge + 1) % 3]!)).toBeLessThan(2);
      }
    }

    merged.geometry.dispose();
    material.dispose();
  });
});
