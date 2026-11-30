import * as THREE from 'three';
import { mix } from '../render/terrainPalette';
import type { Theme } from '../themes';
import type { TownModel } from '../townModel';
import type { MaterialRegistry } from './materials';
import { LEVEL_HEIGHT } from './geometry';

interface InstanceEntry {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotation: number;
  color: string;
  phase?: number;
}

interface ThemedInstances {
  mesh: THREE.InstancedMesh;
  entries: InstanceEntry[];
  colorFor(theme: Theme, entry: InstanceEntry): string;
  animated?: boolean;
}

export interface DecorMeshes {
  update(time: number, theme: Theme): void;
  setTheme(theme: Theme): void;
}

function plantColor(kind: string, value: number, theme: Theme): string {
  const c = theme.colors;
  const base = kind === 'blossom'
    ? c.flowerPink
    : kind === 'autumn'
      ? mix(c.leaf, c.flowerYellow, 0.34)
      : kind === 'willow'
        ? mix(c.leafLight, c.flowerYellow, 0.18)
        : kind === 'birch'
          ? mix(c.leafLight, c.flowerYellow, 0.12)
          : kind === 'spruce'
            ? mix(c.leafDark, c.leaf, 0.35)
            : kind === 'rock'
              ? c.stone
              : kind === 'log'
                ? c.trunk
                : kind === 'reeds'
                  ? c.leafLight
                  : c.leaf;
  return mix(base, c.leafLight, value * 0.18);
}

function plantGeometry(kind: string): THREE.BufferGeometry {
  let geometry: THREE.BufferGeometry;
  if (kind === 'spruce') {
    geometry = new THREE.ConeGeometry(0.34, 0.95, 10);
  } else if (kind === 'poplar') {
    geometry = new THREE.SphereGeometry(0.36, 12, 9);
    geometry.scale(0.78, 1.4, 0.78);
  } else if (kind === 'umbrella') {
    geometry = new THREE.SphereGeometry(0.42, 12, 8);
    geometry.scale(1.35, 0.62, 1.05);
  } else if (kind === 'willow') {
    geometry = new THREE.SphereGeometry(0.42, 12, 8);
    geometry.scale(1.08, 0.86, 1.08);
  } else if (kind === 'rock') {
    geometry = new THREE.IcosahedronGeometry(0.27, 1);
    geometry.scale(1.2, 0.68, 0.9);
  } else if (kind === 'log') {
    geometry = new THREE.CylinderGeometry(0.12, 0.14, 0.72, 10);
    geometry.rotateZ(Math.PI / 2);
  } else if (kind === 'reeds') {
    geometry = new THREE.ConeGeometry(0.22, 0.8, 8);
    geometry.scale(0.65, 1, 0.65);
  } else {
    geometry = new THREE.SphereGeometry(0.4, 12, 9);
    if (kind === 'bush' || kind === 'hedge') geometry.scale(1.25, 0.7, 0.8);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function propGeometry(kind: string): THREE.BufferGeometry {
  if (kind === 'barrel') return new THREE.CylinderGeometry(0.16, 0.18, 0.38, 10);
  if (kind === 'bench') return new THREE.BoxGeometry(0.72, 0.12, 0.22);
  if (kind === 'boat') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.45, -0.15);
    shape.lineTo(0.45, -0.15);
    shape.lineTo(0.32, 0.17);
    shape.lineTo(-0.32, 0.17);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0.06, 0);
    return geometry;
  }
  if (kind === 'well') return new THREE.CylinderGeometry(0.25, 0.3, 0.42, 12);
  if (kind === 'haystack') {
    const geometry = new THREE.SphereGeometry(0.3, 10, 8);
    geometry.scale(1, 0.82, 1);
    return geometry;
  }
  if (kind === 'hive') return new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8);
  if (kind === 'net') return new THREE.PlaneGeometry(0.5, 0.36);
  if (kind === 'sign') return new THREE.BoxGeometry(0.38, 0.28, 0.06);
  if (kind === 'cart') return new THREE.BoxGeometry(0.56, 0.26, 0.42);
  if (kind === 'woodpile') return new THREE.CylinderGeometry(0.075, 0.075, 0.58, 8);
  if (kind === 'trough') return new THREE.BoxGeometry(0.6, 0.18, 0.24);
  if (kind === 'dummy') return new THREE.CylinderGeometry(0.07, 0.09, 0.55, 8);
  if (kind === 'laundry') return new THREE.BoxGeometry(0.26, 0.24, 0.05);
  if (kind === 'scarecrow') return new THREE.BoxGeometry(0.34, 0.42, 0.12);
  if (kind === 'lamp') return new THREE.CylinderGeometry(0.035, 0.055, 0.68, 8);
  return new THREE.BoxGeometry(0.28, 0.28, 0.28);
}

