import * as THREE from 'three';
import { hash2 } from '../buildings/random';
import type { Theme } from '../themes';
import type { TerrainModel } from '../terrain/model';
import type { MaterialRegistry } from './materials';
import { LEVEL_HEIGHT } from './geometry';

export interface WorldEffects {
  update(time: number, theme: Theme): void;
  setTheme(theme: Theme): void;
}

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
}

function createWeather(
  root: THREE.Group,
  model: TerrainModel,
  count: number,
  kind: 'rain' | 'snow' | 'glow',
): { points: THREE.Points; particles: WeatherParticle[] } {
  const { width, height } = model.terrain;
  const particles: WeatherParticle[] = Array.from({ length: count }, (_, index) => ({
    x: hash2(index, 3, 5) * width,
    y: 1 + hash2(index, 7, 11) * 8,
    z: hash2(index, 13, 17) * height,
    speed: 0.6 + hash2(index, 19, 23) * 1.8,
    phase: hash2(index, 29, 31) * Math.PI * 2,
  }));
  const positions = new Float32Array(count * 3);
  particles.forEach((particle, index) => {
    positions[index * 3] = particle.x;
    positions[index * 3 + 1] = particle.y;
    positions[index * 3 + 2] = particle.z;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    size: kind === 'rain' ? 0.07 : kind === 'snow' ? 0.09 : 0.12,
    transparent: true,
    opacity: kind === 'rain' ? 0.38 : kind === 'snow' ? 0.75 : 0.8,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  points.frustumCulled = false;
  points.userData.dynamic = true;
  root.add(points);
  return { points, particles };
}

export function addWorldEffects(
  root: THREE.Group,
  model: TerrainModel,
  materials: MaterialRegistry,
): WorldEffects {
  const { terrain } = model;
  const snowMaterial = materials.get('color:cloud', {
    opacity: 0,
    transparent: true,
    roughness: 0.95,
  });
  const snowTiles: { x: number; y: number; z: number; scale: number; rotation: number }[] = [];
  for (let y = 0; y < terrain.height; y += 1) {
    for (let x = 0; x < terrain.width; x += 1) {
      if (terrain.water[y]![x] || hash2(x, y, 917) > 0.13) continue;
      snowTiles.push({
        x: x + 0.5,
        y: model.surface[y]![x]! * LEVEL_HEIGHT + 0.014,
        z: y + 0.5,
        scale: 0.55 + hash2(x, y, 919) * 0.5,
        rotation: hash2(x, y, 923) * Math.PI,
      });
    }
  }
  const snow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.82, 0.62),
    snowMaterial,
    snowTiles.length,
  );
  const dummy = new THREE.Object3D();
  snowTiles.forEach((patch, index) => {
    dummy.position.set(patch.x, patch.y, patch.z);
    dummy.rotation.set(-Math.PI / 2, 0, patch.rotation);
    dummy.scale.set(patch.scale, patch.scale, patch.scale);
    dummy.updateMatrix();
    snow.setMatrixAt(index, dummy.matrix);
  });
  snow.instanceMatrix.needsUpdate = true;
  snow.receiveShadow = true;
  snow.visible = false;
  root.add(snow);

  const glintTiles: { x: number; y: number; z: number; phase: number }[] = [];
  for (let y = 0; y < terrain.height; y += 1) {
    for (let x = 0; x < terrain.width; x += 1) {
      if (terrain.water[y]![x] && hash2(x, y, 941) < 0.16) {
        glintTiles.push({
          x: x + 0.5,
          y: model.surface[y]![x]! * LEVEL_HEIGHT + 0.022,
          z: y + 0.5,
          phase: hash2(x, y, 947) * Math.PI * 2,
        });
      }
    }
  }
  const glints = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.36, 0.008, 0.025),
    materials.get('water-glint', { transparent: true, opacity: 0.12, roughness: 0.3 }),
    glintTiles.length,
  );
  glints.userData.dynamic = true;
  glints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(glints);

  const rain = createWeather(root, model, 420, 'rain');
  const snowfall = createWeather(root, model, 260, 'snow');
  const fireflies = createWeather(root, model, 84, 'glow');

  const setTheme = (theme: Theme) => {
    const rainy = theme.id === 'rainy-evening';
    const enchanted = theme.id === 'enchanted-forest';
    rain.points.visible = rainy;
    snowfall.points.visible = theme.surface.snowCover > 0;
    fireflies.points.visible = enchanted;
    snow.visible = theme.surface.snowCover > 0;
    snowMaterial.opacity = theme.surface.snowCover * 0.56;
    const waterMaterial = glints.material as THREE.MeshStandardMaterial;
    waterMaterial.opacity = theme.water.reflectionStrength * 0.42;
    waterMaterial.transparent = true;
    (rain.points.material as THREE.PointsMaterial).color.set(theme.colors.skyLow);
    (snowfall.points.material as THREE.PointsMaterial).color.set(theme.colors.cloud);
    (fireflies.points.material as THREE.PointsMaterial).color.set(theme.accent.color);
    (rain.points.material as THREE.PointsMaterial).opacity = rainy ? 0.42 : 0;
  };

  const animatePoints = (
    field: { points: THREE.Points; particles: WeatherParticle[] },
    time: number,
    kind: 'rain' | 'snow' | 'glow',
  ) => {
    const positions = field.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    field.particles.forEach((particle, index) => {
      if (kind === 'rain' || kind === 'snow') {
        particle.y -= particle.speed * (kind === 'rain' ? 0.018 : 0.006);
        if (particle.y < 0) particle.y = 5 + hash2(index, Math.floor(time), 953) * 6;
        const drift = kind === 'snow' ? Math.sin(time * 0.5 + particle.phase) * 0.12 : 0;
        positions.setXYZ(index, particle.x + drift, particle.y, particle.z + drift);
      } else {
        positions.setXYZ(
          index,
          particle.x,
          particle.y + Math.sin(time * 1.3 + particle.phase) * 0.18,
          particle.z + Math.cos(time + particle.phase) * 0.12,
        );
      }
    });
    positions.needsUpdate = true;
  };

  return {
    update(time, theme) {
      glintTiles.forEach((point, index) => {
        dummy.position.set(
          point.x + Math.sin(time * 0.32 + point.phase) * 0.18,
          point.y + Math.sin(time * 0.8 + point.phase) * 0.004,
          point.z,
        );
        dummy.rotation.set(0, 0, Math.sin(time * 0.4 + point.phase) * 0.12);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        glints.setMatrixAt(index, dummy.matrix);
      });
      glints.instanceMatrix.needsUpdate = true;
      if (theme.id === 'rainy-evening') animatePoints(rain, time, 'rain');
      if (theme.surface.snowCover > 0) animatePoints(snowfall, time, 'snow');
      if (theme.id === 'enchanted-forest') animatePoints(fireflies, time, 'glow');
    },
    setTheme,
  };
}
