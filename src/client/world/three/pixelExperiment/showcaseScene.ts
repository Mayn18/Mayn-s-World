import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Theme } from '../../themes';
import { townWorld, type TownModel } from '../../townModel';
import { addBuildingMeshes, addCurtainWalls } from '../buildingMeshes';
import { addDecorMeshes, type DecorMeshes } from '../decorMeshes';
import { addWorldEffects, type WorldEffects } from '../effects';
import { addRoadMeshes } from '../roadMeshes';
import { addTerrainMeshes } from '../terrainMeshes';
import { createMaterialRegistry, type MaterialRegistry } from '../materials';
import { addBox, LEVEL_HEIGHT } from '../geometry';
import {
  addPixelLightingBands,
  addPlanarPixelUvs,
  createPixelTexture,
  pixelTextureKindForSwatch,
  type PixelTextureKind,
} from './pixelTextures';

const SHOWCASE_BUILDING_IDS = new Set([5, 17]);
const SHOWCASE_BOUNDS = { minX: 4, maxX: 30, minY: 15, maxY: 35 };

export type ExperimentView = 'close-up' | 'full-town';

export interface ShowcaseScene {
  scene: THREE.Scene;
  materials: MaterialRegistry;
  setTheme(theme: Theme): void;
  dispose(): void;
}

function isNearby(x: number, y: number): boolean {
  return x >= SHOWCASE_BOUNDS.minX && x <= SHOWCASE_BOUNDS.maxX &&
    y >= SHOWCASE_BOUNDS.minY && y <= SHOWCASE_BOUNDS.maxY;
}

export function createShowcaseModel(view: ExperimentView = 'close-up'): TownModel {
  if (view === 'full-town') return townWorld;

  const fields = townWorld.decor.fields.map((row, y) =>
    row.map((field, x) => isNearby(x, y) ? field : 0),
  );
  const fences = townWorld.decor.fences.filter(([x, y, width, depth]) =>
    x <= SHOWCASE_BOUNDS.maxX && x + width >= SHOWCASE_BOUNDS.minX &&
    y <= SHOWCASE_BOUNDS.maxY && y + depth >= SHOWCASE_BOUNDS.minY,
  );

  return {
    ...townWorld,
    buildings: townWorld.buildings.filter(({ building }) => SHOWCASE_BUILDING_IDS.has(building.id)),
    plants: townWorld.plants.filter(({ x, y }) => isNearby(x, y)),
    props: townWorld.props.filter(({ x, y }) => isNearby(x, y)),
    figures: townWorld.figures.filter(({ x, y }) => isNearby(x, y)),
    walls: [],
    decor: { ...townWorld.decor, fields, fences },
  };
}

function keyLightDirection(theme: Theme): THREE.Vector3 {
  const elevation = THREE.MathUtils.degToRad(theme.keyLight.elevationDeg);
  const horizontal = Math.cos(elevation);
  return new THREE.Vector3(-horizontal, Math.sin(elevation), -horizontal).normalize();
}

function addCrenellations(
  group: THREE.Group,
  materials: MaterialRegistry,
  x: number,
  z: number,
  width: number,
  depth: number,
  parapetTop: number,
): void {
  const stone = materials.get('material:wallStone');
  const blockWidth = Math.min(0.42, Math.max(0.22, width / 5));
  const blockDepth = Math.min(0.38, Math.max(0.22, depth / 5));
  const countX = Math.max(2, Math.floor(width / 0.72));
  const countZ = Math.max(2, Math.floor(depth / 0.72));

  for (let index = 0; index <= countX; index += 1) {
    const alongX = x + (index * width) / countX;
    for (const edgeZ of [z, z + depth]) {
      addBox(group, stone, alongX, parapetTop + 0.2, edgeZ, blockWidth, 0.4, blockDepth, false);
    }
  }
  for (let index = 1; index < countZ; index += 1) {
    const alongZ = z + (index * depth) / countZ;
    for (const edgeX of [x, x + width]) {
      addBox(group, stone, edgeX, parapetTop + 0.2, alongZ, blockWidth, 0.4, blockDepth, false);
    }
  }
}

