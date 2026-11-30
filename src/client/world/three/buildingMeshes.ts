import * as THREE from 'three';
import type { Appearance, Volume } from '../buildings/style';
import type { MaterialRegistry } from './materials';
import type { PlacedBuilding, TownModel } from '../townModel';
import { addBox, addCylinder, addRoofFace, LEVEL_HEIGHT } from './geometry';

const CASTLE_KINDS = new Set(['tower', 'keep', 'gate']);
const SPECIAL_KINDS = new Set(['windmill', 'fountain', 'stall', 'bandstand', 'cathedral']);

export interface BuildingMeshes {
  pickTargets: THREE.Object3D[];
  rotors: THREE.Group[];
}

export function addCurtainWalls(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
): void {
  const segments = model.walls;
  if (segments.length === 0) return;
  const wall = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.78, 0.2),
    materials.get('material:wallStone', { roughness: 0.92 }),
    segments.length,
  );
  const merlons = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.2, 0.18, 0.22),
    materials.get('material:wallStone', { roughness: 0.92 }),
    Math.ceil(segments.length / 2),
  );
  const dummy = new THREE.Object3D();
  let merlonIndex = 0;
  segments.forEach((segment, index) => {
    const level = model.terrain.surface[segment.y]![segment.x]! * LEVEL_HEIGHT;
    dummy.position.set(segment.x + 0.5, level + 0.39, segment.y + 0.5);
    dummy.rotation.set(0, segment.along === 'y' ? Math.PI / 2 : 0, 0);
    dummy.updateMatrix();
    wall.setMatrixAt(index, dummy.matrix);
    if (index % 2 === 0) {
      dummy.position.y = level + 0.86;
      dummy.scale.set(segment.along === 'y' ? 0.22 : 0.2, 1, segment.along === 'y' ? 0.2 : 0.22);
      dummy.updateMatrix();
      merlons.setMatrixAt(merlonIndex, dummy.matrix);
      dummy.scale.set(1, 1, 1);
      merlonIndex += 1;
    }
  });
  wall.instanceMatrix.needsUpdate = true;
  merlons.count = merlonIndex;
  merlons.instanceMatrix.needsUpdate = true;
  root.add(wall, merlons);
}

function wallMaterial(
  materials: MaterialRegistry,
  name: string | undefined,
  fallback: string,
): THREE.MeshStandardMaterial {
  return materials.get(`material:${name ?? fallback}`, { roughness: 0.9 });
}