function propColor(kind: string, theme: Theme): string {
  const c = theme.colors;
  const m = theme.materials;
  if (kind === 'barrel' || kind === 'bench' || kind === 'crate' || kind === 'cart' || kind === 'woodpile' || kind === 'sign') return m.doorWood;
  if (kind === 'well' || kind === 'trough') return m.wallStone;
  if (kind === 'haystack') return m.roofThatch;
  if (kind === 'hive') return m.awnYellow;
  if (kind === 'boat') return m.roofBrown;
  if (kind === 'lamp') return m.iron;
  if (kind === 'net') return c.wood;
  if (kind === 'laundry') return c.cloud;
  if (kind === 'sheep') return c.flowerWhite;
  if (kind === 'cow') return m.wallTimber;
  if (kind === 'scarecrow' || kind === 'dummy') return c.woodDark;
  return c.stone;
}

function instanceColor(theme: Theme, key: string): string {
  if (key.startsWith('material:')) {
    return theme.materials[key.slice('material:'.length) as keyof Theme['materials']];
  }
  if (key.startsWith('color:')) {
    return theme.colors[key.slice('color:'.length) as keyof Theme['colors']];
  }
  return key;
}

function colorInstances(instances: ThemedInstances, theme: Theme): void {
  for (let index = 0; index < instances.entries.length; index += 1) {
    const entry = instances.entries[index]!;
    instances.mesh.setColorAt(index, new THREE.Color(instances.colorFor(theme, entry)));
  }
  if (instances.mesh.instanceColor) instances.mesh.instanceColor.needsUpdate = true;
}

