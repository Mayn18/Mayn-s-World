import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const LEVEL_HEIGHT = 0.5;

export type Point3 = readonly [number, number, number];

export function worldPoint(x: number, y: number, level: number): THREE.Vector3 {
  return new THREE.Vector3(x, level * LEVEL_HEIGHT, y);
}

export function addQuad(target: number[], points: readonly Point3[]): void {
  const [a, b, c, d] = points;
  for (const point of [a, b, c, a, c, d]) target.push(point[0], point[1], point[2]);
}

export function addTriangle(target: number[], a: Point3, b: Point3, c: Point3): void {
  target.push(...a, ...b, ...c);
}

export function makeGeometry(positions: readonly number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function addMesh(
  parent: THREE.Object3D,
  positions: readonly number[],
  material: THREE.Material,
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh | null {
  if (positions.length === 0) return null;
  const mesh = new THREE.Mesh(makeGeometry(positions), material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function addBox(
  parent: THREE.Object3D,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 12,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addRoofFace(
  parent: THREE.Object3D,
  material: THREE.Material,
  corners: readonly Point3[],
): THREE.Mesh {
  const positions: number[] = [];
  if (corners.length === 3) {
    addTriangle(positions, corners[0]!, corners[1]!, corners[2]!);
  } else if (corners.length === 4) {
    addQuad(positions, corners);
  } else {
    throw new Error(`A roof face needs three or four corners, got ${corners.length}`);
  }
  const mesh = new THREE.Mesh(makeGeometry(positions), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function isDynamicOrPickOnly(object: THREE.Object3D): boolean {
  for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) {
    if (parent.userData.dynamic || parent.userData.pickOnly) return true;
  }
  return false;
}

export function mergeStaticMeshes(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const grouped = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const originals: THREE.Mesh[] = [];

  root.traverse((object) => {
    if (
      !(object instanceof THREE.Mesh) ||
      object instanceof THREE.InstancedMesh ||
      isDynamicOrPickOnly(object)
    ) return;

    const material = object.material;
    if (Array.isArray(material)) return;
    const source = object.geometry.getAttribute('position');
    const index = object.geometry.getIndex();
    const vertexCount = index?.count ?? source.count;
    const positions = new Float32Array(vertexCount * 3);
    const point = new THREE.Vector3();
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
      const sourceIndex = index?.getX(vertex) ?? vertex;
      point.fromBufferAttribute(source, sourceIndex).applyMatrix4(object.matrixWorld);
      positions[vertex * 3] = point.x;
      positions[vertex * 3 + 1] = point.y;
      positions[vertex * 3 + 2] = point.z;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const geometries = grouped.get(material) ?? [];
    geometries.push(geometry);
    grouped.set(material, geometries);
    originals.push(object);
  });

  for (const [material, geometries] of grouped) {
    const merged = mergeGeometries(geometries, false);
    if (!merged) {
      for (const geometry of geometries) geometry.dispose();
      throw new Error(`Could not merge static Three.js geometry for "${material.name}"`);
    }
    merged.computeVertexNormals();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `merged-${material.name}`;
    root.add(mesh);
    for (const geometry of geometries) geometry.dispose();
  }

  for (const mesh of originals) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
}