function addVolume(
  group: THREE.Group,
  entry: PlacedBuilding,
  volume: Volume,
  appearance: Appearance,
  materials: MaterialRegistry,
): number {
  const width = volume.x1 - volume.x0;
  const depth = volume.y1 - volume.y0;
  const floorHeight = (volume.floorPx ?? appearance.floorPx) / 10 * LEVEL_HEIGHT;
  const wallHeight = floorHeight * volume.floors;
  const x = volume.x0;
  const z = volume.y0;
  const wall = wallMaterial(materials, volume.wall ?? appearance.groundWall, appearance.wall);
  const roofName = volume.roof ?? appearance.roof;
  const roof = wallMaterial(materials, roofName, appearance.roof);
  const stone = materials.get('material:wallStone', { roughness: 0.94 });

  if (appearance.plinth) {
    addBox(
      group,
      stone,
      x + width / 2,
      0.11,
      z + depth / 2,
      width + 0.08,
      0.22,
      depth + 0.08,
    );
  }
  addBox(
    group,
    wall,
    x + width / 2,
    wallHeight / 2 + 0.12,
    z + depth / 2,
    width,
    wallHeight,
    depth,
  );

  const roofBase = wallHeight + 0.12;
  const rise = Math.max(0.19, Math.min(width, depth) * (volume.pitch ?? 0.56) * 0.48);
  const overhang = Math.min(0.1, Math.min(width, depth) * 0.06);
  const left = x - overhang;
  const right = x + width + overhang;
  const front = z - overhang;
  const back = z + depth + overhang;
  const peak = roofBase + rise;

  if (volume.roofShape === 'flat') {
    addRoofFace(group, roof, [
      [left, roofBase + 0.05, front],
      [left, roofBase + 0.05, back],
      [right, roofBase + 0.05, back],
      [right, roofBase + 0.05, front],
    ]);
  } else if (volume.roofShape === 'gable') {
    if ((volume.ridge ?? (width >= depth ? 'x' : 'y')) === 'x') {
      const ridgeZ = z + depth * 0.5 + (volume.ridgeOffset ?? 0) * 0.15;
      addRoofFace(group, roof, [
        [left, roofBase, front],
        [left, peak, ridgeZ],
        [right, peak, ridgeZ],
        [right, roofBase, front],
      ]);
      addRoofFace(group, materials.get(`material:${appearance.roof}`), [
        [left, peak, ridgeZ],
        [left, roofBase, back],
        [right, roofBase, back],
        [right, peak, ridgeZ],
      ]);
      addBox(group, materials.get(`material:${appearance.roof}`), x + width / 2, peak, ridgeZ, width + overhang * 2, 0.045, 0.055);
    } else {
      const ridgeX = x + width * 0.5 + (volume.ridgeOffset ?? 0) * 0.15;
      addRoofFace(group, roof, [
        [left, roofBase, front],
        [ridgeX, peak, front],
        [ridgeX, peak, back],
        [left, roofBase, back],
      ]);
      addRoofFace(group, materials.get(`material:${appearance.roof}`), [
        [ridgeX, peak, front],
        [right, roofBase, front],
        [right, roofBase, back],
        [ridgeX, peak, back],
      ]);
    }
  } else {
    const cx = x + width / 2;
    const cz = z + depth / 2;
    addRoofFace(group, roof, [
      [left, roofBase, front],
      [right, roofBase, front],
      [cx, peak, cz],
    ]);
    addRoofFace(group, materials.get(`material:${appearance.roof}`), [
      [right, roofBase, front],
      [right, roofBase, back],
      [cx, peak, cz],
    ]);
    addRoofFace(group, roof, [
      [right, roofBase, back],
      [left, roofBase, back],
      [cx, peak, cz],
    ]);
    addRoofFace(group, materials.get(`material:${appearance.roof}`), [
      [left, roofBase, back],
      [left, roofBase, front],
      [cx, peak, cz],
    ]);
  }

  if (appearance.jetty && wallHeight > floorHeight) {
    addBox(
      group,
      materials.get('material:wallTimber'),
      x + width / 2,
      floorHeight + 0.13,
      z + depth / 2,
      width + 0.12,
      0.075,
      depth + 0.12,
    );
  }

  const beam = materials.get('material:wallTimber', { roughness: 0.88 });
  if (appearance.timber) {
    for (let floor = 0; floor < volume.floors; floor += 1) {
      const floorY = floor * floorHeight + 0.2;
      addBox(group, beam, x + width / 2, floorY, z + depth + 0.015, width, 0.035, 0.045);
      addBox(group, beam, x + width + 0.015, floorY, z + depth / 2, 0.045, 0.035, depth);
      for (const fraction of [0.08, 0.92]) {
        addBox(group, beam, x + width * fraction, floorY + floorHeight * 0.42, z + depth + 0.015, 0.045, floorHeight * 0.82, 0.045);
      }
    }
  }

  const windowMaterial = materials.get('window', {
    roughness: 0.32,
    emissive: 'window',
  });
  const southWindows = Math.max(1, Math.floor(width / Math.max(0.7, appearance.windowSpacing)));
  const eastWindows = Math.max(1, Math.floor(depth / Math.max(0.7, appearance.windowSpacing)));
  for (let floor = 0; floor < volume.floors; floor += 1) {
    const windowY = floor * floorHeight + floorHeight * appearance.windowHeight;
    for (let index = 0; index < southWindows; index += 1) {
      const wx = x + ((index + 1) * width) / (southWindows + 1);
      addBox(group, windowMaterial, wx, windowY, z + depth + 0.02, 0.16, 0.19, 0.035, false);
    }
    for (let index = 0; index < eastWindows; index += 1) {
      const wz = z + ((index + 1) * depth) / (eastWindows + 1);
      addBox(group, windowMaterial, x + width + 0.02, windowY, wz, 0.035, 0.19, 0.16, false);
    }
  }

  const door = entry.building.door;
  if (door) {
    const doorMaterial = materials.get('material:doorWood');
    const doorHeight = Math.min(0.55, floorHeight * 0.9);
    if (door.y >= entry.building.y + entry.building.d) {
      const doorX = Math.max(0.2, Math.min(width - 0.2, door.x - entry.building.x + 0.5));
      addBox(group, doorMaterial, doorX, doorHeight / 2, z + depth + 0.035, 0.21, doorHeight, 0.06);
    } else if (door.x >= entry.building.x + entry.building.w) {
      const doorZ = Math.max(0.2, Math.min(depth - 0.2, door.y - entry.building.y + 0.5));
      addBox(group, doorMaterial, x + width + 0.035, doorHeight / 2, doorZ, 0.06, doorHeight, 0.21);
    } else if (door.x < entry.building.x) {
      const doorZ = Math.max(0.2, Math.min(depth - 0.2, door.y - entry.building.y + 0.5));
      addBox(group, doorMaterial, x - 0.035, doorHeight / 2, doorZ, 0.06, doorHeight, 0.21);
    } else {
      const doorX = Math.max(0.2, Math.min(width - 0.2, door.x - entry.building.x + 0.5));
      addBox(group, doorMaterial, doorX, doorHeight / 2, z - 0.035, 0.21, doorHeight, 0.06);
    }
  }

  for (let index = 0; index < appearance.chimneys; index += 1) {
    const cx = x + width * (index + 1) / (appearance.chimneys + 1);
    const cz = z + depth * 0.3;
    addBox(group, materials.get('material:wallBrick'), cx, peak + 0.16, cz, 0.13, 0.38, 0.13);
    addBox(group, materials.get('material:wallStone'), cx, peak + 0.36, cz, 0.17, 0.06, 0.17);
  }
  return peak + 0.4;
}

