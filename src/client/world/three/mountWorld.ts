import * as THREE from 'three';
import type { DestinationId } from '../../content/destinations';
import type { MotionSetting } from '../ambient/useAmbientMotion';
import type { Theme } from '../themes';
import { townWorld } from '../townModel';
import { createWorldScene } from './scene';
import { LEVEL_HEIGHT } from './geometry';

export interface WorldRendererStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  cpuFrameMs: number;
  averageCpuFrameMs: number;
  p95CpuFrameMs: number;
  frameSamples: number;
  heapBytes?: number;
}

export interface MountWorldOptions {
  theme: Theme;
  motion?: MotionSetting;
  reducedMotion?: boolean;
  onError?: (error: Error) => void;
}

export interface MountedWorld {
  dispose(): void;
  setTheme(theme: Theme): void;
  setMotion(enabled: boolean): void;
  focusDestination(id: DestinationId): void;
  onSelect(callback: (id: DestinationId) => void): () => void;
  getStats(): WorldRendererStats;
}

interface PointerState {
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const WORLD_MARGIN = 14;

function isMobile(): boolean {
  return window.matchMedia('(max-width: 720px)').matches ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
}

function createCamera(
  width: number,
  height: number,
  viewWidth: number,
  viewHeight: number,
): { camera: THREE.OrthographicCamera; target: THREE.Vector3; direction: THREE.Vector3 } {
  const aspect = viewWidth / Math.max(viewHeight, 1);
  const horizontal = Math.SQRT1_2 * (width + height);
  const maxLevel = Math.max(...townWorld.terrain.terrain.levels.flat());
  const vertical = Math.sin(Math.PI / 6) * horizontal +
    maxLevel * LEVEL_HEIGHT * Math.cos(Math.PI / 6) + 2;
  const frustumHeight = Math.max(vertical, horizontal / aspect) * 1.08;
  const camera = new THREE.OrthographicCamera(
    -frustumHeight * aspect / 2,
    frustumHeight * aspect / 2,
    frustumHeight / 2,
    -frustumHeight / 2,
    0.1,
    420,
  );
  const target = new THREE.Vector3(width / 2, 1.3, height / 2);
  const elevation = Math.PI / 6;
  const direction = new THREE.Vector3(
    Math.cos(elevation) / Math.SQRT2,
    Math.sin(elevation),
    Math.cos(elevation) / Math.SQRT2,
  ).normalize();
  camera.position.copy(target).addScaledVector(direction, 190);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  return { camera, target, direction };
}

function pointerOnTargetPlane(
  raycaster: THREE.Raycaster,
  camera: THREE.Camera,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  targetY: number,
): THREE.Vector3 | null {
  const rect = canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  return raycaster.ray.intersectPlane(
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -targetY),
    new THREE.Vector3(),
  );
}

function clampTarget(target: THREE.Vector3, width: number, height: number): void {
  target.x = THREE.MathUtils.clamp(target.x, -WORLD_MARGIN, width + WORLD_MARGIN);
  target.z = THREE.MathUtils.clamp(target.z, -WORLD_MARGIN, height + WORLD_MARGIN);
}

function disposeWorldResources(world: ReturnType<typeof createWorldScene>): void {
  world.root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      const usedMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of usedMaterials) {
        if (!material.name) material.dispose();
      }
    }
  });
  world.materials.dispose();
}

