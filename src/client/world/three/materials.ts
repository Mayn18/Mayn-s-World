import * as THREE from 'three';
import { terrainPalette } from '../render/terrainPalette';
import type { Theme } from '../themes';

export interface MaterialOptions {
  roughness?: number;
  metalness?: number;
  opacity?: number;
  transparent?: boolean;
  emissive?: string;
  emissiveIntensity?: number;
}

export interface MaterialRegistry {
  get(swatch: string, options?: MaterialOptions): THREE.MeshStandardMaterial;
  setTheme(theme: Theme): void;
  dispose(): void;
}

function swatchColor(theme: Theme, swatch: string): string {
  if (swatch.startsWith('color:')) {
    const name = swatch.slice('color:'.length);
    const color = theme.colors[name as keyof Theme['colors']];
    if (color) return color;
  }
  if (swatch.startsWith('material:')) {
    const name = swatch.slice('material:'.length);
    const color = theme.materials[name as keyof Theme['materials']];
    if (color) return color;
  }
  const palette = terrainPalette(theme);
  if (swatch.startsWith('ground:')) {
    const level = Number(swatch.slice('ground:'.length));
    if (Number.isInteger(level) && palette.top[level]) return palette.top[level]!;
  }
  if (swatch.startsWith('water:')) {
    const shore = Number(swatch.slice('water:'.length));
    if (Number.isInteger(shore) && palette.water[shore]) return palette.water[shore]!;
  }
  if (swatch.startsWith('edge:')) {
    const [, kind, face] = swatch.split(':');
    const colors = palette.faces[kind as keyof typeof palette.faces];
    if (colors && (face === 'lit' || face === 'shade')) return colors[face];
  }
  if (swatch.startsWith('road:')) {
    const kind = swatch.slice('road:'.length);
    const color = palette.roads.surface[kind as keyof typeof palette.roads.surface];
    if (color) return color;
  }
  if (swatch === 'road-joint') return palette.roads.kerb;
  if (swatch === 'window') return theme.emissive.windowColor;
  if (swatch === 'lamp') return theme.emissive.lampColor;
  if (swatch === 'water-glint') return theme.water.reflection;
  throw new Error(`Unknown Three.js material swatch "${swatch}"`);
}

function emissiveColor(theme: Theme, key: string | undefined): string {
  if (key === 'window') return theme.emissive.windowColor;
  if (key === 'lamp') return theme.emissive.lampColor;
  if (key === 'accent') return theme.accent.color;
  return theme.colors.flowerWhite;
}

export function createMaterialRegistry(initialTheme: Theme): MaterialRegistry {
  const entries = new Map<
    string,
    { material: THREE.MeshStandardMaterial; swatch: string; options: MaterialOptions }
  >();
  let theme = initialTheme;

  const updateMaterial = (
    material: THREE.MeshStandardMaterial,
    swatch: string,
    options: MaterialOptions,
  ) => {
    material.color.set(swatchColor(theme, swatch));
    material.emissive.set(emissiveColor(theme, options.emissive));
    material.emissiveIntensity =
      options.emissiveIntensity ?? (options.emissive === 'window'
        ? theme.emissive.windowFraction * 1.8
        : options.emissive === 'lamp'
          ? theme.emissive.poolStrength * 2
          : 0);
    material.needsUpdate = true;
  };

  return {
    get(swatch, options = {}) {
      const key = `${swatch}:${JSON.stringify(options)}`;
      const existing = entries.get(key);
      if (existing) return existing.material;
      const material = new THREE.MeshStandardMaterial({
        color: swatchColor(theme, swatch),
        roughness: options.roughness ?? 0.82,
        metalness: options.metalness ?? 0,
        transparent: options.transparent ?? false,
        opacity: options.opacity ?? 1,
        side: THREE.DoubleSide,
        emissive: emissiveColor(theme, options.emissive),
        emissiveIntensity: options.emissiveIntensity ?? 0,
      });
      material.name = swatch;
      entries.set(key, { material, swatch, options: { ...options } });
      updateMaterial(material, swatch, options);
      return material;
    },
    setTheme(nextTheme) {
      theme = nextTheme;
      for (const { material, swatch, options } of entries.values()) {
        updateMaterial(material, swatch, options);
      }
    },
    dispose() {
      for (const { material } of entries.values()) material.dispose();
      entries.clear();
    },
  };
}
