// Conjunction screening of the predicted primary against a synthetic catalogue.
import { MU, RE, J2, D2R, HBR, PC_LIMIT, dot, cross, norm, sub, add, mul, unit, rtn, unpack, rtnCov, pc2d } from './orbit.js';
import { H, I0, HORIZON, rng, covAt, mat3, predict, toRtn, fromRtn } from './od.js';

export const SCR0 = { days: 3, radius: 5000, pad: 10000, pcMin: 1e-7, n: 1000, seed: 11 };
export const COARSE = 60;
const TAU = 2 * Math.PI;

// ---------- Kepler + J2 secular catalogue ----------
function rates(o, ci) {
  const n = Math.sqrt(MU / o.a ** 3), k = n * J2 * (RE / (o.a * (1 - o.e * o.e))) ** 2;
  o.od = -1.5 * k * ci; o.wd = 0.75 * k * (5 * ci * ci - 1); o.md = n + 0.75 * k * Math.sqrt(1 - o.e * o.e) * (3 * ci * ci - 1);
  o.b = o.a * Math.sqrt(1 - o.e * o.e); o.w = cross(o.p, o.q);
  return o;
}
export function fromElements(a, e, i, raan, argp, nu) {
  const co = Math.cos(raan), so = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp), ci = Math.cos(i), si = Math.sin(i);
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  return rates({ a, e, p: [co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si], q: [-co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si], m0: E - e * Math.sin(E), t0: 0 }, ci);
}
export function fromState(r, v, t0) {
  const R = norm(r), v2 = dot(v, v), rv = dot(r, v), a = 1 / (2 / R - v2 / MU);
  const ev = mul(sub(mul(r, v2 - MU / R), mul(v, rv)), 1 / MU); let e = norm(ev);
  const w = unit(cross(r, v)), p = e < 1e-11 ? mul(r, 1 / R) : mul(ev, 1 / e), q = cross(w, p);
  if (e < 1e-11) e = 0;
  const E = Math.atan2(dot(r, q) / (a * Math.sqrt(1 - e * e)), dot(r, p) / a + e);
  return rates({ a, e, p, q, m0: E - e * Math.sin(E), t0 }, w[2]);
}
/** State of object o at t into out[6]. */
export function at(o, t, out) {
  const dt = t - o.t0, e = o.e; let m = o.m0 + o.md * dt; m -= TAU * Math.round(m / TAU);
  let E = m + e * Math.sin(m) * (1 + e * Math.cos(m));
  for (let i = 0; i < 8; i++) { const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-14) break; }
  const c = Math.cos(E), s = Math.sin(E), Ed = o.md / (1 - e * c), x = o.a * (c - e), y = o.b * s, xd = -o.a * s * Ed, yd = o.b * c * Ed;
  const cw = Math.cos(o.wd * dt), sw = Math.sin(o.wd * dt), co = Math.cos(o.od * dt), so = Math.sin(o.od * dt), P = o.p, Q = o.q;
  let p0 = cw * P[0] + sw * Q[0], p1 = cw * P[1] + sw * Q[1]; const p2 = cw * P[2] + sw * Q[2];
  let q0 = -sw * P[0] + cw * Q[0], q1 = -sw * P[1] + cw * Q[1]; const q2 = -sw * P[2] + cw * Q[2];
  let tmp = co * p0 - so * p1; p1 = so * p0 + co * p1; p0 = tmp; tmp = co * q0 - so * q1; q1 = so * q0 + co * q1; q0 = tmp;
  const A = xd - y * o.wd, B = yd + x * o.wd;
  out[0] = x * p0 + y * q0; out[1] = x * p1 + y * q1; out[2] = x * p2 + y * q2;
  out[3] = A * p0 + B * q0 - o.od * out[1]; out[4] = A * p1 + B * q1 + o.od * out[0]; out[5] = A * p2 + B * q2;
  return out;
}
/** Hermite interpolation of the primary ephemeris. */
export function prim(eph, t, out) {
  const n = eph.length / 6 - 1, i = Math.max(0, Math.min(n - 1, Math.floor(t / H))), u = t / H - i, a = i * 6, b = a + 6;
  const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * H, h01 = 3 * u2 - 2 * u3, h11 = (u3 - u2) * H;
  const g00 = (6 * u2 - 6 * u) / H, g10 = 3 * u2 - 4 * u + 1, g01 = -g00, g11 = 3 * u2 - 2 * u;
  for (let j = 0; j < 3; j++) {
    out[j] = h00 * eph[a + j] + h10 * eph[a + 3 + j] + h01 * eph[b + j] + h11 * eph[b + 3 + j];
    out[j + 3] = g00 * eph[a + j] + g10 * eph[a + 3 + j] + g01 * eph[b + j] + g11 * eph[b + 3 + j];
  }
  return out;
}