function addInstances(
  root: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  entries: InstanceEntry[],
  colorFor: (theme: Theme, entry: InstanceEntry) => string,
  initialTheme: Theme,
  animated = false,
): ThemedInstances | null {
  if (entries.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  mesh.userData.animated = animated;
  const dummy = new THREE.Object3D();
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]!;
    dummy.position.set(entry.x, entry.y, entry.z);
    dummy.rotation.set(0, entry.rotation, 0);
    dummy.scale.set(entry.sx, entry.sy, entry.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  const result = { mesh, entries, colorFor, animated };
  colorInstances(result, initialTheme);
  root.add(mesh);
  return result;
}

function makeFenceInstances(model: TownModel, theme: Theme, materials: MaterialRegistry): THREE.InstancedMesh[] {
  const posts: InstanceEntry[] = [];
  const rails: InstanceEntry[] = [];
  for (const [x, z, width, depth] of model.decor.fences) {
    for (let offset = 0; offset < width; offset += 1) {
      for (const sideZ of [z, z + depth - 1]) {
        posts.push({ x: x + offset, y: 0.22, z: sideZ, sx: 1, sy: 1, sz: 1, rotation: 0, color: '' });
        if (offset + 1 < width) {
          rails.push({ x: x + offset + 0.5, y: 0.28, z: sideZ, sx: 1, sy: 1, sz: 1, rotation: 0, color: '' });
        }
      }
    }
    for (let offset = 0; offset < depth; offset += 1) {
      for (const sideX of [x, x + width - 1]) {
        posts.push({ x: sideX, y: 0.22, z: z + offset, sx: 1, sy: 1, sz: 1, rotation: 0, color: '' });
        if (offset + 1 < depth) {
          rails.push({ x: sideX, y: 0.28, z: z + offset + 0.5, sx: 1, sy: 1, sz: 1, rotation: 0, color: '' });
        }
      }
    }
  }

  const meshes: THREE.InstancedMesh[] = [];
  const postGeometry = new THREE.BoxGeometry(0.09, 0.46, 0.09);
  const postMesh = new THREE.InstancedMesh(postGeometry, materials.get('color:wood'), posts.length);
  postMesh.name = 'fence-posts';
  const railGeometry = new THREE.BoxGeometry(1, 0.07, 0.07);
  const railMesh = new THREE.InstancedMesh(
    railGeometry,
    materials.get('color:wood'),
    rails.length,
  );
  railMesh.name = 'fence-rails';
  const dummy = new THREE.Object3D();
  posts.forEach((post, index) => {
    const x = post.x + 0.5;
    const z = post.z + 0.5;
    dummy.position.set(x, model.terrain.surface[post.z]![post.x]! * LEVEL_HEIGHT + post.y, z);
    dummy.updateMatrix();
    postMesh.setMatrixAt(index, dummy.matrix);
  });
  rails.forEach((rail, index) => {
    const x = rail.x + 0.5;
    const z = rail.z + 0.5;
    const tileX = Math.floor(rail.x);
    const tileZ = Math.floor(rail.z);
    const level = model.terrain.surface[tileZ]![tileX]! * LEVEL_HEIGHT;
    const isVertical = Math.abs(rail.x - Math.round(rail.x)) < 0.01;
    dummy.position.set(x, level + rail.y, z);
    dummy.rotation.set(0, isVertical ? Math.PI / 2 : 0, 0);
    dummy.updateMatrix();
    railMesh.setMatrixAt(index, dummy.matrix);
  });
  postMesh.instanceMatrix.needsUpdate = true;
  railMesh.instanceMatrix.needsUpdate = true;
  meshes.push(postMesh, railMesh);
  void theme;
  return meshes;
}

export function addDecorMeshes(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
  initialTheme: Theme,
): DecorMeshes {
  const themedInstances: ThemedInstances[] = [];
  const foliage = new Map<string, InstanceEntry[]>();
  const trunks: InstanceEntry[] = [];

  for (const { x, y, plant } of model.plants) {
    const level = model.terrain.surface[y]![x]! * LEVEL_HEIGHT;
    const px = x + plant.ox;
    const pz = y + plant.oy;
    if (['oak', 'spruce', 'poplar', 'umbrella', 'birch', 'autumn', 'blossom', 'willow'].includes(plant.kind)) {
      const height = plant.s * (plant.kind === 'spruce' ? 0.95 : 0.78);
      trunks.push({
        x: px,
        y: level + height * 0.5,
        z: pz,
        sx: plant.s,
        sy: height,
        sz: plant.s,
        rotation: plant.v * Math.PI * 2,
        color: '',
      });
      const items = foliage.get(plant.kind) ?? [];
      items.push({
        x: px,
        y: level + height * 0.72,
        z: pz,
        sx: plant.s,
        sy: plant.s,
        sz: plant.s,
        rotation: plant.v * Math.PI * 2,
        color: plant.kind,
        phase: plant.v,
      });
      foliage.set(plant.kind, items);
    } else {
      const items = foliage.get(plant.kind) ?? [];
      items.push({
        x: px,
        y: level + 0.14 * plant.s,
        z: pz,
        sx: plant.s,
        sy: plant.s,
        sz: plant.s,
        rotation: plant.v * Math.PI * 2,
        color: plant.kind,
        phase: plant.v,
      });
      foliage.set(plant.kind, items);
    }
  }

  const trunkBatch = addInstances(
    root,
    new THREE.CylinderGeometry(0.08, 0.11, 1, 8),
    materials.get('color:trunk'),
    trunks,
    (theme) => theme.colors.trunk,
    initialTheme,
  );
  if (trunkBatch) themedInstances.push(trunkBatch);

  for (const [kind, entries] of foliage) {
    const batch = addInstances(
      root,
      plantGeometry(kind),
      materials.get('color:flowerWhite'),
      entries,
      (theme, entry) => plantColor(entry.color, entry.phase ?? 0.5, theme),
      initialTheme,
    );
    if (batch) {
      themedInstances.push(batch);
    }
  }

  const propEntries = new Map<string, InstanceEntry[]>();
  for (const prop of model.props) {
    if (prop.t === 'sheep' || prop.t === 'cow') continue;
    const items = propEntries.get(prop.t) ?? [];
    const level = model.terrain.surface[prop.y]![prop.x]! * LEVEL_HEIGHT;
    const rotation = (prop.x + prop.y) % 2 === 0 ? 0 : Math.PI / 2;
    items.push({
      x: prop.x + 0.5,
      y: level + 0.12,
      z: prop.y + 0.5,
      sx: 1,
      sy: 1,
      sz: 1,
      rotation,
      color: prop.t,
    });
    propEntries.set(prop.t, items);
  }

  for (const [kind, entries] of propEntries) {
    const batch = addInstances(
      root,
      propGeometry(kind),
      materials.get('color:flowerWhite'),
      entries,
      (theme, entry) => propColor(entry.color, theme),
      initialTheme,
    );
    if (batch) themedInstances.push(batch);
  }

  const cropInstances = new Map<number, InstanceEntry[]>();
  for (let z = 0; z < model.decor.fields.length; z += 1) {
    const row = model.decor.fields[z]!;
    for (let x = 0; x < row.length; x += 1) {
        const kind = row[x]!;
        if (kind === 0 || kind === 4) continue;
      const entries = cropInstances.get(kind) ?? [];
      for (let index = 0; index < 3; index += 1) {
        entries.push({
          x: x + 0.18 + index * 0.3,
          y: model.terrain.surface[z]![x]! * LEVEL_HEIGHT + 0.09,
          z: z + 0.5,
          sx: 1,
          sy: 1,
          sz: 1,
          rotation: 0,
          color: '',
        });
      }
      cropInstances.set(kind, entries);
    }
  }

  const cropSwatches: Record<number, string> = {
    1: 'material:roofThatch',
    2: 'color:leaf',
    3: 'material:roofThatch',
    4: 'color:grassLight',
  };
  for (const [kind, entries] of cropInstances) {
    const geometry = new THREE.BoxGeometry(0.035, 0.18, 0.34);
    const mesh = new THREE.InstancedMesh(
      geometry,
      materials.get(cropSwatches[kind] ?? 'color:leaf'),
      entries.length,
    );
    const dummy = new THREE.Object3D();
    entries.forEach((entry, index) => {
      dummy.position.set(entry.x, entry.y, entry.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
  }

  for (const mesh of makeFenceInstances(model, initialTheme, materials)) root.add(mesh);

  const figureRecords = model.figures.map(({ x, y, figure }, index) => ({
    x: x + figure.ox,
    y: model.terrain.surface[y]![x]! * LEVEL_HEIGHT,
    z: y + figure.oy,
    phase: index * 1.7 + figure.v * 5,
    color: ['material:awnBlue', 'material:awnRed', 'material:awnGreen', 'material:roofOrange'][index % 4]!,
  }));
  const villagerGeometry = new THREE.SphereGeometry(0.16, 10, 8);
  villagerGeometry.scale(0.72, 1.25, 0.7);
  const villagers = addInstances(
    root,
    villagerGeometry,
    materials.get('color:flowerWhite'),
    figureRecords.map((figure) => ({
      ...figure,
      y: figure.y + 0.24,
      sx: 1,
      sy: 1,
      sz: 1,
      rotation: 0,
    })),
    (theme, entry) => instanceColor(theme, entry.color),
    initialTheme,
    true,
  );
  if (villagers) themedInstances.push(villagers);

  const animalBatches: ThemedInstances[] = [];
  for (const kind of ['sheep', 'cow']) {
    const animals = model.props.filter((prop) => prop.t === kind);
    if (animals.length === 0) continue;
    const geometry = new THREE.SphereGeometry(kind === 'cow' ? 0.24 : 0.21, 10, 8);
    geometry.scale(1.25, 0.72, 0.82);
    const entries = animals.map((animal, index) => ({
      x: animal.x + 0.5,
      y: model.terrain.surface[animal.y]![animal.x]! * LEVEL_HEIGHT + 0.24,
      z: animal.y + 0.5,
      sx: 1,
      sy: 1,
      sz: 1,
      rotation: 0,
      color: kind,
      phase: index * 1.9,
    }));
    const batch = addInstances(
      root,
      geometry,
      materials.get('color:flowerWhite'),
      entries,
      (theme, entry) => propColor(entry.color, theme),
      initialTheme,
      true,
    );
    if (batch) animalBatches.push(batch);
  }

  const lanterns: THREE.PointLight[] = [];
  for (const prop of model.props.filter(({ t }) => t === 'lamp')) {
    const light = new THREE.PointLight(initialTheme.emissive.lampColor, 0, 3.8, 2);
    light.position.set(
      prop.x + 0.5,
      model.terrain.surface[prop.y]![prop.x]! * LEVEL_HEIGHT + 0.7,
      prop.y + 0.5,
    );
    root.add(light);
    lanterns.push(light);
  }

  const updateInstances = (instances: ThemedInstances[], time: number) => {
    for (const instance of instances) {
      if (instance.animated) {
        const dummy = new THREE.Object3D();
        for (let index = 0; index < instance.entries.length; index += 1) {
          const entry = instance.entries[index]!;
          const phase = entry.phase ?? 0;
          dummy.position.set(
            entry.x + Math.sin(time * 0.35 + phase) * (instance.mesh.geometry === villagerGeometry ? 0.08 : 0.04),
            entry.y + Math.sin(time * 2.2 + phase) * 0.025,
            entry.z + Math.cos(time * 0.3 + phase) * 0.04,
          );
          dummy.rotation.set(0, entry.rotation + Math.sin(time * 0.5 + phase) * 0.08, 0);
          dummy.scale.set(entry.sx, entry.sy, entry.sz);
          dummy.updateMatrix();
          instance.mesh.setMatrixAt(index, dummy.matrix);
        }
        instance.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  };

  return {
    update(time, theme) {
      updateInstances([...themedInstances, ...animalBatches], time);
      for (const light of lanterns) {
        light.color.set(theme.emissive.lampColor);
        light.intensity = theme.emissive.poolStrength * 2.2;
      }
    },
    setTheme(theme) {
      for (const instances of [...themedInstances, ...animalBatches]) {
        colorInstances(instances, theme);
      }
      for (const light of lanterns) {
        light.color.set(theme.emissive.lampColor);
        light.intensity = theme.emissive.poolStrength * 2.2;
      }
    },
  };
}