function addTimberHouse(
  group: THREE.Group,
  entry: PlacedBuilding,
  materials: MaterialRegistry,
): number {
  const appearance = entry.appearance!;
  let peak = 0;
  for (const volume of appearance.volumes) {
    peak = Math.max(peak, addVolume(group, entry, volume, appearance, materials));
  }
  if (appearance.awning) {
    addBox(
      group,
      materials.get(`material:${appearance.awning}`),
      entry.building.w / 2,
      0.58,
      entry.building.d + 0.1,
      Math.min(1.2, entry.building.w * 0.7),
      0.08,
      0.34,
    );
  }
  for (const extra of appearance.extras) {
    if (extra.type === 'sign') {
      addBox(
        group,
        materials.get(`material:${extra.colour}`),
        entry.building.w / 2,
        0.85,
        entry.building.d + 0.08,
        0.34,
        0.22,
        0.06,
      );
    } else if (extra.type === 'flag') {
      const pole = entry.building.w * 0.75;
      addCylinder(group, materials.get('material:iron'), pole, peak + 0.2, entry.building.d * 0.25, 0.018, 0.018, 0.65, 6);
      addBox(group, materials.get('material:awnRed'), pole + 0.08, peak + 0.43, entry.building.d * 0.25, 0.18, 0.2, 0.025);
    } else if (extra.type === 'dome') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(entry.building.w, entry.building.d) * 0.25, 12, 8),
        materials.get('material:roofSlate'),
      );
      dome.position.set(entry.building.w / 2, peak, entry.building.d / 2);
      dome.scale.y = 0.7;
      dome.castShadow = true;
      group.add(dome);
    }
  }
  return peak;
}