// ---------- synthetic catalogue ----------
// [hours, crossing angle deg, radial m, horizontal m, speed offset m/s]
export const SEEDS = [[5.3, 75, 25, 60, 60], [11.7, 130, -35, 90, 45], [19.4, 50, 40, -150, 80], [27.9, 100, -20, 220, 55], [38.6, 150, 60, 120, 70],
  [46.2, 65, 15, -300, 50], [57.5, 110, -50, 300, 65], [66.8, 40, 90, 400, 75], [8.9, 90, 900, 1500, 90], [33.1, 120, -1500, 2500, 85], [52.4, 80, 2200, -1800, 60], [70.3, 140, -600, 3000, 70]];
export function catalogue(T, n = SCR0.n, seed = SCR0.seed) {
  const R = rng(seed), cat = [], U = (a, b) => a + (b - a) * R.u();
  SEEDS.forEach(([h, ang, dr, dh, dsp], k) => {
    const i = Math.round((h * 3600) / H), { r, v } = unpack(T.subarray((I0 + i) * 6, (I0 + i) * 6 + 6)), B = rtn(r, v), th = ang * D2R, V = norm(v) + dsp;
    const v2 = add(mul(B[1], V * Math.cos(th)), mul(B[2], V * Math.sin(th))), z = unit(sub(v2, v)), hz = unit(cross(B[0], z));
    const o = fromState(add(r, add(mul(B[0], dr), mul(hz, dh))), v2, i * H);
    cat.push(Object.assign(o, { id: 'S-' + String(k + 1).padStart(4, '0'), seeded: true, sc: U(0.7, 1.4) }));
  });
  for (let k = SEEDS.length; k < n; k++) {
    const f = R.u(), hp = f < 0.3 ? U(480, 600) : f < 0.6 ? U(300, 520) : U(350, 1400), ha = hp + (f >= 0.3 && f < 0.6 ? U(150, 900) : U(0, 60));
    const g = R.u(), inc = g < 0.35 ? U(96, 100) : g < 0.55 ? U(52, 54) : g < 0.7 ? U(70, 90) : U(20, 110);
    const a = RE + ((hp + ha) / 2) * 1000, e = ((ha - hp) * 500) / a;
    cat.push(Object.assign(fromElements(a, e, inc * D2R, U(0, TAU), U(0, TAU), U(0, TAU)), { id: 'S-' + String(k + 1).padStart(4, '0'), seeded: false, sc: U(0.7, 1.6) }));
  }
  return cat;
}
/** Assumed secondary 1-sigma (R, T, N) after a prediction of t seconds. */
export const secSig = (sc, t) => { const d = Math.max(0, t) / 86400; return [sc * (15 + 15 * d), sc * (100 + 300 * d), sc * (12 + 10 * d)]; };

// ---------- filters ----------
/** Lower bound on the distance between the two orbit paths over [t0, t1]. A point of the secondary path is at least
 *  as far from the primary path as it is from the primary plane, and as far as its radius lies outside the primary's shell. */