function steppedArchGeometry(
  openingWidth: number,
  openingHeight: number,
  border: number,
  depth: number,
): THREE.BufferGeometry {
  const outerWidth = openingWidth + border * 2;
  const outerPoints = [
    [-outerWidth / 2, 0],
    [outerWidth / 2, 0],
    [outerWidth / 2, openingHeight * 0.62],
    [outerWidth * 0.34, openingHeight * 0.62],
    [outerWidth * 0.34, openingHeight * 0.82],
    [outerWidth * 0.18, openingHeight * 0.82],
    [outerWidth * 0.18, openingHeight],
    [0, openingHeight * 1.12],
    [-outerWidth * 0.18, openingHeight],
    [-outerWidth * 0.18, openingHeight * 0.82],
    [-outerWidth * 0.34, openingHeight * 0.82],
    [-outerWidth * 0.34, openingHeight * 0.62],
    [-outerWidth / 2, openingHeight * 0.62],
  ] as const;
  const innerPoints = [
    [-openingWidth / 2, 0],
    [-openingWidth / 2, openingHeight * 0.58],
    [-openingWidth * 0.3, openingHeight * 0.58],
    [-openingWidth * 0.3, openingHeight * 0.78],
    [-openingWidth * 0.15, openingHeight * 0.78],
    [-openingWidth * 0.15, openingHeight * 0.9],
    [0, openingHeight],
    [openingWidth * 0.15, openingHeight * 0.9],
    [openingWidth * 0.15, openingHeight * 0.78],
    [openingWidth * 0.3, openingHeight * 0.78],
    [openingWidth * 0.3, openingHeight * 0.58],
    [openingWidth / 2, openingHeight * 0.58],
    [openingWidth / 2, 0],
  ] as const;
  const shape = new THREE.Shape();
  shape.moveTo(outerPoints[0]![0], outerPoints[0]![1]);
  for (const point of outerPoints.slice(1)) shape.lineTo(point[0], point[1]);
  shape.closePath();

  const opening = new THREE.Path();
  opening.moveTo(innerPoints[0]![0], innerPoints[0]![1]);
  for (const point of innerPoints.slice(1)) opening.lineTo(point[0], point[1]);
  opening.closePath();
  shape.holes.push(opening);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function clearFortressMesh(group: THREE.Group): void {
  for (const child of [...group.children]) {
    if (child.userData.pickOnly) continue;
    child.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    group.remove(child);
  }
}

function addFortressTower(
  group: THREE.Group,
  building: TownModel['buildings'][number]['building'],
  materials: MaterialRegistry,
): void {
  const stone = materials.get('material:wallStone');
  const darkStone = materials.get('material:wallBrick');
  const dark = materials.get('material:doorWood');
  const centerX = building.w / 2;
  const centerZ = building.d / 2;
  const bodyWidth = building.w * 0.78;
  const bodyDepth = building.d * 0.78;
  const bodyX = (building.w - bodyWidth) / 2;
  const bodyZ = (building.d - bodyDepth) / 2;
  const bodyHeight = 2.25;
  const parapetTop = bodyHeight + 0.28;

  addBox(group, stone, centerX, 0.2, centerZ, building.w + 0.18, 0.4, building.d + 0.18);
  addBox(group, stone, centerX, 0.4 + bodyHeight / 2, centerZ, bodyWidth, bodyHeight, bodyDepth);
  addBox(
    group,
    darkStone,
    centerX,
    bodyHeight + 0.34,
    centerZ,
    bodyWidth + 0.18,
    0.18,
    bodyDepth + 0.18,
    false,
  );
  addCrenellations(
    group,
    materials,
    bodyX - 0.08,
    bodyZ - 0.08,
    bodyWidth + 0.16,
    bodyDepth + 0.16,
    parapetTop,
  );

  for (const y of [1.05, 1.68]) {
    addBox(group, dark, centerX, y, bodyZ + bodyDepth + 0.025, 0.07, 0.28, 0.035, false);
    addBox(group, dark, bodyX + bodyWidth + 0.025, y, centerZ, 0.035, 0.28, 0.07, false);
  }
}

function addFortressKeep(
  group: THREE.Group,
  building: TownModel['buildings'][number]['building'],
  materials: MaterialRegistry,
): void {
  const stone = materials.get('material:wallStone');
  const darkStone = materials.get('material:wallBrick');
  const dark = materials.get('material:doorWood');
  const keepWidth = building.w * 0.74;
  const keepDepth = building.d * 0.72;
  const keepX = (building.w - keepWidth) / 2;
  const keepZ = (building.d - keepDepth) / 2;
  const centerX = building.w / 2;
  const centerZ = building.d / 2;
  const bodyHeight = 3.05;
  const bodyTop = 0.38 + bodyHeight;

  addBox(group, stone, centerX, 0.2, centerZ, building.w * 0.94, 0.4, building.d * 0.94);
  addBox(
    group,
    stone,
    centerX,
    0.38 + bodyHeight / 2,
    centerZ,
    keepWidth,
    bodyHeight,
    keepDepth,
  );
  addBox(
    group,
    darkStone,
    centerX,
    bodyTop - 0.03,
    centerZ,
    keepWidth + 0.3,
    0.26,
    keepDepth + 0.3,
    false,
  );
  addBox(
    group,
    stone,
    centerX,
    bodyTop + 0.12,
    centerZ,
    keepWidth - 0.32,
    0.12,
    keepDepth - 0.32,
    false,
  );
  addCrenellations(
    group,
    materials,
    keepX - 0.15,
    keepZ - 0.15,
    keepWidth + 0.3,
    keepDepth + 0.3,
    bodyTop + 0.24,
  );

  const turretSize = 0.9;
  for (const x of [keepX + 0.34, keepX + keepWidth - 0.34]) {
    for (const z of [keepZ + 0.34, keepZ + keepDepth - 0.34]) {
      addBox(group, stone, x, bodyTop + 0.72, z, turretSize, 1.2, turretSize);
      addCrenellations(
        group,
        materials,
        x - turretSize / 2,
        z - turretSize / 2,
        turretSize,
        turretSize,
        bodyTop + 1.32,
      );
    }
  }

  const entryWidth = 0.84;
  const entryHeight = 1.32;
  const entryZ = keepZ + keepDepth + 0.055;
  const arch = new THREE.Mesh(steppedArchGeometry(entryWidth, entryHeight, 0.2, 0.14), stone);
  arch.position.set(centerX, 0.28, entryZ);
  arch.castShadow = true;
  arch.receiveShadow = true;
  group.add(arch);
  addBox(
    group,
    dark,
    centerX,
    0.28 + entryHeight / 2,
    entryZ + 0.09,
    entryWidth * 0.8,
    entryHeight,
    0.035,
    false,
  );
  for (let index = -1; index <= 1; index += 1) {
    addBox(
      group,
      materials.get('material:iron'),
      centerX + index * 0.2,
      0.86,
      entryZ + 0.12,
      0.035,
      0.95,
      0.04,
      false,
    );
  }
  for (const y of [1.8, 2.45]) {
    addBox(group, dark, centerX, y, keepZ + keepDepth + 0.025, 0.07, 0.3, 0.035, false);
  }
}

function addFortressGate(
  group: THREE.Group,
  building: TownModel['buildings'][number]['building'],
  materials: MaterialRegistry,
): void {
  const stone = materials.get('material:wallStone');
  const dark = materials.get('material:doorWood');
  const centerX = building.w / 2;
  const centerZ = building.d / 2;
  const gateWidth = Math.min(0.78, building.w * 0.44);
  const pierWidth = Math.max(0.22, (building.w - gateWidth) / 2);
  const bodyHeight = 1.72;
  const entryHeight = 1.22;

  addBox(group, stone, pierWidth / 2, bodyHeight / 2, centerZ, pierWidth, bodyHeight, building.d);
  addBox(
    group,
    stone,
    building.w - pierWidth / 2,
    bodyHeight / 2,
    centerZ,
    pierWidth,
    bodyHeight,
    building.d,
  );
  addBox(group, stone, centerX, bodyHeight - 0.12, centerZ, building.w, 0.38, building.d);
  const arch = new THREE.Mesh(steppedArchGeometry(gateWidth, entryHeight, 0.12, 0.12), stone);
  arch.position.set(centerX, 0.14, building.d + 0.06);
  arch.castShadow = true;
  group.add(arch);
  addBox(
    group,
    dark,
    centerX,
    entryHeight / 2 + 0.14,
    building.d + 0.14,
    gateWidth * 0.72,
    entryHeight,
    0.035,
    false,
  );
  for (let index = -1; index <= 1; index += 1) {
    addBox(
      group,
      materials.get('material:iron'),
      centerX + index * 0.16,
      0.68,
      building.d + 0.17,
      0.025,
      0.9,
      0.035,
      false,
    );
  }
  addCrenellations(
    group,
    materials,
    0.08,
    0.08,
    building.w - 0.16,
    building.d - 0.16,
    bodyHeight + 0.08,
  );
}

function replaceExperimentFortress(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
): void {
  for (const { building } of model.buildings) {
    if (!['tower', 'keep', 'gate'].includes(building.kind)) continue;
    const group = root.getObjectByName(`building-${building.id}-${building.kind}`);
    if (!(group instanceof THREE.Group)) continue;
    clearFortressMesh(group);
    if (building.kind === 'keep') addFortressKeep(group, building, materials);
    else if (building.kind === 'tower') addFortressTower(group, building, materials);
    else addFortressGate(group, building, materials);
  }
}

function addFortressWallSlits(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
): void {
  const segments = model.walls.filter((_, index) => index % 3 === 1);
  if (segments.length === 0) return;
  const slits = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.26, 0.045),
    materials.get('material:doorWood'),
    segments.length,
  );
  const dummy = new THREE.Object3D();
  segments.forEach((segment, index) => {
    const level = model.terrain.surface[segment.y]![segment.x]! * LEVEL_HEIGHT;
    dummy.position.set(
      segment.along === 'x' ? segment.x + 0.5 : segment.x + 0.62,
      level + 0.42,
      segment.along === 'x' ? segment.y + 0.62 : segment.y + 0.5,
    );
    dummy.rotation.set(0, segment.along === 'y' ? Math.PI / 2 : 0, 0);
    dummy.updateMatrix();
    slits.setMatrixAt(index, dummy.matrix);
  });
  slits.instanceMatrix.needsUpdate = true;
  slits.castShadow = false;
  slits.receiveShadow = false;
  slits.name = 'pixel-experiment-fortress-arrow-slits';
  root.add(slits);
}

