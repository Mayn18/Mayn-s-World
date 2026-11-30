import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultTheme } from '../themes';
import { townWorld } from '../townModel';
import { createMaterialRegistry } from './materials';
import { addDecorMeshes } from './decorMeshes';

describe('Three.js decorative meshes', () => {
  let root: THREE.Group | undefined;
  let materials: ReturnType<typeof createMaterialRegistry> | undefined;

  afterEach(() => {
    root?.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    materials?.dispose();
    root = undefined;
    materials = undefined;
  });

  it('places fence rails on valid terrain tiles', () => {
    root = new THREE.Group();
    materials = createMaterialRegistry(defaultTheme);
    addDecorMeshes(root, townWorld, materials, defaultTheme);

    const rails = root.getObjectByName('fence-rails');
    expect(rails).toBeInstanceOf(THREE.InstancedMesh);
    expect((rails as THREE.InstancedMesh).count).toBeGreaterThan(0);

    const matrix = new THREE.Matrix4();
    for (let index = 0; index < (rails as THREE.InstancedMesh).count; index += 1) {
      (rails as THREE.InstancedMesh).getMatrixAt(index, matrix);
      expect(matrix.elements.every(Number.isFinite)).toBe(true);
    }
  });
});
