// Live powered descent: the C++ solver plans, this module flies the plan.
import stored from './descent.json' with { type: 'json' };
import { solveDescent, loadDescent } from './fsw.js';
import { propagate, landing } from './experiments.js';

export const SLOPE = Math.tan(4 * Math.PI / 180);
export const VEHICLE = { mass: stored.initial[6], dry: stored.dry, alpha: stored.alpha, g: stored.g };
const mag = (u) => Math.hypot(u[0], u[1], u[2]);
const R0 = Math.hypot(stored.initial[0], stored.initial[1]);
const dir = [stored.initial[0] / R0, stored.initial[1] / R0];
const along = stored.initial[3] * dir[0] + stored.initial[4] * dir[1];
const across = -stored.initial[3] * dir[1] + stored.initial[4] * dir[0];

// vh is positive away from the target. The small cross-range part of the reference case is kept.
export const REFERENCE = { alt: 1500, range: R0, vz: -75, vh: along, tmin: stored.min, tmax: stored.max };
export const REASONS = ['', 'Inputs out of range.', 'Maximum thrust cannot hold the vehicle up.', 'The start is below the 4° glide slope.',
  'No landing found above the glide slope. Try more thrust, less speed or a higher start.', 'Not enough propellant.'];

export function initialState(s) {
  return [s.range * dir[0], s.range * dir[1], s.alt, s.vh * dir[0] - across * dir[1], s.vh * dir[1] + across * dir[0], s.vz, VEHICLE.mass];
}

function solve(y, s, { clearance = 0.5, scale = 1, seed = null, elapsed = 0 } = {}) {
  return solveDescent([...y, VEHICLE.dry, s.tmin * scale, s.tmax * scale, VEHICLE.alpha, VEHICLE.g,
    SLOPE, clearance, seed ? 1 : 0, elapsed, ...(seed ?? [])]);
}

/** Full-authority minimum-fuel plan. */
export function plan(s) {
  loadDescent();
  const t0 = performance.now();
  const p = solve(initialState(s), s);
  return { ...p, ms: performance.now() - t0, ok: p.code === 0, reason: REASONS[p.code] };
}

/** Switch times of the stored schedule, from the impulse in each half of the low-thrust arc. */
export function storedPlan() {
  const h = stored.seconds / stored.program.length, mid = (stored.program.length / 2) | 0;
  const share = (a, b) => stored.program.slice(a, b).reduce((q, u) => q + (mag(u) - stored.min) / (stored.max - stored.min), 0) * h;
  const rows = landing({ feedback: false }).rows;
  return { t1: share(0, mid), t2: stored.seconds - share(mid, stored.program.length), tf: stored.seconds, fuel: stored.initial[6] - stored.end[6], rows };
}

export const REPLAN = 1, CUTOFF = 6, TOLERANCE = 0.01;
/** The lateral impulse is applied a quarter of the way through the planned flight. */
export const KICK = 0.25;

/** Phases of a flown trajectory: [{ phase, from, to }], dropping runs shorter than 0.05 s. */
export function phases(rows) {
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1].t, b = rows[i].t, ph = rows[i].phase, prev = out.at(-1);
    if (prev && (prev.phase === ph || b - a < 1e-3)) prev.to = b;
    else out.push({ phase: ph, from: a, to: b, i0: i - 1 });
  }
  return out.filter((q) => q.to - q.from >= 0.05);
}

/**
 * Flies a plan. A bang-bang plan has no spare thrust, so feedback replans from the
 * measured state once tracking error builds up, using the measured thrust ratio.
 * A PD loop trims what is left between replans and in the last seconds.
 */