function addPixelArchitecture(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
  theme: Theme,
  view: ExperimentView,
): THREE.LineBasicMaterial {
  const outline = new THREE.LineBasicMaterial({
    color: theme.colors.outline,
    toneMapped: false,
  });
  outline.name = 'pixel-experiment-outline';

  const detailBatches = new Map<string, { material: THREE.Material; matrices: THREE.Matrix4[] }>();
  const edgeGeometries: THREE.BufferGeometry[] = [];
  root.updateMatrixWorld(true);

  const addPixelBlock = (
    group: THREE.Group,
    swatch: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) => {
    const batch = detailBatches.get(swatch) ?? {
      material: materials.get(swatch),
      matrices: [],
    };
    const position = group.position.clone().add(new THREE.Vector3(x, y, z));
    const matrix = new THREE.Matrix4().compose(
      position,
      new THREE.Quaternion(),
      new THREE.Vector3(width, height, depth),
    );
    batch.matrices.push(matrix);
    detailBatches.set(swatch, batch);
  };

  for (const entry of model.buildings) {
    const { building } = entry;
    const candidate = root.getObjectByName(`building-${building.id}-${building.kind}`);
    if (!(candidate instanceof THREE.Group)) continue;
    const group = candidate;
    const isFortress = building.tier === 'castle' || building.kind === 'keep';
    const addFineDetail = view === 'close-up';

    if (building.kind === 'cathedral' && addFineDetail) {
      for (let row = 0; row < 3; row += 1) {
        const height = 0.36 + row * 0.48;
        for (let index = 0; index < 10; index += 1) {
          addPixelBlock(
            group,
            (row + index) % 3 === 0 ? 'material:wallStone' : 'material:wallWhite',
            0.22 + index * 0.48,
            height,
            building.d + 0.045,
            0.4,
            0.075,
            0.055,
          );
        }
      }
      for (const z of [1.25, 3.75, 6.25]) {
        addPixelBlock(
          group,
          'material:wallStone',
          building.w + 0.1,
          0.84,
          z,
          0.22,
          1.32,
          0.48,
        );
      }
    } else if (entry.appearance && addFineDetail) {
      const appearance = entry.appearance;
      for (const volume of appearance.volumes) {
        const width = volume.x1 - volume.x0;
        const depth = volume.y1 - volume.y0;
        const floorHeight = (volume.floorPx ?? appearance.floorPx) / 10 * LEVEL_HEIGHT;
        const wallHeight = floorHeight * volume.floors;
        const roofBase = wallHeight + 0.12;
        const count = Math.max(2, Math.floor(width / 0.42));
        for (let index = 0; index < count; index += 1) {
          const x = volume.x0 + (index + 0.5) * width / count;
          addPixelBlock(
            group,
            'material:wallTimber',
            x,
            roofBase - 0.08,
            volume.y1 + 0.055,
            Math.min(0.3, width / count * 0.82),
            0.16,
            0.11,
          );
        }
        const sideCount = Math.max(2, Math.floor(depth / 0.42));
        for (let index = 0; index < sideCount; index += 1) {
          addPixelBlock(
            group,
            'material:wallTimber',
            volume.x1 + 0.055,
            roofBase - 0.08,
            volume.y0 + (index + 0.5) * depth / sideCount,
            0.11,
            0.16,
            Math.min(0.3, depth / sideCount * 0.82),
          );
        }
      }
    }

    const needsOutline = building.kind === 'keep' ||
      building.kind === 'cathedral' ||
      (!isFortress && view === 'close-up' && (Boolean(building.destination) || building.tier === 'landmark'));
    if (!needsOutline) continue;
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.userData.pickOnly) return;
      const edges = new THREE.EdgesGeometry(object.geometry, 25);
      if (edges.getAttribute('position').count === 0) {
        edges.dispose();
        return;
      }
      edges.applyMatrix4(object.matrixWorld);
      edgeGeometries.push(edges);
    });
  }

  for (const [swatch, batch] of detailBatches) {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      batch.material,
      batch.matrices.length,
    );
    mesh.name = `pixel-experiment-${swatch}`;
    batch.matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  if (edgeGeometries.length > 0) {
    const mergedEdges = mergeGeometries(edgeGeometries, false);
    for (const geometry of edgeGeometries) geometry.dispose();
    if (!mergedEdges) throw new Error('Could not merge the pixel experiment outlines.');
    const lines = new THREE.LineSegments(mergedEdges, outline);
    lines.name = 'pixel-experiment-building-edges';
    lines.renderOrder = 2;
    root.add(lines);
  }

  return outline;
}

