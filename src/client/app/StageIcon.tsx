import type { GrowthStage } from '../content/projects';

// A 16 x 16 pixel plant for each growth stage. Decorative: the stage is always
// named in text beside it.
export function StageIcon({ stage }: { stage: GrowthStage }) {
  return (
    <svg className="stage-icon" viewBox="0 0 16 16" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {stage === 'seedling' && (
        <>
          <rect x="7" y="8" width="2" height="6" fill="var(--c-leaf-dark)" />
          <rect x="4" y="6" width="3" height="3" fill="var(--c-leaf)" />
          <rect x="9" y="5" width="3" height="3" fill="var(--c-leaf-light)" />
          <rect x="4" y="14" width="8" height="2" fill="var(--c-trunk)" />
        </>
      )}
      {stage === 'budding' && (
        <>
          <rect x="7" y="5" width="2" height="9" fill="var(--c-leaf-dark)" />
          <rect x="3" y="8" width="4" height="3" fill="var(--c-leaf)" />
          <rect x="9" y="6" width="4" height="3" fill="var(--c-leaf-light)" />
          <rect x="6" y="2" width="4" height="3" fill="var(--c-flower-pink)" />
          <rect x="4" y="14" width="8" height="2" fill="var(--c-trunk)" />
        </>
      )}
      {stage === 'evergreen' && (
        <>
          <rect x="7" y="12" width="2" height="4" fill="var(--c-trunk)" />
          <rect x="3" y="9" width="10" height="3" fill="var(--c-leaf-dark)" />
          <rect x="4" y="6" width="8" height="3" fill="var(--c-leaf)" />
          <rect x="5" y="3" width="6" height="3" fill="var(--c-leaf-light)" />
          <rect x="7" y="1" width="2" height="2" fill="var(--c-leaf-light)" />
        </>
      )}
    </svg>
  );
}
