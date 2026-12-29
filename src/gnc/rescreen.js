// Synthetic geometry only. Integrate a thrust arc and its control from the same
// interpolated forecast state, then add just the displacement to the forecast.
import { H } from './od.js';
import { CRAFT, DIRS, MU, RAISE0, burnTime, coast } from './orbit.js';
import { prim, brute } from './screen.js';

export function rescreen(fc, catalogue, cfg, event, lead, dv, dir, step = 10) {
  const start = event.t - lead, end = start + burnTime(dv);
  const span = cfg.days * 86400;
  if (!(dv >= 0 && start >= 0 && end <= event.t && event.t <= span && step > 0 && DIRS[dir])) throw Error('Burn lies outside the forecast or exceeds lead time');
  const eph = fc.eph.slice(), base = prim(eph, start, new Float64Array(6)), maneuver = base.slice();
  const free = {mu: MU, j2: true, cda: 0, rho: null, acc: 0, dir: null};
  const thrust = {...free, acc: RAISE0.thrust / CRAFT.mass, dir: DIRS[dir]};
  let t = start;
  for (let next = Math.ceil(start/H)*H; next <= span; next += H) {
    const stop = Math.min(next, end);
    if (stop > t) {
      coast(maneuver, stop-t, thrust, step);
      coast(base, stop-t, free, step);
      t = stop;
    }
    if (next > t) {
      coast(maneuver, next-t, free, step);
      coast(base, next-t, free, step);
    }
    t = next;
    for (let i=0;i<6;i++) eph[next/H*6+i] += maneuver[i]-base[i];
  }
  const rows = brute(eph,catalogue,span,cfg.radius).filter(x=>x.t>=start).sort((a,b)=>a.miss-b.miss);
  const selected = rows.find(x=>x.id===event.id && Math.abs(x.t-event.t)<60);
  return {start, end, count:catalogue.length, selected, rows, span, radius:cfg.radius};
}