function textureKindForMesh(
  material: THREE.Material,
  object: THREE.Object3D,
): PixelTextureKind | null {
  const swatch = material.name;
  if (object instanceof THREE.InstancedMesh && swatch === 'color:flowerWhite') {
    return 'vegetation';
  }
  return pixelTextureKindForSwatch(swatch);
}

function addPixelMaterialTreatment(
  root: THREE.Group,
  includeSurfaceTextures: boolean,
  includeLightingBands: boolean,
): THREE.DataTexture[] {
  const textures = new Map<PixelTextureKind, THREE.DataTexture>();
  const styledMaterials = new Set<THREE.MeshStandardMaterial>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const sourceMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const source of sourceMaterials) {
      if (!(source instanceof THREE.MeshStandardMaterial)) continue;
      const kind = textureKindForMesh(source, object);
      if (!kind) continue;
      if (includeSurfaceTextures) {
        let texture = textures.get(kind);
        if (!texture) {
          texture = createPixelTexture(kind);
          textures.set(kind, texture);
        }
        source.map = texture;
        addPlanarPixelUvs(object.geometry);
      }
      if (!styledMaterials.has(source)) {
        if (includeLightingBands) {
          addPixelLightingBands(source);
        } else {
          source.roughness = 1;
          source.needsUpdate = true;
        }
        styledMaterials.add(source);
      }
    }
  });
  return [...textures.values()];
}

