import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { townWorld } from '../../townModel';
import { getPixelBufferSize, snapTargetToPixelGrid } from './mountPixelExperiment';
import { createShowcaseModel } from './showcaseScene';
import {
  addPlanarPixelUvs,
  createPixelTexturePixels,
  pixelTextureKindForSwatch,
} from './pixelTextures';

describe('pixel treatment experiment', () => {
  it('uses a finer overview grid and a close-up grid scaled for detail', () => {
    expect(getPixelBufferSize(417, 348, 'full-town')).toEqual({ width: 209, height: 174 });
    expect(getPixelBufferSize(417, 348, 'close-up')).toEqual({ width: 139, height: 116 });
  });

  it('snaps camera targets to an idempotent screen-space pixel grid', () => {
    const camera = new THREE.OrthographicCamera(-12, 12, 9, -9, 0.1, 100);
    camera.position.set(20, 16, 20);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const target = new THREE.Vector3(12.345, 1.3, 25.678);

    snapTargetToPixelGrid(target, camera, 0.25);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const screenX = target.dot(right) / 0.25;
    const screenY = target.dot(up) / 0.25;
    expect(screenX).toBeCloseTo(Math.round(screenX), 7);
    expect(screenY).toBeCloseTo(Math.round(screenY), 7);

    const snapped = target.clone();
    snapTargetToPixelGrid(target, camera, 0.25);
    expect(target.x).toBeCloseTo(snapped.x, 8);
    expect(target.y).toBe(snapped.y);
    expect(target.z).toBeCloseTo(snapped.z, 8);
  });

  it('uses the existing cottage and cathedral records without mutating town data', () => {
    const originalBuildings = townWorld.buildings.length;
    const showcase = createShowcaseModel();

    expect(showcase.buildings.map(({ building }) => building.id)).toEqual([5, 17]);
    expect(showcase.terrain).toBe(townWorld.terrain);
    expect(townWorld.buildings).toHaveLength(originalBuildings);
  });

  it('uses the complete renderer-independent town model for the full-town view', () => {
    expect(createShowcaseModel('full-town')).toBe(townWorld);
    expect(createShowcaseModel('full-town').buildings).toHaveLength(townWorld.buildings.length);
  });

  it('creates deterministic, nearest-sampled material patterns by surface family', () => {
    const stone = createPixelTexturePixels('stone');
    const roof = createPixelTexturePixels('roof');
    const repeatedStone = createPixelTexturePixels('stone');

    expect(stone).toEqual(repeatedStone);
    expect(stone).not.toEqual(roof);
    expect(new Set(stone.filter((_, index) => index % 4 === 0)).size).toBeGreaterThan(1);
    expect(pixelTextureKindForSwatch('road:plaza')).toBe('cobble');
    expect(pixelTextureKindForSwatch('material:roofSlate')).toBe('roof');
    expect(pixelTextureKindForSwatch('material:wallTimber')).toBe('timber');
  });

  it('adds planar UV coordinates only to geometry that does not already have them', () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1], 3),
    );
    addPlanarPixelUvs(geometry);
    const uvs = geometry.getAttribute('uv');
    expect(uvs.count).toBe(3);
    expect(uvs.getX(1)).toBe(0.25);
    expect(uvs.getY(2)).toBe(0.25);

    const originalUvs = new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2);
    geometry.setAttribute('uv', originalUvs);
    addPlanarPixelUvs(geometry);
    expect(geometry.getAttribute('uv')).toBe(originalUvs);
    geometry.dispose();
  });
});
