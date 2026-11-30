import * as THREE from 'three';
import type { Theme } from '../themes';
import { townWorld } from '../townModel';
import { addBuildingMeshes, addCurtainWalls } from './buildingMeshes';
import { addDecorMeshes } from './decorMeshes';
import { addWorldEffects } from './effects';
import { LEVEL_HEIGHT, mergeStaticMeshes } from './geometry';
import { createMaterialRegistry } from './materials';
import { addRoadMeshes } from './roadMeshes';
import { addTerrainMeshes } from './terrainMeshes';

export interface WorldScene {
  scene: THREE.Scene;
  root: THREE.Group;
  materials: ReturnType<typeof createMaterialRegistry>;
  pickTargets: THREE.Object3D[];
  rotors: THREE.Group[];
  focusPoints: Map<string, THREE.Vector3>;
  update(time: number, theme: Theme): void;
  setTheme(theme: Theme): void;
}

function keyLightDirection(theme: Theme): THREE.Vector3 {
  const elevation = THREE.MathUtils.degToRad(theme.keyLight.elevationDeg);
  const horizontal = Math.cos(elevation);
  return new THREE.Vector3(-horizontal, Math.sin(elevation), -horizontal).normalize();
}

export function createWorldScene(initialTheme: Theme): WorldScene {
  const model = townWorld;
  const { width, height } = model.terrain.terrain;
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'mayns-town';
  scene.add(root);
  const materials = createMaterialRegistry(initialTheme);

  const ambient = new THREE.HemisphereLight(
    initialTheme.colors.skyLow,
    initialTheme.colors.grassDark,
    1,
  );
  ambient.name = 'theme-hemisphere-light';
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(initialTheme.keyLight.color, 1.6);
  sun.name = 'theme-directional-light';
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -72;
  sun.shadow.camera.right = 72;
  sun.shadow.camera.top = 72;
  sun.shadow.camera.bottom = -72;
  sun.shadow.camera.near = 0.1;
  sun.shadow.camera.far = 240;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  sun.shadow.blurSamples = 6;
  sun.shadow.autoUpdate = false;
  sun.position.set(width * 0.5 - 75, 110, height * 0.5 - 75);
  scene.add(sun);
  scene.add(sun.target);

  const terrain = addTerrainMeshes(root, model.terrain, materials);
  addRoadMeshes(root, model, materials);
  addCurtainWalls(root, model, materials);
  const buildings = addBuildingMeshes(root, model, materials);
  const decor = addDecorMeshes(root, model, materials, initialTheme);
  const effects = addWorldEffects(root, model.terrain, materials);
  const focusPoints = new Map<string, THREE.Vector3>();

  for (const { building, level } of model.buildings) {
    if (!building.destination) continue;
    focusPoints.set(
      building.destination,
      new THREE.Vector3(
        building.x + building.w / 2,
        level * LEVEL_HEIGHT + 0.7,
        building.y + building.d / 2,
      ),
    );
  }

  mergeStaticMeshes(root);
  applyTheme(initialTheme);

  function applyTheme(theme: Theme): void {
    materials.setTheme(theme);
    decor.setTheme(theme);
    effects.setTheme(theme);
    scene.background = new THREE.Color(theme.colors.skyTop);
    scene.fog = new THREE.Fog(theme.colors.skyMid, 190, 310);
    ambient.color.set(theme.colors.skyLow);
    ambient.groundColor.set(theme.colors.grassDark);
    ambient.intensity = theme.keyLight.kind === 'moon'
      ? 0.7
      : theme.keyLight.kind === 'diffuse'
        ? 0.86
        : 1.05;
    sun.color.set(theme.keyLight.color);
    sun.intensity = theme.keyLight.kind === 'moon'
      ? 0.95
      : theme.keyLight.kind === 'diffuse'
        ? 1
        : theme.keyLight.intensity * 1.65;
    const direction = keyLightDirection(theme);
    sun.position.set(
      width / 2 + direction.x * 105,
      Math.max(12, direction.y * 105),
      height / 2 + direction.z * 105,
    );
    sun.target.position.set(width / 2, 0, height / 2);
    sun.shadow.needsUpdate = true;
  }

  return {
    scene,
    root,
    materials,
    pickTargets: buildings.pickTargets,
    rotors: buildings.rotors,
    focusPoints,
    update(time, theme) {
      terrain.water.position.y = Math.sin(time * 0.45) * 0.006;
      for (const rotor of buildings.rotors) rotor.rotation.z = time * 0.48;
      decor.update(time, theme);
      effects.update(time, theme);
    },
    setTheme: applyTheme,
  };
}