function addCastle(
  group: THREE.Group,
  entry: PlacedBuilding,
  materials: MaterialRegistry,
): number {
  const b = entry.building;
  const stone = materials.get('material:wallStone', { roughness: 0.94 });
  const slate = materials.get('material:roofSlate', { roughness: 0.78 });
  const iron = materials.get('material:iron', { metalness: 0.3, roughness: 0.5 });

  if (b.kind === 'tower') {
    const radius = Math.max(0.28, Math.min(b.w, b.d) * 0.43);
    const bodyHeight = b.id % 3 === 0 ? 2.25 : b.id % 3 === 1 ? 1.75 : 1.45;
    addCylinder(group, stone, b.w / 2, bodyHeight / 2, b.d / 2, radius * 0.91, radius, bodyHeight, 14);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 1.08, b.id % 2 === 0 ? 0.92 : 0.65, 12),
      b.id % 2 === 0 ? materials.get('material:roofRed') : slate,
    );
    roof.position.set(b.w / 2, bodyHeight + 0.38, b.d / 2);
    roof.castShadow = true;
    group.add(roof);
    addBox(group, stone, b.w / 2, bodyHeight - 0.08, b.d / 2, radius * 1.6, 0.12, radius * 1.6);
    return bodyHeight + 0.9;
  }

  if (b.kind === 'keep') {
    const height = 3.25;
    addBox(group, stone, b.w / 2, height / 2, b.d / 2, b.w * 0.94, height, b.d * 0.94);
    const roofY = height + 0.25;
    const roofRise = 0.7;
    const roofMaterial = materials.get('material:roofSlate');
    const x0 = 0;
    const x1 = b.w;
    const z0 = 0;
    const z1 = b.d;
    addRoofFace(group, roofMaterial, [[x0, roofY, z0], [x1, roofY, z0], [x1 * 0.5, roofY + roofRise, (z0 + z1) * 0.5]]);
    addRoofFace(group, roofMaterial, [[x1, roofY, z0], [x1, roofY, z1], [x1 * 0.5, roofY + roofRise, (z0 + z1) * 0.5]]);
    addRoofFace(group, slate, [[x1, roofY, z1], [x0, roofY, z1], [x1 * 0.5, roofY + roofRise, (z0 + z1) * 0.5]]);
    addRoofFace(group, slate, [[x0, roofY, z1], [x0, roofY, z0], [x1 * 0.5, roofY + roofRise, (z0 + z1) * 0.5]]);
    for (let index = 0; index < 5; index += 1) {
      const x = (index + 0.5) * b.w / 5;
      addBox(group, stone, x, height + 0.18, z1, 0.2, 0.32, 0.2);
    }
    return height + roofRise + 0.4;
  }

  const height = 1.55;
  const pillarWidth = Math.min(0.32, b.w * 0.22);
  for (const x of [pillarWidth / 2, b.w - pillarWidth / 2]) {
    addBox(group, stone, x, height / 2, b.d / 2, pillarWidth, height, b.d);
  }
  addBox(group, stone, b.w / 2, height - 0.1, b.d / 2, b.w, 0.42, b.d);
  for (let index = 0; index < 4; index += 1) {
    const x = b.w * (0.36 + index * 0.1);
    addBox(group, iron, x, 0.65, b.d / 2, 0.025, 1.1, 0.08);
  }
  return height + 0.35;
}

function addCathedral(
  group: THREE.Group,
  entry: PlacedBuilding,
  materials: MaterialRegistry,
): number {
  const b = entry.building;
  const stone = materials.get('material:wallStone');
  const roof = materials.get('material:roofSlate');
  const wallHeight = 1.65;
  addBox(group, stone, b.w / 2, wallHeight / 2, b.d / 2, b.w, wallHeight, b.d);
  addBox(group, stone, b.w / 2, wallHeight / 2, b.d * 0.25, b.w * 0.42, wallHeight, b.d * 0.72);
  const peak = wallHeight + Math.min(1.15, b.w * 0.22);
  addRoofFace(group, roof, [[0, wallHeight, 0], [b.w, wallHeight, 0], [b.w / 2, peak, b.d / 2]]);
  addRoofFace(group, roof, [[b.w, wallHeight, 0], [b.w, wallHeight, b.d], [b.w / 2, peak, b.d / 2]]);
  addRoofFace(group, materials.get('material:roofRed'), [[b.w, wallHeight, b.d], [0, wallHeight, b.d], [b.w / 2, peak, b.d / 2]]);
  addRoofFace(group, materials.get('material:roofRed'), [[0, wallHeight, b.d], [0, wallHeight, 0], [b.w / 2, peak, b.d / 2]]);

  const towerWidth = Math.min(0.55, b.w * 0.2);
  for (const x of [towerWidth / 2, b.w - towerWidth / 2]) {
    addBox(group, stone, x, 1.15, b.d + 0.1, towerWidth, 2.3, towerWidth);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(towerWidth * 0.72, 0.8, 8), roof);
    cap.position.set(x, 2.7, b.d + 0.1);
    cap.castShadow = true;
    group.add(cap);
  }
  const window = materials.get('window', { emissive: 'window', roughness: 0.3 });
  const rose = new THREE.Mesh(
    new THREE.CircleGeometry(Math.min(0.2, b.w * 0.08), 12),
    window,
  );
  rose.position.set(b.w / 2, 1.05, b.d + 0.03);
  group.add(rose);
  return peak + 0.3;
}

