import { useCallback, useEffect, useState, useSyncExternalStore, type ComponentType } from 'react';
import { TownCanvas } from '../world/TownCanvas';
import type { ThreeWorldProps } from '../world/ThreeWorld';
import {
  getActiveTheme,
  subscribeActiveTheme,
} from '../world/activeTheme';
import { ThemeSelector } from '../components/ThemeSelector';
import { MotionToggle } from '../components/MotionToggle';
import { useAmbientMotion } from '../world/ambient/useAmbientMotion';
import { DestinationIndex } from '../components/navigation/DestinationIndex';
import { DestinationPanel } from '../components/navigation/DestinationPanel';
import { useSelectedDestination } from '../components/navigation/useSelectedDestination';
import { rendererModeFromSearch } from '../world/rendererMode';
import type { DestinationId } from '../content/destinations';
import { PersonalSite } from './PersonalSite';
import { isWorldRoute } from './route';

export function App() {
  return isWorldRoute(window.location.pathname)
    ? <WorldExperience />
    : <PersonalSite />;
}

function WorldExperience() {
  const ambientMotion = useAmbientMotion();
  const selectedDestination = useSelectedDestination();
  const theme = useSyncExternalStore(
    subscribeActiveTheme,
    getActiveTheme,
    getActiveTheme,
  );
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [rendererError, setRendererError] = useState<string | null>(null);
  const [ThreeWorldComponent, setThreeWorldComponent] =
    useState<ComponentType<ThreeWorldProps> | null>(null);
  const [PixelExperimentComponent, setPixelExperimentComponent] =
    useState<ComponentType | null>(null);
  const threeRequested = rendererModeFromSearch(window.location.search) === 'three';
  const pixelExperimentRequested =
    new URLSearchParams(window.location.search).get('renderer') === 'pixel-experiment';
  const [pixelExperimentError, setPixelExperimentError] = useState<string | null>(null);
  const showThree = threeRequested && rendererError === null && ThreeWorldComponent !== null;

  const handleSelect = useCallback((id: DestinationId) => {
    window.location.hash = id;
  }, []);
  const handleRendererError = useCallback((error: Error) => {
    console.error('Falling back to the Canvas renderer.', error);
    setRendererError(error.message);
  }, []);

  useEffect(() => {
    if (!threeRequested || ThreeWorldComponent) return;
    let active = true;
    void import('../world/ThreeWorld')
      .then(({ ThreeWorld }) => {
        if (active) setThreeWorldComponent(() => ThreeWorld);
      })
      .catch((error: unknown) => {
        if (!active) return;
        handleRendererError(
          error instanceof Error
            ? error
            : new Error('The Three.js renderer could not be loaded.'),
        );
      });
    return () => {
      active = false;
    };
  }, [threeRequested, ThreeWorldComponent, handleRendererError]);

  useEffect(() => {
    if (!pixelExperimentRequested || PixelExperimentComponent || pixelExperimentError) return;
    let active = true;
    void import('../world/three/pixelExperiment/PixelTreatmentExperiment')
      .then(({ PixelTreatmentExperiment }) => {
        if (active) setPixelExperimentComponent(() => PixelTreatmentExperiment);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        const error = reason instanceof Error
          ? reason
          : new Error('The pixel-treatment experiment could not be loaded.');
        console.error('Pixel-treatment experiment failed to load.', error);
        setPixelExperimentError(error.message);
      });
    return () => {
      active = false;
    };
  }, [pixelExperimentRequested, PixelExperimentComponent, pixelExperimentError]);

  if (pixelExperimentRequested) {
    if (pixelExperimentError) {
      return (
        <main className="world-viewport">
          <p className="world-renderer-alert" role="alert">
            The pixel-treatment experiment failed: {pixelExperimentError}
          </p>
        </main>
      );
    }
    if (!PixelExperimentComponent) {
      return (
        <main className="world-viewport">
          <p className="world-loading" role="status">Loading the visual-treatment experiment...</p>
        </main>
      );
    }
    return <PixelExperimentComponent />;
  }

  return (
    <main
      className="world-viewport"
      data-renderer={threeRequested && rendererError === null ? 'three' : 'canvas'}
    >
      <h1 className="sr-only">Mayn&apos;s World</h1>
      {showThree ? (
        <ThreeWorldComponent
          theme={theme}
          motion={ambientMotion.motion}
          reducedMotion={ambientMotion.lockedByDevice}
          selectedDestination={selectedDestination}
          onSelect={handleSelect}
          onError={handleRendererError}
        />
      ) : threeRequested && rendererError === null ? (
        <p className="world-loading" role="status">Loading the Three.js town...</p>
      ) : (
        <TownCanvas
          theme={theme}
          motion={ambientMotion.motion}
          reducedMotion={ambientMotion.lockedByDevice}
        />
      )}
      <ThemeSelector currentThemeId={theme.id} />
      <MotionToggle {...ambientMotion} />
      <div className="world-destination-tools">
        <button
          type="button"
          className="pixel-button pixel-button-quiet"
          aria-expanded={destinationsOpen}
          aria-controls="world-destination-index"
          onClick={() => setDestinationsOpen((open) => !open)}
        >
          Destinations
        </button>
        {destinationsOpen && (
          <div id="world-destination-index" className="world-destination-index">
            <DestinationIndex selected={selectedDestination} />
          </div>
        )}
      </div>
      {selectedDestination && (
        <div className="world-destination-panel">
          <DestinationPanel id={selectedDestination} />
        </div>
      )}
      {rendererError && (
        <p className="world-renderer-alert" role="alert">
          The Three.js renderer failed: {rendererError} The Canvas world is shown instead.
        </p>
      )}
    </main>
  );
}
