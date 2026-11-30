import * as THREE from 'three';

export type PixelTextureKind = 'stone' | 'timber' | 'roof' | 'cobble' | 'vegetation' | 'earth';

const TEXTURE_SIZE = 8;
const LIGHT_LEVELS = [255, 246, 232, 214] as const;

function hash(x: number, y: number, salt: number): number {
  let value = Math.imul(x + salt * 31, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value ^= Math.imul(y + salt * 17, 0x119de1f3);
  return (value ^ (value >>> 16)) >>> 0;
}

function level(kind: PixelTextureKind, x: number, y: number): number {
  const noise = hash(x, y, kind.length) % 7;
  if (kind === 'stone') {
    const row = y % 6;
    const seam = row === 0 || (row === 5 && (Math.floor(x / 4) + Math.floor(y / 6)) % 2 === 0);
    const joint = (x + (Math.floor(y / 6) % 2) * 4) % 8 === 0;
    return seam || joint ? 3 : noise === 0 ? 1 : 0;
  }
  if (kind === 'timber') {
    return x % 6 === 0 ? 2 : y % 8 === 1 && noise < 3 ? 1 : noise === 0 ? 1 : 0;
  }
  if (kind === 'roof') {
    const row = y % 4;
    const offset = (Math.floor(y / 4) % 2) * 4;
    return row === 0 || (x + offset) % 8 === 0 ? 2 : noise < 2 ? 1 : 0;
  }
  if (kind === 'cobble') {
    const row = y % 5;
    const offset = (Math.floor(y / 5) % 2) * 4;
    const joint = row === 0 || (x + offset) % 8 === 0;
    return joint ? 3 : noise === 0 ? 1 : 0;
  }
  if (kind === 'vegetation') {
    const cluster = (x % 8 < 5 && y % 8 < 5) || (x % 8 >= 9 && y % 8 >= 8);
    return cluster ? (noise < 3 ? 1 : 0) : noise < 2 ? 2 : 3;
  }
  const patch = (x + y * 2) % 7 === 0;
  return patch ? 2 : noise < 2 ? 1 : 0;
}

export function createPixelTexturePixels(
  kind: PixelTextureKind,
  size = TEXTURE_SIZE,
): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const value = LIGHT_LEVELS[level(kind, x % TEXTURE_SIZE, y % TEXTURE_SIZE)]!;
      pixels[offset] = value;
      pixels[offset + 1] = value;
      pixels[offset + 2] = value;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

export function createPixelTexture(kind: PixelTextureKind): THREE.DataTexture {
  const texture = new THREE.DataTexture(
    createPixelTexturePixels(kind),
    TEXTURE_SIZE,
    TEXTURE_SIZE,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.name = `pixel-experiment-${kind}`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function pixelTextureKindForSwatch(swatch: string): PixelTextureKind | null {
  if (swatch.startsWith('edge:')) return 'stone';
  if (swatch.startsWith('road:')) {
    return swatch === 'road:main' || swatch === 'road:plaza' ? 'cobble' : 'earth';
  }
  if (swatch.startsWith('material:roof')) return 'roof';
  if (
    swatch === 'material:wallStone' ||
    swatch === 'material:wallBrick' ||
    swatch === 'material:wallWhite'
  ) return 'stone';
  if (swatch === 'material:wallTimber' || swatch === 'material:doorWood') return 'timber';
  if (swatch.startsWith('color:leaf') || swatch === 'color:grassLight') return 'vegetation';
  if (swatch === 'color:flowerWhite') return 'vegetation';
  return null;
}

export function addPlanarPixelUvs(geometry: THREE.BufferGeometry): void {
  if (geometry.getAttribute('uv')) return;
  const positions = geometry.getAttribute('position');
  if (!positions) return;
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const uvs = new Float32Array(positions.count * 2);

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const nx = Math.abs(normals.getX(index));
    const ny = Math.abs(normals.getY(index));
    const nz = Math.abs(normals.getZ(index));
    const offset = index * 2;
    if (ny >= nx && ny >= nz) {
      uvs[offset] = x * 0.25;
      uvs[offset + 1] = z * 0.25;
    } else if (nx >= nz) {
      uvs[offset] = z * 0.25;
      uvs[offset + 1] = y * 0.25;
    } else {
      uvs[offset] = x * 0.25;
      uvs[offset + 1] = y * 0.25;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export function addPixelLightingBands(material: THREE.MeshStandardMaterial): void {
  material.flatShading = true;
  material.roughness = 1;
  material.onBeforeCompile = (shader) => {
    const marker = '#include <lights_fragment_end>';
    if (!shader.fragmentShader.includes(marker)) {
      throw new Error('Three.js lighting chunk changed; pixel bands need an update.');
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      marker,
      `${marker}
      float pixelDiffuse = dot(
        reflectedLight.directDiffuse.rgb + reflectedLight.indirectDiffuse.rgb,
        vec3(0.2126, 0.7152, 0.0722)
      );
      float pixelBase = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
      float pixelLight = pixelDiffuse / pixelBase;
      float pixelBand = pixelLight < 0.28 ? 0.58 : pixelLight < 0.64 ? 0.82 : 1.0;
      float pixelScale = pixelBand / max(pixelLight, 0.04);
      reflectedLight.directDiffuse.rgb *= pixelScale;
      reflectedLight.indirectDiffuse.rgb *= pixelScale;`,
    );
  };
  material.customProgramCacheKey = () => 'mayns-pixel-experiment-light-bands-v1';
  material.needsUpdate = true;
}
