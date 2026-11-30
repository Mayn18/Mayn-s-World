import * as THREE from 'three';
import type { Theme } from '../../themes';
import { townWorld } from '../../townModel';
import { LEVEL_HEIGHT } from '../geometry';
import {
  createShowcaseScene,
  type ExperimentView,
  type ShowcaseScene,
} from './showcaseScene';

const INITIAL_FRUSTUM_HEIGHT = 23;
const CLOSEUP_CAMERA_DISTANCE = 42;
const FULL_TOWN_CAMERA_DISTANCE = 190;
const WORLD_MARGIN = 8;
const MAX_FRAME_SAMPLES = 32;

export type ExperimentTreatment = 'standard' | 'pixel';

export interface PixelExperimentStats {
  sceneBuildMs: number;
  shaderCompileMs: number;
  geometryBytes: number;
  geometries: number;
  textures: number;
  programs: number;
  drawCalls: number;
  triangles: number;
  bufferWidth: number;
  bufferHeight: number;
  cpuRenderP95Ms: number;
  cpuRenderSamples: number;
}

export interface ExperimentStats {
  standard: PixelExperimentStats | null;
  pixel: PixelExperimentStats | null;
}

export interface MountedPixelExperiment {
  setTheme(theme: Theme): void;
  setTreatment(treatment: ExperimentTreatment): void;
  setView(view: ExperimentView): void;
  dispose(): void;
  getStats(): ExperimentStats;
}

interface PointerPosition {
  x: number;
  y: number;
}

interface ExperimentCallbacks {
  onReady?(): void;
  onStats?(stats: ExperimentStats): void;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error('The pixel-style experiment failed.');
}

function pixelBlockSize(view: ExperimentView): number {
  return view === 'full-town' ? 2 : 3;
}

export function getPixelBufferSize(
  cssWidth: number,
  cssHeight: number,
  view: ExperimentView,
): { width: number; height: number } {
  const blockSize = pixelBlockSize(view);
  return {
    width: Math.max(1, Math.ceil(cssWidth / blockSize)),
    height: Math.max(1, Math.ceil(cssHeight / blockSize)),
  };
}

export function snapTargetToPixelGrid(
  target: THREE.Vector3,
  camera: THREE.Camera,
  worldUnitsPerPixel: number,
): void {
  if (!Number.isFinite(worldUnitsPerPixel) || worldUnitsPerPixel <= 0) return;

  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const screenX = target.dot(right);
  const screenY = target.dot(up);
  const snappedX = Math.round(screenX / worldUnitsPerPixel) * worldUnitsPerPixel;
  const snappedY = Math.round(screenY / worldUnitsPerPixel) * worldUnitsPerPixel;
  const deltaX = snappedX - screenX;
  const deltaY = snappedY - screenY;
  const determinant = right.x * up.z - right.z * up.x;
  if (Math.abs(determinant) < 1e-8) return;

  target.x += (deltaX * up.z - right.z * deltaY) / determinant;
  target.z += (right.x * deltaY - deltaX * up.x) / determinant;
}

function geometryByteSize(scene: THREE.Scene): number {
  const geometries = new Set<THREE.BufferGeometry>();
  scene.traverse((object) => {
    if (
      object instanceof THREE.Mesh ||
      object instanceof THREE.LineSegments ||
      object instanceof THREE.Points
    ) {
      geometries.add(object.geometry);
    }
  });

  let bytes = 0;
  for (const geometry of geometries) {
    for (const attribute of Object.values(geometry.attributes)) {
      const array = attribute instanceof THREE.InterleavedBufferAttribute
        ? attribute.data.array
        : attribute.array;
      bytes += array.byteLength;
    }
    if (geometry.index) bytes += geometry.index.array.byteLength;
  }
  return bytes;
}

