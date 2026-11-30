export type RendererMode = 'canvas' | 'three';

export function rendererModeFromSearch(search: string): RendererMode {
  return new URLSearchParams(search).get('renderer') === 'three' ? 'three' : 'canvas';
}
