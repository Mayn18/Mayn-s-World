import { useEffect, useRef } from 'react';
import type { DestinationId } from '../content/destinations';
import type { MotionSetting } from './ambient/useAmbientMotion';
import type { Theme } from './themes';
import { mountWorld, type MountedWorld } from './three/mountWorld';

export interface ThreeWorldProps {
  theme: Theme;
  motion: MotionSetting;
  reducedMotion: boolean;
  selectedDestination: DestinationId | null;
  onSelect: (id: DestinationId) => void;
  onError: (error: Error) => void;
}

export function ThreeWorld({
  theme,
  motion,
  reducedMotion,
  selectedDestination,
  onSelect,
  onError,
}: ThreeWorldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<MountedWorld | null>(null);
  const onSelectRef = useRef(onSelect);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const world = mountWorld(canvas, {
        theme,
        motion,
        reducedMotion,
        onError: (error) => onErrorRef.current(error),
      });
      worldRef.current = world;
      const unsubscribe = world.onSelect((id) => onSelectRef.current(id));
      return () => {
        unsubscribe();
        world.dispose();
        if (worldRef.current === world) worldRef.current = null;
      };
    } catch (error) {
      const reason = error instanceof Error
        ? error
        : new Error('The Three.js world could not be initialized.');
      console.error('Three.js world initialization failed.', reason);
      onErrorRef.current(reason);
    }
  }, []);

  useEffect(() => {
    worldRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    worldRef.current?.setMotion(motion === 'on' && !reducedMotion);
  }, [motion, reducedMotion]);

  useEffect(() => {
    if (selectedDestination) {
      worldRef.current?.focusDestination(selectedDestination);
    }
  }, [selectedDestination]);

  return (
    <div className="world-box">
      <canvas ref={canvasRef} className="world-canvas world-three-canvas" />
    </div>
  );
}