function percentile95(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

export function mountPixelExperiment(
  canvas: HTMLCanvasElement,
  initialTheme: Theme,
  onError: (error: Error) => void,
  initialView: ExperimentView = 'full-town',
  initialTreatment: ExperimentTreatment = 'standard',
  callbacks: ExperimentCallbacks = {},
): MountedPixelExperiment {
  let theme = initialTheme;
  let activeTreatment = initialTreatment;
  let activeView = initialView;
  let world: ShowcaseScene | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let disposed = false;
  let worldReady = false;
  let worldGeneration = 0;
  let frame = 0;
  let rebuildTimer = 0;
  let readyAfterRender = false;
  let renderCount = 0;
  let cameraDistance = initialView === 'full-town'
    ? FULL_TOWN_CAMERA_DISTANCE
    : CLOSEUP_CAMERA_DISTANCE;
  const pointers = new Map<number, PointerPosition>();
  const lastTouchDistance = { value: 0 };
  const target = initialView === 'full-town'
    ? new THREE.Vector3(townWorld.terrain.terrain.width / 2, 1.3, townWorld.terrain.terrain.height / 2)
    : new THREE.Vector3(17, 2.5, 26);
  const direction = new THREE.Vector3(
    Math.cos(Math.PI / 6) / Math.SQRT2,
    Math.sin(Math.PI / 6),
    Math.cos(Math.PI / 6) / Math.SQRT2,
  ).normalize();
  const camera = new THREE.OrthographicCamera(-12, 12, 9, -9, 0.1, 150);
  camera.position.copy(target).addScaledVector(direction, cameraDistance);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const stats: ExperimentStats = { standard: null, pixel: null };
  const frameSamples: number[] = [];

  const getStats = (): ExperimentStats => ({
    standard: stats.standard ? { ...stats.standard } : null,
    pixel: stats.pixel ? { ...stats.pixel } : null,
  });

  const currentStats = (): PixelExperimentStats | null =>
    activeTreatment === 'standard' ? stats.standard : stats.pixel;

  const compileWorld = (scene: ShowcaseScene) => {
    const activeRenderer = renderer;
    if (!activeRenderer) return;
    const generation = ++worldGeneration;
    const compileStart = performance.now();
    void activeRenderer.compileAsync(scene.scene, camera).then(() => {
      if (disposed || generation !== worldGeneration || world !== scene) return;
      const activeStats = currentStats();
      if (activeStats) {
        activeStats.shaderCompileMs = performance.now() - compileStart;
      }
      activeRenderer.info.reset();
      worldReady = true;
      callbacks.onStats?.(getStats());
      requestRender();
    }).catch((error: unknown) => {
      if (disposed || generation !== worldGeneration || world !== scene) return;
      onError(toError(error));
      readyAfterRender = false;
      callbacks.onReady?.();
    });
  };

  const updateStats = (cpuRenderMs: number) => {
    const activeStats = currentStats();
    if (!activeStats || !renderer) return;
    frameSamples.push(cpuRenderMs);
    if (frameSamples.length > MAX_FRAME_SAMPLES) frameSamples.shift();
    activeStats.cpuRenderP95Ms = percentile95(frameSamples);
    activeStats.drawCalls = renderer.info.render.calls;
    activeStats.triangles = renderer.info.render.triangles;
    activeStats.bufferWidth = canvas.width;
    activeStats.bufferHeight = canvas.height;
    activeStats.geometries = renderer.info.memory.geometries;
    activeStats.textures = renderer.info.memory.textures;
    activeStats.programs = renderer.info.programs?.length ?? 0;
    activeStats.cpuRenderSamples = frameSamples.length;
    canvas.dataset.experimentTreatment = activeTreatment;
    canvas.dataset.experimentDrawCalls = String(activeStats.drawCalls);
    canvas.dataset.experimentTriangles = String(activeStats.triangles);
    canvas.dataset.experimentBuffer = `${activeStats.bufferWidth}x${activeStats.bufferHeight}`;
    canvas.dataset.experimentCpuP95Ms = activeStats.cpuRenderP95Ms.toFixed(2);
    if (renderCount === 0 || renderCount % 8 === 0) callbacks.onStats?.(getStats());
    renderCount += 1;
  };

  const render = () => {
    frame = 0;
    if (disposed || !worldReady || !renderer || !world) return;
    try {
      const start = performance.now();
      renderer.render(world.scene, camera);
      updateStats(performance.now() - start);
      if (readyAfterRender) {
        readyAfterRender = false;
        callbacks.onReady?.();
      }
    } catch (error) {
      onError(toError(error));
      if (readyAfterRender) {
        readyAfterRender = false;
        callbacks.onReady?.();
      }
    }
  };

  const requestRender = () => {
    if (disposed || !worldReady || frame !== 0 || !world) return;
    frame = requestAnimationFrame(render);
  };

  const targetBufferSize = () => {
    const box = canvas.getBoundingClientRect();
    return activeTreatment === 'pixel'
      ? getPixelBufferSize(box.width, box.height, activeView)
      : { width: Math.max(1, Math.round(box.width)), height: Math.max(1, Math.round(box.height)) };
  };

  const alignCamera = () => {
    camera.position.copy(target).addScaledVector(direction, cameraDistance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    if (activeTreatment === 'pixel') {
      const bufferHeight = targetBufferSize().height;
      const worldUnitsPerPixel =
        (camera.top - camera.bottom) / (camera.zoom * bufferHeight);
      snapTargetToPixelGrid(target, camera, worldUnitsPerPixel);
      target.x = THREE.MathUtils.clamp(
        target.x,
        -WORLD_MARGIN,
        townWorld.terrain.terrain.width + WORLD_MARGIN,
      );
      target.z = THREE.MathUtils.clamp(
        target.z,
        -WORLD_MARGIN,
        townWorld.terrain.terrain.height + WORLD_MARGIN,
      );
      camera.position.copy(target).addScaledVector(direction, cameraDistance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
    }
  };

  const resize = () => {
    if (!renderer) return;
    const box = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width));
    const height = Math.max(1, Math.round(box.height));
    if (activeTreatment === 'pixel') {
      const buffer = getPixelBufferSize(width, height, activeView);
      renderer.setPixelRatio(1);
      renderer.setSize(buffer.width, buffer.height, false);
      canvas.style.imageRendering = 'pixelated';
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      canvas.style.imageRendering = 'auto';
    }

    const aspect = width / height;
    let frustumHeight = INITIAL_FRUSTUM_HEIGHT;
    if (activeView === 'full-town') {
      const worldWidth = townWorld.terrain.terrain.width;
      const worldHeight = townWorld.terrain.terrain.height;
      const horizontal = Math.SQRT1_2 * (worldWidth + worldHeight);
      const maxLevel = Math.max(...townWorld.terrain.terrain.levels.flat());
      const vertical = Math.sin(Math.PI / 6) * horizontal +
        maxLevel * LEVEL_HEIGHT * Math.cos(Math.PI / 6) + 2;
      frustumHeight = Math.max(vertical, horizontal / aspect) * 1.08;
    }
    camera.left = -frustumHeight * aspect / 2;
    camera.right = frustumHeight * aspect / 2;
    camera.top = frustumHeight / 2;
    camera.bottom = -frustumHeight / 2;
    camera.far = activeView === 'full-town' ? 420 : 150;
    camera.updateProjectionMatrix();
    alignCamera();
    requestRender();
  };

  const intersectAt = (clientX: number, clientY: number): THREE.Vector3 | null => {
    const rect = canvas.getBoundingClientRect();
    const point = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(point, camera);
    return raycaster.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -target.y),
      new THREE.Vector3(),
    );
  };

  const moveCameraByPixels = (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
  ) => {
    const before = intersectAt(fromX, fromY);
    const after = intersectAt(toX, toY);
    if (!before || !after) return;
    target.add(before.sub(after));
    target.x = THREE.MathUtils.clamp(
      target.x,
      -WORLD_MARGIN,
      townWorld.terrain.terrain.width + WORLD_MARGIN,
    );
    target.z = THREE.MathUtils.clamp(
      target.z,
      -WORLD_MARGIN,
      townWorld.terrain.terrain.height + WORLD_MARGIN,
    );
    alignCamera();
    requestRender();
  };

  const listeners: (() => void)[] = [];
  const attachControls = () => {
    canvas.style.touchAction = 'none';
    const pointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [first, second] = [...pointers.values()];
        lastTouchDistance.value = Math.hypot(first!.x - second!.x, first!.y - second!.y);
      }
    };
    const pointerMove = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const current = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, current);
      if (pointers.size === 1) {
        moveCameraByPixels(previous.x, previous.y, current.x, current.y);
      } else if (pointers.size === 2) {
        const [first, second] = [...pointers.values()];
        const distance = Math.hypot(first!.x - second!.x, first!.y - second!.y);
        if (lastTouchDistance.value > 0 && distance > 0) {
          camera.zoom = THREE.MathUtils.clamp(
            camera.zoom * distance / lastTouchDistance.value,
            0.75,
            3.2,
          );
          camera.updateProjectionMatrix();
          alignCamera();
          requestRender();
        }
        lastTouchDistance.value = distance;
      }
    };
    const pointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      lastTouchDistance.value = 0;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      camera.zoom = THREE.MathUtils.clamp(
        camera.zoom * Math.exp(-event.deltaY * 0.001),
        0.75,
        3.2,
      );
      camera.updateProjectionMatrix();
      alignCamera();
      requestRender();
    };

    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    canvas.addEventListener('wheel', wheel, { passive: false });
    listeners.push(() => {
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('wheel', wheel);
    });
  };

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'low-power',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.info.autoReset = true;

    const buildStart = performance.now();
    world = createShowcaseScene(theme, activeTreatment === 'pixel', activeView);
    stats[activeTreatment] = {
      sceneBuildMs: performance.now() - buildStart,
      shaderCompileMs: 0,
      geometryBytes: geometryByteSize(world.scene),
      geometries: 0,
      textures: 0,
      programs: 0,
      drawCalls: 0,
      triangles: 0,
      bufferWidth: 0,
      bufferHeight: 0,
      cpuRenderP95Ms: 0,
      cpuRenderSamples: 0,
    };
  } catch (error) {
    renderer?.dispose();
    world?.dispose();
    throw error;
  }

  if (!renderer) throw new Error('The experiment renderer could not be created.');
  attachControls();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement ?? canvas);
  window.addEventListener('resize', resize);
  readyAfterRender = true;
  resize();
  if (world) compileWorld(world);

  const rebuildWorld = () => {
    if (rebuildTimer !== 0) window.clearTimeout(rebuildTimer);
    worldGeneration += 1;
    worldReady = false;
    world?.dispose();
    world = null;
    renderer?.clear();
    frameSamples.length = 0;
    renderCount = 0;
    readyAfterRender = true;
    resize();
    rebuildTimer = window.setTimeout(() => {
      rebuildTimer = 0;
      if (disposed) return;
      try {
        const buildStart = performance.now();
        const nextWorld = createShowcaseScene(
          theme,
          activeTreatment === 'pixel',
          activeView,
        );
        world = nextWorld;
        stats[activeTreatment] = {
          sceneBuildMs: performance.now() - buildStart,
          shaderCompileMs: 0,
          geometryBytes: geometryByteSize(nextWorld.scene),
          geometries: 0,
          textures: 0,
          programs: 0,
          drawCalls: 0,
          triangles: 0,
          bufferWidth: 0,
          bufferHeight: 0,
          cpuRenderP95Ms: 0,
          cpuRenderSamples: 0,
        };
        compileWorld(nextWorld);
      } catch (error) {
        onError(toError(error));
        readyAfterRender = false;
        callbacks.onReady?.();
      }
    }, 0);
  };

  return {
    setTheme(nextTheme) {
      theme = nextTheme;
      world?.setTheme(theme);
      requestRender();
    },
    setTreatment(nextTreatment) {
      if (disposed || nextTreatment === activeTreatment) return;
      activeTreatment = nextTreatment;
      resize();
      rebuildWorld();
    },
    setView(nextView) {
      if (disposed || nextView === activeView) return;
      activeView = nextView;
      cameraDistance = nextView === 'full-town'
        ? FULL_TOWN_CAMERA_DISTANCE
        : CLOSEUP_CAMERA_DISTANCE;
      target.set(
        nextView === 'full-town' ? townWorld.terrain.terrain.width / 2 : 17,
        nextView === 'full-town' ? 1.3 : 2.5,
        nextView === 'full-town' ? townWorld.terrain.terrain.height / 2 : 26,
      );
      camera.zoom = 1;
      resize();
      rebuildWorld();
    },
    getStats,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame !== 0) cancelAnimationFrame(frame);
      if (rebuildTimer !== 0) window.clearTimeout(rebuildTimer);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      for (const removeListeners of listeners) removeListeners();
      world?.dispose();
      renderer?.dispose();
      world = null;
      renderer = null;
    },
  };
}