export function mountWorld(
  canvas: HTMLCanvasElement,
  options: MountWorldOptions,
): MountedWorld {
  const world = createWorldScene(options.theme);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch (error) {
    disposeWorldResources(world);
    throw error;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.info.autoReset = true;

  const viewport = canvas.parentElement ?? canvas;
  const initialWidth = Math.max(1, viewport.clientWidth);
  const initialHeight = Math.max(1, viewport.clientHeight);
  const { width, height } = townWorld.terrain.terrain;
  const { camera, target, direction } = createCamera(
    width,
    height,
    initialWidth,
    initialHeight,
  );
  const raycaster = new THREE.Raycaster();
  const selectListeners = new Set<(id: DestinationId) => void>();
  const pointers = new Map<number, PointerState>();
  const lastTouchDistance = { value: 0 };
  let theme = options.theme;
  let motion = options.motion === 'on' && !options.reducedMotion;
  let animationFrame: number | null = null;
  let lastTime = 0;
  let cpuFrameMs = 0;
  const frameTimes: number[] = [];
  let disposed = false;
  let contextLost = false;

  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    'Isometric miniature medieval town. Pan and zoom to explore; use the destination list to navigate.',
  );
  canvas.style.touchAction = 'none';

  const render = (timeMs: number) => {
    if (disposed || contextLost) return;
    const time = timeMs / 1000;
    const start = performance.now();
    world.update(time, theme);
    renderer.render(world.scene, camera);
    cpuFrameMs = performance.now() - start;
    frameTimes.push(cpuFrameMs);
    if (frameTimes.length > 120) frameTimes.shift();
    if (import.meta.env.DEV) {
      canvas.dataset.worldDrawCalls = String(renderer.info.render.calls);
      canvas.dataset.worldTriangles = String(renderer.info.render.triangles);
      canvas.dataset.worldCpuFrameMs = cpuFrameMs.toFixed(2);
      canvas.dataset.worldGeometries = String(renderer.info.memory.geometries);
      canvas.dataset.worldTextures = String(renderer.info.memory.textures);
      const memory = (performance as Performance & {
        memory?: { usedJSHeapSize?: number };
      }).memory;
      if (memory?.usedJSHeapSize !== undefined) {
        canvas.dataset.worldHeapBytes = String(memory.usedJSHeapSize);
      }
    }
  };

  const scheduleRender = () => {
    if (disposed || contextLost || document.hidden || animationFrame !== null) return;
    animationFrame = requestAnimationFrame((time) => {
      animationFrame = null;
      render(time);
      if (motion && !document.hidden) scheduleRender();
    });
  };

  const renderOnDemand = () => {
    if (motion || document.hidden) return;
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame((time) => {
      animationFrame = null;
      render(time);
    });
  };

  const updateRendererSize = () => {
    const box = viewport.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(box.width));
    const nextHeight = Math.max(1, Math.round(box.height));
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile() ? 1.35 : 1.8);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(nextWidth, nextHeight, false);

    const aspect = nextWidth / nextHeight;
    const horizontal = Math.SQRT1_2 * (width + height);
    const maxLevel = Math.max(...townWorld.terrain.terrain.levels.flat());
    const vertical = Math.sin(Math.PI / 6) * horizontal +
      maxLevel * LEVEL_HEIGHT * Math.cos(Math.PI / 6) + 2;
    const frustumHeight = Math.max(vertical, horizontal / aspect) * 1.08;
    camera.left = -frustumHeight * aspect / 2;
    camera.right = frustumHeight * aspect / 2;
    camera.top = frustumHeight / 2;
    camera.bottom = -frustumHeight / 2;
    camera.updateProjectionMatrix();
    renderOnDemand();
  };

  const resizeObserver = new ResizeObserver(updateRendererSize);
  resizeObserver.observe(viewport);
  window.addEventListener('resize', updateRendererSize);

  const pickAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(world.pickTargets, false)[0];
    const id = hit?.object.userData.destinationId as DestinationId | undefined;
    if (id) for (const listener of selectListeners) listener(id);
  };

  const moveCameraByPixels = (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
  ) => {
    const before = pointerOnTargetPlane(raycaster, camera, canvas, fromX, fromY, target.y);
    const after = pointerOnTargetPlane(raycaster, camera, canvas, toX, toY, target.y);
    if (!before || !after) return;
    target.add(before.sub(after));
    clampTarget(target, width, height);
    camera.position.copy(target).addScaledVector(direction, 190);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    renderOnDemand();
  };

  const changeZoomAt = (clientX: number, clientY: number, factor: number) => {
    const before = pointerOnTargetPlane(raycaster, camera, canvas, clientX, clientY, target.y);
    camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    camera.updateProjectionMatrix();
    const after = pointerOnTargetPlane(raycaster, camera, canvas, clientX, clientY, target.y);
    if (before && after) {
      target.add(before.sub(after));
      clampTarget(target, width, height);
      camera.position.copy(target).addScaledVector(direction, 190);
      camera.lookAt(target);
    }
    renderOnDemand();
  };

  const pointerDown = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    });
    if (pointers.size === 2) {
      const [first, second] = [...pointers.values()];
      lastTouchDistance.value = Math.hypot(first!.x - second!.x, first!.y - second!.y);
    }
  };

  const pointerMove = (event: PointerEvent) => {
    const state = pointers.get(event.pointerId);
    if (!state) return;
    const previousX = state.x;
    const previousY = state.y;
    if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) > 4) {
      state.moved = true;
    }
    state.x = event.clientX;
    state.y = event.clientY;

    if (pointers.size === 1 && state.moved) {
      moveCameraByPixels(previousX, previousY, event.clientX, event.clientY);
    } else if (pointers.size === 2) {
      const [first, second] = [...pointers.values()];
      const nextDistance = Math.hypot(first!.x - second!.x, first!.y - second!.y);
      if (lastTouchDistance.value > 0 && nextDistance > 0) {
        const midX = (first!.x + second!.x) / 2;
        const midY = (first!.y + second!.y) / 2;
        changeZoomAt(midX, midY, nextDistance / lastTouchDistance.value);
      }
      lastTouchDistance.value = nextDistance;
    }
  };

  const pointerUp = (event: PointerEvent) => {
    const state = pointers.get(event.pointerId);
    if (state && !state.moved && pointers.size === 1) {
      pickAt(event.clientX, event.clientY);
    }
    pointers.delete(event.pointerId);
    lastTouchDistance.value = 0;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  const pointerCancel = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    lastTouchDistance.value = 0;
  };

  const wheel = (event: WheelEvent) => {
    event.preventDefault();
    const delta = THREE.MathUtils.clamp(event.deltaY, -160, 160);
    changeZoomAt(event.clientX, event.clientY, Math.exp(-delta * 0.001));
  };

  const visibilityChanged = () => {
    if (document.hidden) {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      animationFrame = null;
    } else if (motion) {
      scheduleRender();
    } else {
      renderOnDemand();
    }
  };

  const contextLostHandler = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    options.onError?.(new Error('The WebGL context was lost. Reload the page to restore the 3D world.'));
  };

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerCancel);
  canvas.addEventListener('lostpointercapture', pointerCancel);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('webglcontextlost', contextLostHandler);
  document.addEventListener('visibilitychange', visibilityChanged);

  updateRendererSize();
  if (motion) scheduleRender();
  else renderOnDemand();

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateRendererSize);
      document.removeEventListener('visibilitychange', visibilityChanged);
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerCancel);
      canvas.removeEventListener('lostpointercapture', pointerCancel);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('webglcontextlost', contextLostHandler);
      disposeWorldResources(world);
      renderer.dispose();
      selectListeners.clear();
    },
    setTheme(nextTheme) {
      theme = nextTheme;
      world.setTheme(theme);
      renderOnDemand();
    },
    setMotion(enabled) {
      motion = enabled;
      if (motion) {
        scheduleRender();
      } else {
        if (animationFrame !== null) cancelAnimationFrame(animationFrame);
        animationFrame = null;
        renderOnDemand();
      }
    },
    focusDestination(id) {
      const point = world.focusPoints.get(id);
      if (!point) throw new Error(`No Three.js destination anchor exists for "${id}"`);
      target.copy(point);
      clampTarget(target, width, height);
      camera.zoom = Math.max(camera.zoom, 2.2);
      camera.position.copy(target).addScaledVector(direction, 190);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      renderOnDemand();
    },
    onSelect(callback) {
      selectListeners.add(callback);
      return () => selectListeners.delete(callback);
    },
    getStats() {
      const memory = (performance as Performance & {
        memory?: { usedJSHeapSize?: number };
      }).memory;
      const sortedFrameTimes = [...frameTimes].sort((a, b) => a - b);
      const averageCpuFrameMs = frameTimes.length
        ? frameTimes.reduce((sum, duration) => sum + duration, 0) / frameTimes.length
        : 0;
      const p95Index = Math.max(0, Math.ceil(sortedFrameTimes.length * 0.95) - 1);
      const stats: WorldRendererStats = {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        cpuFrameMs,
        averageCpuFrameMs,
        p95CpuFrameMs: sortedFrameTimes[p95Index] ?? 0,
        frameSamples: frameTimes.length,
      };
      if (memory?.usedJSHeapSize !== undefined) stats.heapBytes = memory.usedJSHeapSize;
      return stats;
    },
  };
}
