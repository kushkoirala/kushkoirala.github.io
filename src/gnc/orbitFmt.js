import { PC_LIMIT, PC_GOAL } from './orbit.js';
export const fx = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');
export const sci = (p) => (p >= 0.01 ? p.toFixed(3) : p < 1e-12 ? '<1e-12' : p.toExponential(1));
export const pcCls = (p) => (p > PC_LIMIT ? 'fail' : p > PC_GOAL ? 'run' : 'pass');
export function fit(cv) {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  return { g, w, h };
}
