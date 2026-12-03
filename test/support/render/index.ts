// Public API of the synthetic page renderer (test code only; never import this from src/ or app/).
export { render, RENDERER_SENTINEL, RENDERER_VERSION } from './render';
export { createRng } from './rng';
export type { Rng } from './rng';
export { pageSize } from './page-size';
export {
  arc,
  circle,
  cutIntervals,
  distanceToPolyline,
  ellipse,
  partial,
  polylineLength,
  scaleAbout,
  shiftAlongNormal,
} from './geometry';
export type * from './types';