function hasDynamicOrPickOnlyAncestor(object: THREE.Object3D): boolean {
  for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) {
    if (parent.userData.dynamic || parent.userData.pickOnly) return true;
  }
  return false;
}

function mergeShowcaseStaticMeshes(root: THREE.Group): void {
  interface StaticBatch {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geometries: THREE.BufferGeometry[];
  }
  const grouped = new Map<string, StaticBatch>();
  const originals: THREE.Mesh[] = [];
  const geometryUsageCount = new Map<THREE.BufferGeometry, number>();
  const originalGeometries = new Set<THREE.BufferGeometry>();
  const temporaryGeometries = new Set<THREE.BufferGeometry>();
  root.updateMatrixWorld(true);

  root.traverse((object) => {
    if (
      !(object instanceof THREE.Mesh) ||
      object instanceof THREE.InstancedMesh ||
      hasDynamicOrPickOnlyAncestor(object) ||
      Array.isArray(object.material)
    ) return;

    originals.push(object);
    geometryUsageCount.set(object.geometry, (geometryUsageCount.get(object.geometry) ?? 0) + 1);
  });

  for (const object of originals) {
    if (Array.isArray(object.material)) continue;
    let geometry = object.geometry;
    if ((geometryUsageCount.get(geometry) ?? 0) > 1) {
      geometry = geometry.clone();
      temporaryGeometries.add(geometry);
    } else {
      originalGeometries.add(geometry);
    }
    addPlanarPixelUvs(geometry);
    geometry.applyMatrix4(object.matrixWorld);
    const material = object.material;
    const key = `${material.uuid}:${object.castShadow}:${object.receiveShadow}:` +
      `${geometry.index ? 'indexed' : 'non-indexed'}`;
    let batch = grouped.get(key);
    if (!batch) {
      const newBatch: StaticBatch = {
        material,
        castShadow: object.castShadow,
        receiveShadow: object.receiveShadow,
        geometries: [],
      };
      grouped.set(key, newBatch);
      batch = newBatch;
    }
    batch.geometries.push(geometry);
  }

  for (const [key, batch] of grouped) {
    const geometry = mergeGeometries(batch.geometries, false);
    if (!geometry) throw new Error(`Could not merge static experiment geometry "${key}".`);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, batch.material);
    mesh.name = `pixel-experiment-static-${batch.material.name}`;
    mesh.castShadow = batch.castShadow;
    mesh.receiveShadow = batch.receiveShadow;
    root.add(mesh);
  }

  for (const mesh of originals) {
    mesh.removeFromParent();
  }
  for (const geometry of originalGeometries) geometry.dispose();
  for (const geometry of temporaryGeometries) geometry.dispose();
}

