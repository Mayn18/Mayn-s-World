import { useEffect, useRef, useState } from 'react';
import type { Theme, ThemeId } from '../../themes';
import { themes } from '../../themes';
import {
  mountPixelExperiment,
  type ExperimentStats,
  type ExperimentTreatment,
  type MountedPixelExperiment,
} from './mountPixelExperiment';
import type { ExperimentView } from './showcaseScene';
import './pixelExperiment.css';

const themeChoices: ThemeId[] = [
  'daytime-meadow',
  'sunset-dream',
  'cozy-night',
];

const emptyStats: ExperimentStats = { standard: null, pixel: null };

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function describeStats(label: string, stats: ExperimentStats['standard']): string {
  if (!stats) return `${label}: not rendered yet`;
  const shaders = stats.shaderCompileMs > 0
    ? `${stats.shaderCompileMs.toFixed(0)} ms shader readiness`
    : 'shader prep pending';
  const cpu = stats.cpuRenderP95Ms > 0
    ? `${stats.cpuRenderP95Ms.toFixed(1)} ms CPU-submit p95 (${stats.cpuRenderSamples} frames)`
    : 'waiting for frame samples';
  return [
    `${label}: build ${stats.sceneBuildMs.toFixed(0)} ms`,
    shaders,
    cpu,
    `${stats.drawCalls} draw calls`,
    `${stats.triangles.toLocaleString()} triangles`,
    `${formatBytes(stats.geometryBytes)} CPU geometry`,
    `${stats.geometries} geometries / ${stats.textures} textures / ${stats.programs} shader programs`,
  ].join(' · ');
}

export function PixelTreatmentExperiment() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const experiment = useRef<MountedPixelExperiment | null>(null);
  const [themeId, setThemeId] = useState<ThemeId>('daytime-meadow');
  const [view, setView] = useState<ExperimentView>('full-town');
  const [treatment, setTreatment] = useState<ExperimentTreatment>('standard');
  const [stats, setStats] = useState<ExperimentStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const theme: Theme = themes[themeId];
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const targetCanvas = canvas.current;
    if (!targetCanvas) return;
    let active = true;
    let mounted: MountedPixelExperiment | null = null;
    const timer = window.setTimeout(() => {
      try {
        mounted = mountPixelExperiment(
          targetCanvas,
          themeRef.current,
          (failure) => {
            if (active) {
              setError(failure.message);
              setLoading(false);
            }
          },
          'full-town',
          'standard',
          {
            onReady: () => {
              if (active) setLoading(false);
            },
            onStats: (nextStats) => {
              if (active) setStats(nextStats);
            },
          },
        );
        experiment.current = mounted;
        if (active) setStats(mounted.getStats());
      } catch (reason) {
        const failure = reason instanceof Error
          ? reason
          : new Error('The visual-treatment experiment could not be initialized.');
        console.error('Pixel-art treatment experiment failed to initialize.', failure);
        if (active) {
          setError(failure.message);
          setLoading(false);
        }
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      mounted?.dispose();
      if (experiment.current === mounted) experiment.current = null;
    };
  }, []);

  const chooseTheme = (id: ThemeId) => {
    setThemeId(id);
    setError(null);
    experiment.current?.setTheme(themes[id]);
  };

  const chooseTreatment = (nextTreatment: ExperimentTreatment) => {
    if (nextTreatment === treatment) return;
    setTreatment(nextTreatment);
    setError(null);
    setLoading(true);
    experiment.current?.setTreatment(nextTreatment);
  };

  const chooseView = (nextView: ExperimentView) => {
    if (nextView === view) return;
    setView(nextView);
    setError(null);
    setLoading(true);
    experiment.current?.setView(nextView);
  };

  const description = view === 'full-town'
    ? 'Full 80×60 town; drag to pan, wheel or pinch to zoom.'
    : 'Cottage + cathedral close-up; drag to pan, wheel or pinch to zoom.';

  return (
    <main className="pixel-treatment-experiment" aria-labelledby="pixel-experiment-title">
      <header className="pixel-experiment-header">
        <div>
          <h1 id="pixel-experiment-title">3D Pixel-Art Treatment Experiment</h1>
          <p>One scene at a time to limit GPU load. Switching treatment preserves camera and theme.</p>
        </div>
        <a className="pixel-experiment-back" href="?renderer=three">
          Return to the Three.js town
        </a>
        <nav className="pixel-experiment-themes" aria-label="Experiment theme">
          {themeChoices.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={themeId === id}
              onClick={() => chooseTheme(id)}
            >
              {themes[id].name}
            </button>
          ))}
        </nav>
        <nav className="pixel-experiment-views" aria-label="Experiment view">
          <button
            type="button"
            aria-pressed={view === 'full-town'}
            disabled={loading}
            onClick={() => chooseView('full-town')}
          >
            Full 80×60 town
          </button>
          <button
            type="button"
            aria-pressed={view === 'close-up'}
            disabled={loading}
            onClick={() => chooseView('close-up')}
          >
            Cottage + cathedral close-up
          </button>
        </nav>
      </header>

      <section className="pixel-experiment-comparison" aria-label="A/B renderer comparison">
        <nav className="pixel-experiment-treatments" aria-label="Renderer treatment">
          <button
            type="button"
            aria-pressed={treatment === 'standard'}
            disabled={loading}
            onClick={() => chooseTreatment('standard')}
          >
            Standard materials
          </button>
          <button
            type="button"
            aria-pressed={treatment === 'pixel'}
            disabled={loading}
            onClick={() => chooseTreatment('pixel')}
          >
            Pixel treatment
          </button>
        </nav>
        <figure>
          <figcaption>
            <h2>{treatment === 'standard' ? 'Standard materials' : 'Pixel-art 3D treatment'}</h2>
            <p>{description}</p>
          </figcaption>
          <div className="pixel-experiment-canvas-frame">
            <canvas
              ref={canvas}
              aria-label={`${treatment === 'standard' ? 'Standard' : 'Pixel-art'} Three.js treatment, ${
                view === 'full-town'
                  ? 'full 80 by 60 town'
                  : 'Cottage and Terrace Cathedral close-up'
              }`}
              role="img"
            />
            {loading && (
              <p className="pixel-experiment-loading" role="status">
                Building the {treatment === 'standard' ? 'standard' : 'pixel'} {view === 'full-town' ? 'town' : 'close-up'}…
              </p>
            )}
          </div>
          <div className="pixel-experiment-metrics" aria-label="Renderer measurements">
            <p>{describeStats('Standard', stats.standard)}</p>
            <p>{describeStats('Pixel', stats.pixel)}</p>
            <p className="pixel-experiment-metrics-note">
              Geometry size is CPU-side; WebGL counts are not GPU-memory measurements.
              CPU-submit p95 excludes GPU execution time.
            </p>
          </div>
        </figure>
      </section>

      {error && <p className="pixel-experiment-error" role="alert">{error}</p>}
    </main>
  );
}