export function pathBound(o, n1, drift, lo, hi, t0, t1) {
  const half = (t1 - t0) / 2, tm = t0 + half, mid = tm - o.t0, c = Math.cos(o.od * mid), s = Math.sin(o.od * mid);
  const w = [c * o.w[0] - s * o.w[1], s * o.w[0] + c * o.w[1], o.w[2]], L = cross(n1, w), sinI = norm(L);
  if (sinI < 0.05) return 0;
  const rp = o.a * (1 - o.e), ra = o.a * (1 + o.e), turn = (Math.abs(o.od) * half + drift) * ra;
  const l = mul(L, 1 / sinI), m = cross(w, l), sl = o.a * (1 - o.e * o.e);
  // perigee direction at mid-span
  const cw = Math.cos(o.wd * mid), sw = Math.sin(o.wd * mid), p = add(mul(o.p, cw), mul(o.q, sw)), P = [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
  const N = 240, tol = ((sl * o.e) / (1 - o.e) ** 2) * (Math.abs(o.wd) * half + TAU / N) + 1000;
  let best = Infinity;
  for (let k = 0; k < N; k++) {
    const th = (k / N) * TAU, d = add(mul(l, Math.cos(th)), mul(m, Math.sin(th))), rr = sl / (1 + o.e * dot(P, d));
    const g = Math.max(0, rr - tol - hi, lo - (rr + tol)), off = rp * sinI * Math.max(0, Math.abs(Math.sin(th)) - TAU / N) - turn;
    best = Math.min(best, Math.max(g, off));
    if (best <= 0) return 0;
  }
  return best;
}
const A1 = new Float64Array(6), A2 = new Float64Array(6);
function rate(eph, o, t) { prim(eph, t, A1); at(o, t, A2); return (A2[0] - A1[0]) * (A2[3] - A1[3]) + (A2[1] - A1[1]) * (A2[4] - A1[4]) + (A2[2] - A1[2]) * (A2[5] - A1[5]); }
/** Illinois root of the range rate. */
export function root(eph, o, lo, hi, flo, fhi) {
  let side = 0, t = hi;
  for (let i = 0; i < 60 && hi - lo > 1e-7; i++) {
    t = hi - (fhi * (hi - lo)) / (fhi - flo); if (!(t > lo && t < hi)) t = 0.5 * (lo + hi);
    const f = rate(eph, o, t); if (f === 0) break;
    if (f > 0) { hi = t; fhi = f; if (side === 1) flo /= 2; side = 1; } else { lo = t; flo = f; if (side === -1) fhi /= 2; side = -1; }
  }
  return t;
}
/** Coarse walk: brackets where the range rate turns from closing to opening near the volume. */
export function walk(eph, o, span, reach, dt = COARSE, amax = 20) {
  const out = [], pad = (amax * dt * dt) / 4, y = new Float64Array(6);
  let pf = 0, pn = false, pt = 0;
  for (let t = 0; t <= span + 1e-6; t += dt) {
    const i = Math.round(t / H) * 6; at(o, t, y);
    const x = y[0] - eph[i], yy = y[1] - eph[i + 1], z = y[2] - eph[i + 2], u = y[3] - eph[i + 3], v = y[4] - eph[i + 4], w = y[5] - eph[i + 5];
    const f = x * u + yy * v + z * w, lim = reach + 0.5 * dt * Math.sqrt(u * u + v * v + w * w) + pad, near = x * x + yy * yy + z * z <= lim * lim;
    if (t > 0 && pf < 0 && f >= 0 && (near || pn)) out.push([pt, t, pf, f]);
    pf = f; pn = near; pt = t;
  }
  return out;
}
export function approach(eph, o, b) {
  const t = root(eph, o, ...b), A = unpack(prim(eph, t, new Float64Array(6))), S = unpack(at(o, t, new Float64Array(6)));
  return { t, A, S, miss: norm(sub(S.r, A.r)), speed: norm(sub(S.v, A.v)) };
}

export function screen(fc, cat, cfg) {
  const span = Math.min(HORIZON, cfg.days * 86400), eph = fc.eph, reach = cfg.radius;
  let lo = Infinity, hi = 0;
  for (let i = 0; i <= (span / H) * 6; i += 6) { const r = Math.hypot(eph[i], eph[i + 1], eph[i + 2]); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  const nrm = (t) => { const s = unpack(eph.subarray((t / H) * 6, (t / H) * 6 + 6)); return unit(cross(s.r, s.v)); };
  const pad = reach + cfg.pad, slices = [];
  for (let t0 = 0; t0 < span; t0 += 6 * 3600) { const t1 = Math.min(span, t0 + 6 * 3600), n1 = nrm(t0 + (t1 - t0) / 2); slices.push([t0, t1, n1, norm(sub(nrm(t0), n1)) + 1e-3]); }
  const s1 = cat.filter((o) => o.a * (1 + o.e) + pad >= lo && o.a * (1 - o.e) - pad <= hi);
  const s2 = s1.filter((o) => slices.some(([t0, t1, n1, dr]) => pathBound(o, n1, dr, lo, hi, t0, t1) <= pad));
  const amax = MU / lo ** 2 + MU / Math.max(0.9 * RE, Math.min(lo, ...s2.map((o) => o.a * (1 - o.e)))) ** 2;
  let s3 = 0, brackets = 0; const events = [], hit = new Set();
  for (const o of s2) {
    const B = walk(eph, o, span, reach, COARSE, amax); if (B.length) s3++; brackets += B.length;
    for (const b of B) {
      const e = approach(eph, o, b); if (e.miss > reach) continue;
      hit.add(o.id);
      const C1 = mat3(covAt(fc, e.t)), sig2 = secSig(o.sc, e.t), p = pc2d(e.A.r, e.A.v, C1, e.S.r, e.S.v, rtnCov(e.S.r, e.S.v, sig2), HBR, false);
      const B1 = rtn(e.A.r, e.A.v), sig1 = B1.map((u) => Math.sqrt(dot(u, C1.map((rw) => dot(rw, u)))));
      events.push({ ...e, key: o.id + '@' + Math.round(e.t), id: o.id, seeded: o.seeded, sc: o.sc, C1, sig1, sig2, pc: p.pc });
    }
  }
  events.sort((a, b) => b.pc - a.pc || a.miss - b.miss);
  return { cfg, events, brackets, funnel: [['Catalogue', cat.length], ['Perigee / apogee', s1.length], ['Orbit path', s2.length], ['Coarse time walk', s3], ['Fine TCA in volume', hit.size]],
    high: events.filter((e) => e.pc >= PC_LIMIT).length };
}
/** Brute force: every object, 20 s steps, every minimum refined. */
export function brute(eph, cat, span, reach) {
  const out = [];
  for (const o of cat) for (const b of walk(eph, o, span, Infinity, H)) { const e = approach(eph, o, b); if (e.miss <= reach) out.push({ id: o.id, t: e.t, miss: e.miss }); }
  return out;
}

/** Covariance at TCA for a decision made `lead` seconds ahead: an OD solution of the same quality in RTN axes at that
 *  time, carried forward over the lead. Returns the primary's 3x3 RTN covariance for each lead. */
export function leadCovs(hist, rtnEnd, q, leads) {
  return leads.map((L) => {
    const i = Math.round(L / 10) * 6, y = hist.slice(i, i + 6), f = predict(y, fromRtn(y, rtnEnd), L, q);
    return mat3(toRtn(f.y, f.P));
  });
}
