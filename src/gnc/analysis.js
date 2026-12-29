import { CFG, Sim, D2R } from './sim.js';
import { rng, unit, mul, qnorm, norm } from './math.js';

/** Single-axis discrete open loop L(z) = C(z) G(z) z^-d, inertia-normalised.
 *  C(z) = kp + kd (1 - z^-1)/T + ki T/(1 - z^-1);  G(z) = ZOH double integrator. */
export function loopAnalysis({ bw, zeta }, delay = CFG.delay) {
  const T = CFG.dt, wc = 2 * Math.PI * bw, kp = wc * wc, kd = 2 * zeta * wc, ki = kp / CFG.Ti;
  const N = 600, f = [], mag = [], ph = [];
  let prev = null;
  for (let i = 0; i < N; i++) {
    const hz = 1e-3 * Math.pow(1990, i / (N - 1)), th = 2 * Math.PI * hz * T;
    const zr = Math.cos(th), zi = Math.sin(th);
    // z - 1
    const ar = zr - 1, ai = zi, a2 = ar * ar + ai * ai;
    // (z-1)/z
    const dr = 1 - zr, di = zi;
    // z/(z-1)
    const ir = (zr * ar + zi * ai) / a2, ii = (zi * ar - zr * ai) / a2;
    const cr = kp + (kd / T) * dr + ki * T * ir, ci = (kd / T) * di + ki * T * ii;
    // (z+1)/(z-1)^2
    const br = ar * ar - ai * ai, bi = 2 * ar * ai, b2 = br * br + bi * bi;
    const gr = ((T * T) / 2) * ((zr + 1) * br + zi * bi) / b2, gi = ((T * T) / 2) * (zi * br - (zr + 1) * bi) / b2;
    let lr = cr * gr - ci * gi, li = cr * gi + ci * gr;
    const er = Math.cos(-delay * th), ei = Math.sin(-delay * th);
    [lr, li] = [lr * er - li * ei, lr * ei + li * er];
    let p = (Math.atan2(li, lr) * 180) / Math.PI;
    if (prev === null) { while (p > 0) p -= 360; } else { while (p - prev > 180) p -= 360; while (p - prev < -180) p += 360; }
    prev = p; f.push(hz); mag.push(10 * Math.log10(lr * lr + li * li)); ph.push(p);
  }
  let pm = Infinity, fc = NaN, gm = Infinity, gmLow = Infinity;
  for (let i = 1; i < N; i++) {
    if (mag[i - 1] >= 0 && mag[i] < 0) {
      const u = mag[i - 1] / (mag[i - 1] - mag[i]);
      pm = 180 + ph[i - 1] + u * (ph[i] - ph[i - 1]); fc = f[i - 1] + u * (f[i] - f[i - 1]);
    }
    if ((ph[i - 1] - -180) * (ph[i] - -180) <= 0 && ph[i - 1] !== ph[i]) {
      const u = (-180 - ph[i - 1]) / (ph[i] - ph[i - 1]), g = -(mag[i - 1] + u * (mag[i] - mag[i - 1]));
      if (ph[i] < ph[i - 1]) gm = Math.min(gm, g); else gmLow = Math.min(gmLow, -g);
    }
  }
  return { f, mag, ph, pm, fc, gm, gmLow, delayMargin: pm / 360 / fc };
}

export const REQ = { detumble: 3600, settle: 400, point: 0.1, know: 0.02, pm: 45, gm: 6, fdir: 30, mc: 0.95 };
export const MC = { runs: 50, horizon: 5400, every: 30, after: 600 };

/** One dispersed run: tip-off 1-4 deg/s in a random direction, random attitude, ±15 % inertia per axis, 0.5-2x sensor noise. */
export function mcRun(i, gains) {
  const r = rng(1000 + i);
  const tip = r.range(1, 4), jScale = [0, 1, 2].map(() => r.range(0.85, 1.15)), noise = r.range(0.5, 2);
  const s = new Sim({ seed: 5000 + i, gains, quiet: true, jScale, noise, w0: mul(unit(r.n3(1)), tip * D2R), q0: qnorm([r.n(), r.n(), r.n(), r.n()]) });
  const rate = [], err = [];
  let tDet = NaN, tNom = NaN, worst = 0, hmax = 0, nees = 0, nn = 0, falseAlarm = false;
  const per = MC.every / CFG.dt;
  for (let k = 0; k <= MC.horizon / MC.every; k++) {
    rate.push(norm(s.w) / D2R); err.push(s.evalErr / D2R);
    if (k === MC.horizon / MC.every) break;
    for (let j = 0; j < per; j++) {
      s.step();
      const m = s.fsw.mode;
      if (m !== 'DETUMBLE' && tDet !== tDet) tDet = s.t;
      if (m === 'NOMINAL' && tNom !== tNom) tNom = s.t;
      if (s.t > tNom + MC.after) worst = Math.max(worst, m === 'NOMINAL' ? s.evalErr / D2R : 180);
      for (let w = 7; w < 11; w++) hmax = Math.max(hmax, Math.abs(s.y[w]));
      if (s.fsw.nIso()) falseAlarm = true;
    }
    if (s.estErr && s.t > 300 && s.fsw.stAge < 2) {
      nees += s.nees; nn++;
    }
  }
  const ok = tDet <= REQ.detumble && tNom + MC.after < MC.horizon && worst <= REQ.point && hmax < CFG.hmax && !falseAlarm;
  return { tip, noise, rate, err, tDet, tNom, worst, hmax, nees: nn ? nees / nn : NaN, ok };
}