export function createShowcaseScene(
  theme: Theme,
  pixelTreatment: boolean,
  view: ExperimentView = 'close-up',
): ShowcaseScene {
  const model = createShowcaseModel(view);
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'pixel-style-showcase';
  scene.add(root);
  const materials = createMaterialRegistry(theme);
  const ambient = new THREE.HemisphereLight(theme.colors.skyLow, theme.colors.grassDark, 1);
  ambient.name = 'showcase-hemisphere-light';
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(theme.keyLight.color, 1.6);
  sun.name = 'showcase-directional-light';
  sun.castShadow = true;
  const shadowExtent = view === 'full-town' ? 72 : 36;
  const shadowResolution = 512;
  sun.shadow.mapSize.set(shadowResolution, shadowResolution);
  sun.shadow.camera.left = -shadowExtent;
  sun.shadow.camera.right = shadowExtent;
  sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.camera.near = 0.1;
  sun.shadow.camera.far = view === 'full-town' ? 240 : 100;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 1;
  sun.shadow.blurSamples = 4;
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target);

  addTerrainMeshes(root, model.terrain, materials);
  addRoadMeshes(root, model, materials);
  if (view === 'full-town') addCurtainWalls(root, model, materials);
  addBuildingMeshes(root, model, materials);
  if (view === 'full-town') {
    replaceExperimentFortress(root, model, materials);
    addFortressWallSlits(root, model, materials);
  }
  const decor: DecorMeshes = addDecorMeshes(root, model, materials, theme);
  const effects: WorldEffects | null = view === 'full-town'
    ? addWorldEffects(root, model.terrain, materials)
    : null;
  const outline = pixelTreatment
    ? addPixelArchitecture(root, model, materials, theme, view)
    : null;
  const pixelTextures = pixelTreatment
    ? addPixelMaterialTreatment(root, view === 'close-up', view === 'close-up')
    : [];
  mergeShowcaseStaticMeshes(root);
  const centerX = view === 'full-town' ? model.terrain.terrain.width / 2 : 17;
  const centerZ = view === 'full-town' ? model.terrain.terrain.height / 2 : 26;

  function setTheme(nextTheme: Theme): void {
    materials.setTheme(nextTheme);
    decor.setTheme(nextTheme);
    decor.update(0, nextTheme);
    effects?.setTheme(nextTheme);
    effects?.update(0, nextTheme);
    scene.background = new THREE.Color(nextTheme.colors.skyTop);
    scene.fog = new THREE.Fog(
      nextTheme.colors.skyMid,
      view === 'full-town' ? 190 : 36,
      view === 'full-town' ? 310 : 90,
    );
    ambient.color.set(nextTheme.colors.skyLow);
    ambient.groundColor.set(nextTheme.colors.grassDark);
    ambient.intensity = nextTheme.keyLight.kind === 'moon'
      ? 0.7
      : nextTheme.keyLight.kind === 'diffuse'
        ? 0.86
        : 1.05;
    sun.color.set(nextTheme.keyLight.color);
    sun.intensity = nextTheme.keyLight.kind === 'moon'
      ? 0.95
      : nextTheme.keyLight.kind === 'diffuse'
        ? 1
        : nextTheme.keyLight.intensity * 1.65;
    const direction = keyLightDirection(nextTheme);
    const lightDistance = view === 'full-town' ? 105 : 32;
    sun.position.set(
      centerX + direction.x * lightDistance,
      Math.max(12, direction.y * lightDistance),
      centerZ + direction.z * lightDistance,
    );
    sun.target.position.set(centerX, 0, centerZ);
    sun.shadow.needsUpdate = true;
    if (outline) outline.color.set(nextTheme.colors.outline);
  }

  setTheme(theme);

  return {
    scene,
    materials,
    setTheme,
    dispose() {
      root.traverse((object) => {
        if (
          object instanceof THREE.Mesh ||
          object instanceof THREE.LineSegments ||
          object instanceof THREE.Points
        ) {
          object.geometry.dispose();
        }
        if (object instanceof THREE.Points) object.material.dispose();
      });
      sun.shadow.dispose();
      for (const texture of pixelTextures) texture.dispose();
      outline?.dispose();
      materials.dispose();
    },
  };
}