export function fly(s, full, { loss = 0, wind = 0, bias = 0, feedback = true } = {}) {
  let y = initialState(s), ref = y.slice();
  let cur = full, start = 0;
  let segs = cur.segments, k = 0, used = 0, t = 0, minimum = Infinity, status = 'End of burn', limited = 0;
  let kicked = false, next = REPLAN, replans = 0, failed = 0, est = 1, cmdSum = 0, gotSum = 0;
  const rows = [];
  const record = (u, phase) => {
    const range = Math.hypot(y[0], y[1]), margin = y[2] - range * SLOPE;
    minimum = Math.min(minimum, margin);
    rows.push({ t, e: y[0], n: y[1], z: y[2], range, vz: y[5], vx: y[3], vy: y[4], mass: y[6], thrust: mag(u), speed: mag(y.slice(3, 6)), margin,
      refZ: ref[2], refRange: Math.hypot(ref[0], ref[1]), phase });
  };
  record(segs[0].u, segs[0].phase);
  outer: while (k < segs.length) {
    const seg = segs[k];
    const step = Math.min(0.1, seg.h - used);
    if (!kicked && t >= KICK * full.tf) { y[3] += wind; kicked = true; }
    const meas = [y[0], y[1], y[2] + bias, y[3], y[4], y[5], y[6]];
    if (feedback && t >= next) {
      next = t + REPLAN;
      if (cmdSum > 0) est = gotSum / cmdSum;
      cmdSum = gotSum = 0;
      const err = Math.hypot(meas[0] - ref[0], meas[1] - ref[1], meas[2] - ref[2]) + 3 * Math.hypot(meas[3] - ref[3], meas[4] - ref[4], meas[5] - ref[5]);
      const left = start + cur.tf - t;
      if ((err > 1 || Math.abs(est - (cur.scale ?? 1)) > 0.005) && left > CUTOFF && failed < 4) {
        let r = solve(meas, s, { clearance: 1, scale: est, seed: cur.seed, elapsed: t - start });
        if (r.code !== 0) r = solve(meas, s, { clearance: 0.2, scale: est, seed: cur.seed, elapsed: t - start });
        if (r.code === 0) { cur = { ...r, scale: est }; segs = r.segments; k = 0; used = 0; start = t; ref = meas.slice(); replans++; continue; }
        failed++; next = t + 3 * REPLAN;
      }
    }
    const scale = cur.scale ?? 1;
    let cmd = seg.u.map((a) => a / scale);
    if (feedback) cmd = cmd.map((a, i) => a + y[6] * (0.15 * (ref[i] - meas[i]) + 0.75 * (ref[i + 3] - meas[i + 3])) / est);
    const a = mag(cmd), b = Math.min(s.tmax, Math.max(s.tmin, a));
    if (Math.abs(a - b) > 1e-6) limited++;
    const thrust = cmd.map((v) => v * b / (a || 1) * (1 - loss / 100));
    if (t === 0) rows[0].thrust = mag(thrust);
    const dryTime = (y[6] - VEHICLE.dry) / (VEHICLE.alpha * mag(thrust));
    let h = Math.min(step, dryTime);
    if (h < step) status = 'Fuel exhausted';
    const lastStep = k === segs.length - 1 && seg.h - used <= 0.1 + 1e-9;
    if (propagate(y, thrust, h)[2] < 0 && !(lastStep && propagate(y, thrust, h)[2] > -1e-3)) {
      let lo = 0, hi = h;
      for (let i = 0; i < 40; i++) { const m = 0.5 * (lo + hi); if (propagate(y, thrust, m)[2] > 0) lo = m; else hi = m; }
      h = hi; status = 'Surface contact';
    }
    cmdSum += b * h; gotSum += mag(thrust) * h;
    ref = propagate(ref, seg.u, h); y = propagate(y, thrust, h); t += h;
    record(thrust, seg.phase);
    if (status !== 'End of burn') break outer;
    used += h;
    if (used >= seg.h - 1e-9) { k++; used = 0; }
  }
  const last = rows.at(-1);
  if (last.z <= 1e-3 && status === 'End of burn') status = 'Surface contact';
  const ok = status === 'Surface contact' && last.range < 5 && last.speed < 2 && minimum >= -TOLERANCE;  // the solver's tolerance
  return { rows, last, status, minimum, limited, ok, fuel: VEHICLE.mass - last.mass, replans, failed };
}