function addSpecial(
  group: THREE.Group,
  entry: PlacedBuilding,
  materials: MaterialRegistry,
  rotors: THREE.Group[],
): number {
  const b = entry.building;
  const stone = materials.get('material:wallStone');
  const roof = materials.get('material:roofRed');
  if (b.kind === 'cathedral') return addCathedral(group, entry, materials);
  if (b.kind === 'windmill') {
    const radius = Math.min(b.w, b.d) * 0.28;
    const height = 1.8;
    addCylinder(group, stone, b.w / 2, height / 2, b.d / 2, radius * 0.65, radius, height, 12);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.1, 0.45, 10), roof);
    cap.position.set(b.w / 2, height + 0.14, b.d / 2);
    cap.castShadow = true;
    group.add(cap);
    const rotor = new THREE.Group();
    rotor.userData.dynamic = true;
    rotor.position.set(b.w / 2, height * 0.72, b.d / 2 + radius * 0.88);
    for (let index = 0; index < 4; index += 1) {
      const blade = new THREE.Group();
      const sail = addBox(
        blade,
        materials.get('material:wallWhite'),
        0,
        radius * 0.72,
        0,
        0.11,
        radius * 1.38,
        0.045,
      );
      blade.rotation.z = index * Math.PI / 2;
      rotor.add(blade);
      sail.castShadow = false;
    }
    addCylinder(rotor, materials.get('material:doorWood'), 0, 0, 0, 0.11, 0.11, 0.12, 10);
    group.add(rotor);
    rotors.push(rotor);
    return height + 0.65;
  }
  if (b.kind === 'fountain') {
    addCylinder(group, stone, b.w / 2, 0.18, b.d / 2, 0.49, 0.52, 0.36, 16);
    addCylinder(group, materials.get('water:0', { roughness: 0.25 }), b.w / 2, 0.38, b.d / 2, 0.38, 0.38, 0.06, 16, false);
    addCylinder(group, stone, b.w / 2, 0.58, b.d / 2, 0.12, 0.17, 0.34, 10);
    return 0.8;
  }
  if (b.kind === 'stall') {
    addBox(group, materials.get('material:wallTimber'), b.w / 2, 0.32, b.d / 2, b.w * 0.9, 0.58, b.d * 0.9);
    addBox(group, materials.get('material:awnRed'), b.w / 2, 0.73, b.d / 2, b.w * 1.1, 0.12, b.d * 1.1);
    for (let index = 0; index < 4; index += 1) {
      addBox(group, materials.get(index % 2 ? 'material:awnYellow' : 'material:wallWhite'), b.w * (index + 0.5) / 4, 0.76, b.d / 2, b.w / 8, 0.14, b.d * 1.08);
    }
    return 0.85;
  }
  if (b.kind === 'bandstand') {
    addBox(group, materials.get('material:doorWood'), b.w / 2, 0.18, b.d / 2, b.w, 0.18, b.d);
    for (const x of [0.15, b.w - 0.15]) {
      for (const z of [0.15, b.d - 0.15]) {
        addCylinder(group, stone, x, 0.76, z, 0.055, 0.075, 1.15, 8);
      }
    }
    addBox(group, roof, b.w / 2, 1.42, b.d / 2, b.w * 1.15, 0.16, b.d * 1.15);
    return 1.6;
  }
  return 0.5;
}

export function addBuildingMeshes(
  root: THREE.Group,
  model: TownModel,
  materials: MaterialRegistry,
): BuildingMeshes {
  const pickTargets: THREE.Object3D[] = [];
  const rotors: THREE.Group[] = [];
  const hitMaterial = materials.get('color:flowerWhite', {
    transparent: true,
    opacity: 0,
  });
  hitMaterial.colorWrite = false;
  hitMaterial.depthWrite = false;

  for (const entry of model.buildings) {
    const b = entry.building;
    const group = new THREE.Group();
    group.name = `building-${b.id}-${b.kind}`;
    group.position.set(b.x, entry.level * LEVEL_HEIGHT, b.y);
    group.userData.buildingId = b.id;
    root.add(group);

    let height: number;
    if (CASTLE_KINDS.has(b.kind)) {
      height = addCastle(group, entry, materials);
    } else if (SPECIAL_KINDS.has(b.kind)) {
      height = addSpecial(group, entry, materials, rotors);
    } else {
      height = addTimberHouse(group, entry, materials);
    }
    group.userData.destinationId = b.destination;

    if (b.destination) {
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, Math.max(height, 0.8), b.d),
        hitMaterial,
      );
      hitbox.position.set(b.w / 2, Math.max(height, 0.8) / 2, b.d / 2);
      hitbox.userData.destinationId = b.destination;
      hitbox.userData.pickOnly = true;
      group.add(hitbox);
      pickTargets.push(hitbox);
    }
  }
  return { pickTargets, rotors };
}
