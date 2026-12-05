import type { ThemeId } from '../world/themes';

// The picture on the home page follows the visitor's own clock. It says
// nothing about where the site owner is or when they wrote anything; it is
// just a small way for the page to notice that someone has arrived.
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

export const SKY_PHASES: readonly SkyPhase[] = ['dawn', 'day', 'dusk', 'night'];

export function skyPhaseForHour(hour: number): SkyPhase {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

// Which existing palette paints each phase. The scene applies it to its own
// element, so it is independent of the page's light/dark mode.
export const SKY_THEME: Record<SkyPhase, ThemeId> = {
  dawn: 'sunset-dream',
  day: 'daytime-meadow',
  dusk: 'sunset-dream',
  night: 'cozy-night',
};

export const SKY_CAPTION: Record<SkyPhase, string> = {
  dawn: 'Early light, by your clock.',
  day: 'Daylight, by your clock.',
  dusk: 'Dusk, by your clock.',
  night: 'Night, by your clock. Someone left a light on.',
};

export const SKY_PEEK_CAPTION: Record<SkyPhase, string> = {
  dawn: 'Pretending it is early morning. Try the sun again.',
  day: 'Pretending it is daytime. Try the sun again.',
  dusk: 'Pretending it is dusk. Try the sun again.',
  night: 'Pretending it is night. Try the moon again.',
};

export function nextSkyPhase(phase: SkyPhase): SkyPhase {
  return SKY_PHASES[(SKY_PHASES.indexOf(phase) + 1) % SKY_PHASES.length];
}

// "?sky=night" pins the picture to one phase, so it can be previewed without
// changing the computer's clock. Anything else is ignored.
export function skyPhaseFromSearch(search: string): SkyPhase | null {
  const value = new URLSearchParams(search).get('sky');
  return SKY_PHASES.find((phase) => phase === value) ?? null;
}
