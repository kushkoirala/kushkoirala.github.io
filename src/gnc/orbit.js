// Orbit physics: J2 gravity, drag, gated low thrust, 2D collision probability and avoidance burns.
// Port of the attitudekit spacedyn / flightdyn reference. SI units, inertial frame.

export const MU = 3.986004418e14, RE = 6378137, J2 = 1.08263e-3, G0 = 9.80665, WE = 7.292115e-5, DAY = 86400;
export const D2R = Math.PI / 180;
const K2 = -1.5 * J2 * MU * RE * RE;

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => Math.sqrt(dot(a, a));
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const unit = (a) => mul(a, 1 / norm(a));
export const rtn = (r, v) => { const R = unit(r), N = unit(cross(r, v)); return [R, cross(N, R), N]; };

// ---------- environment ----------
const SPECIES = [[16, 7.6e16], [28, 4e17], [32, 7.5e16], [4, 3.4e13]];
const AMU = 1.66053907e-27, KB = 1.380649e-23, RP = 6356.766, F120 = 1 + 120 / RP, TAU = 0.025 / F120;
export const ACTIVITY = { low: 700, mean: 1050, high: 1450 };
/** Bates-Walker thermosphere, kg/m3. */
export function density(h, tExo) {
  const d = Math.max(h / 1000, 120) - 120, z = (d * F120) / (1 + d / (RP + 120));
  const a = 1 - 360 / tExo, e = Math.exp(-TAU * z);
  let s = 0;
  for (const [m, n0] of SPECIES) {
    const g = ((m * AMU * (G0 / (F120 * F120))) / (TAU * KB * tExo)) * 1000;
    s += m * AMU * n0 * ((1 - a) / (1 - a * e)) ** (1 + g) * Math.exp(-TAU * g * z);
  }
  return s;
}
/** Log-linear table every kilometre, for the integrator. */
export function densityTable(tExo) {
  const t = new Float64Array(1401);
  for (let i = 0; i <= 1400; i++) t[i] = Math.log(density((100 + i) * 1000, tExo));
  return (h) => { const x = Math.min(1399.999, Math.max(0, h / 1000 - 100)), i = x | 0; return Math.exp(t[i] + (x - i) * (t[i + 1] - t[i])); };
}

/** Start epochs: the 15th of each month of 2027, 12:00 UTC, in Julian centuries TT from J2000. */
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const epochTc = (m) => (Date.UTC(2027, m, 15, 12) - Date.UTC(2000, 0, 1, 12) + 69184) / 864e5 / 36525;
export const EPOCH = { month: 3, tc: epochTc(3) };
/** Sun direction, Vallado algorithm 29. tc in Julian centuries TT. */
export function sunDir(tc) {
  const L = 280.46 + 36000.771285 * tc, M = ((357.528 + 35999.0509575 * tc) % 360) * D2R;
  const lam = (L + 1.914666471 * Math.sin(M) + 0.019994643 * Math.sin(2 * M)) * D2R, eps = (23.439291 - 0.0130042 * tc) * D2R;
  return [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)];
}
export const CENT = 36525 * DAY;

export function eclipseFraction(a, beta) {
  if (Math.abs(beta) >= Math.asin(RE / a)) return 0;
  return Math.acos(Math.min(1, Math.sqrt(a * a - RE * RE) / (a * Math.cos(beta)))) / Math.PI;
}
export const halfWindow = (r, beta, gated, share) => share * (Math.PI - (gated ? Math.PI * eclipseFraction(r, beta) : 0));
export function inShadow(r, s) { const d = dot(r, s); return d < 0 && dot(r, r) - d * d < RE * RE; }

// ---------- elements ----------
export const vcirc = (a) => Math.sqrt(MU / a);
export const raanRate = (a, i) => -1.5 * Math.sqrt(MU / a ** 3) * J2 * (RE / a) ** 2 * Math.cos(i);
export function lowThrust(dv, F, m, isp) { const p = m * (1 - Math.exp(-Math.abs(dv) / (isp * G0))); return { t: (p * isp * G0) / F, prop: p }; }
export function oscA(r, v, mu = MU) { return 1 / (2 / norm(r) - dot(v, v) / mu); }
/** Energy-mean semi-major axis under J2. */
export function meanA(r, v) {
  const R = norm(r), v2 = dot(v, v), sp = r[2] / R, h = cross(r, v), hh = norm(h);
  const E = 0.5 * v2 - MU / R + (MU * J2 * RE * RE * (3 * sp * sp - 1)) / (2 * R ** 3);
  let a = 1 / (2 / R - v2 / MU);
  const ci = h[2] / hh, one = Math.min(1, (hh * hh) / (MU * a));
  const f = (MU * J2 * RE * RE * (1.5 * (1 - ci * ci) - 1)) / (2 * one ** 1.5);
  for (let k = 0; k < 50; k++) { const n = -MU / (2 * (E - f / a ** 3)); if (Math.abs(n - a) < 1e-9) return n; a = n; }
  return a;
}
export const meanRadius = (a, i) => a * (1 + 1.5 * J2 * (RE / a) ** 2 * (1.5 * Math.sin(i) ** 2 - 1));
export function circState(R, V, i, raan, u) {
  const P = [Math.cos(raan), Math.sin(raan), 0], Q = [-Math.sin(raan) * Math.cos(i), Math.cos(raan) * Math.cos(i), Math.sin(i)];
  const c = Math.cos(u), s = Math.sin(u);
  return { r: add(mul(P, R * c), mul(Q, R * s)), v: add(mul(P, -V * s), mul(Q, V * c)) };
}
export function meanState(a, i, raan, u) {
  const R = meanRadius(a, i);
  let ao = a, st;
  for (let k = 0; k < 50; k++) {
    st = circState(R, Math.sqrt(MU * (2 / R - 1 / ao)), i, raan, u);
    const got = meanA(st.r, st.v);
    if (Math.abs(got - a) < 1e-3) break;
    ao += a - got;
  }
  return st;
}

// ---------- integrator ----------
const k1 = new Float64Array(6), k2 = new Float64Array(6), k3 = new Float64Array(6), k4 = new Float64Array(6), tmp = new Float64Array(6);
/** f: { mu, j2, cda (Cd*A/m), rho(h), acc, dir: null = tangential, or RTN triple } */
function deriv(y, f, o) {
  const x = y[0], yy = y[1], z = y[2], vx = y[3], vy = y[4], vz = y[5];
  const r2 = x * x + yy * yy + z * z, r = Math.sqrt(r2), r3 = r2 * r, k = -f.mu / r3;
  let ax = k * x, ay = k * yy, az = k * z;
  if (f.j2) {
    const z2 = (z * z) / r2, g = K2 / (r2 * r3);
    ax += g * x * (1 - 5 * z2); ay += g * yy * (1 - 5 * z2); az += g * z * (3 - 5 * z2);
  }
  if (f.cda > 0) {
    const ux = vx + WE * yy, uy = vy - WE * x, c = -0.5 * f.rho(r - RE) * f.cda * Math.sqrt(ux * ux + uy * uy + vz * vz);
    ax += c * ux; ay += c * uy; az += c * vz;
  }
  if (f.acc !== 0) {
    if (!f.dir) { const c = f.acc / Math.sqrt(vx * vx + vy * vy + vz * vz); ax += c * vx; ay += c * vy; az += c * vz; }
    else {
      const R0 = x / r, R1 = yy / r, R2 = z / r;
      let N0 = yy * vz - z * vy, N1 = z * vx - x * vz, N2 = x * vy - yy * vx; const n = Math.sqrt(N0 * N0 + N1 * N1 + N2 * N2); N0 /= n; N1 /= n; N2 /= n;
      const T0 = N1 * R2 - N2 * R1, T1 = N2 * R0 - N0 * R2, T2 = N0 * R1 - N1 * R0, d = f.dir;
      ax += f.acc * (d[0] * R0 + d[1] * T0 + d[2] * N0); ay += f.acc * (d[0] * R1 + d[1] * T1 + d[2] * N1); az += f.acc * (d[0] * R2 + d[1] * T2 + d[2] * N2);
    }
  }
  o[0] = vx; o[1] = vy; o[2] = vz; o[3] = ax; o[4] = ay; o[5] = az;
}
export function rk4(y, dt, f) {
  deriv(y, f, k1);
  for (let i = 0; i < 6; i++) tmp[i] = y[i] + 0.5 * dt * k1[i];
  deriv(tmp, f, k2);
  for (let i = 0; i < 6; i++) tmp[i] = y[i] + 0.5 * dt * k2[i];
  deriv(tmp, f, k3);
  for (let i = 0; i < 6; i++) tmp[i] = y[i] + dt * k3[i];
  deriv(tmp, f, k4);
  for (let i = 0; i < 6; i++) y[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
}
export const pack = (r, v) => Float64Array.from([r[0], r[1], r[2], v[0], v[1], v[2]]);
export const unpack = (y) => ({ r: [y[0], y[1], y[2]], v: [y[3], y[4], y[5]] });
export function coast(y, T, f, h = 30) { const n = Math.max(1, Math.ceil(Math.abs(T) / h - 1e-9)); for (let i = 0; i < n; i++) rk4(y, T / n, f); return y; }

// ---------- low-thrust raise ----------
export const CRAFT = { mass: 20, isp: 1200, cd: 2.2, area: 0.15, inc: 97.6 * D2R, raan: 55 * D2R, u0: -40 * D2R };
export const RAISE0 = { thrust: 2e-3, start: 400e3, target: 550e3, activity: 'mean', gated: true, share: 0.9, drag: true };
export const STEP = 10;

export class Raise {
  constructor(cfg = RAISE0, init = null) {
    this.cfg = { ...cfg }; this.t = 0; this.m = init?.m ?? CRAFT.mass; this.m0 = this.m; this.dv = 0; this.dragDv = 0; this.on = 0; this.done = false; this.frac = 0;
    this.tc = init?.tc ?? EPOCH.tc; this.isp = init?.isp ?? CRAFT.isp; this.cda = init?.cda ?? CRAFT.cd * CRAFT.area; this.sunFix = init?.sun ?? null;
    const st = init?.state ?? meanState(RE + cfg.start, CRAFT.inc, CRAFT.raan, CRAFT.u0);
    this.y = pack(st.r, st.v); this.f = { mu: MU, j2: true, cda: 0, rho: null, acc: 0, dir: null };
    this.a0 = this.a = meanA(st.r, st.v); this.set(cfg);
  }
  set(c) {
    if (!this.f.rho || (c.activity && c.activity !== this.cfg.activity)) this.f.rho = densityTable(ACTIVITY[c.activity ?? this.cfg.activity]);
    Object.assign(this.cfg, c); this.done = this.a >= RE + this.cfg.target;
  }
  sun() { return this.sunFix ?? sunDir(this.tc + this.t / CENT); }
  geometry() {
    const { r, v } = unpack(this.y), R = norm(r), h = cross(r, v), hh = norm(h), N = mul(h, 1 / hh), s = this.sun();
    const sn = dot(s, N), beta = Math.asin(Math.max(-1, Math.min(1, sn))), noon = unit(sub(s, mul(N, sn))), side = cross(N, noon);
    return { r, v, R, N, s, beta, noon, w: hh / (R * R), th: Math.atan2(dot(r, side), dot(r, noon)), half: halfWindow(R, beta, this.cfg.gated, this.cfg.share) };
  }
  step(dt = STEP) {
    const g = this.geometry(), f = this.f, c = this.cfg;
    // share of this step spent inside the thrust arc
    const span = g.w * dt; let frac = 1;
    if (g.half < Math.PI) {
      const ov = (o) => Math.max(0, Math.min(g.th + span, g.half + o) - Math.max(g.th, -g.half + o));
      frac = Math.min(1, (ov(0) + ov(2 * Math.PI)) / span);
    }
    if (this.done) frac = 0;
    f.cda = c.drag ? this.cda / this.m : 0; f.acc = (frac * c.thrust) / this.m;
    if (f.cda > 0) { const u = [g.v[0] + WE * g.r[1], g.v[1] - WE * g.r[0], g.v[2]]; this.dragDv += 0.5 * f.rho(g.R - RE) * f.cda * dot(u, u) * dt; }
    rk4(this.y, dt, f);
    this.dv += f.acc * dt; this.m -= (frac * c.thrust * dt) / (this.isp * G0); this.on += frac * dt; this.t += dt; this.frac = frac;
    const s = unpack(this.y); this.a = meanA(s.r, s.v);
    if (this.a >= RE + c.target) this.done = true;
  }
  /** Closed-form estimate of what remains. */
  estimate() {
    const c = this.cfg, g = this.geometry(), at = RE + c.target, dv = Math.max(0, vcirc(this.a) - vcirc(at));
    const duty = halfWindow(this.a, g.beta, c.gated, c.share) / Math.PI, lt = lowThrust(dv, c.thrust, this.m, this.isp);
    const dragAcc = c.drag ? 0.5 * density(meanRadius(this.a, CRAFT.inc) - RE, ACTIVITY[c.activity]) * (this.cda / this.m) * (MU / this.a) : 0;
    return { dv, duty, t: lt.t / duty, prop: lt.prop, dragAcc, acc: c.thrust / this.m };
  }
}

// ---------- collision probability ----------
/** erfc to about 1e-15 relative in the tail. */
export function erfc(x) {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) {
    // series for erf: (2/sqrt(pi)) exp(-x^2) sum 2^n x^(2n+1) / (1*3*5*...)
    let t = x, s = x;
    for (let n = 1; n < 200; n++) { t *= (2 * x * x) / (2 * n + 1); s += t; if (t < 1e-17 * s) break; }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * s;
  }
  if (x > 27) return 0;
  let c = x; // continued fraction, evaluated from the tail
  for (let n = 80; n >= 1; n--) c = x + (n / 2) / c;
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * c);
}
const erf = (x) => (x < 0 ? -(1 - erfc(-x)) : 1 - erfc(x));
function strip(lo, hi, m, s) {
  const a = (lo - m) / (s * Math.SQRT2), b = (hi - m) / (s * Math.SQRT2);
  if (a > 0) return 0.5 * (erfc(a) - erfc(b));
  if (b < 0) return 0.5 * (erfc(-b) - erfc(-a));
  return 0.5 * (erf(b) - erf(a));
}
/** Principal axes of a 2x2 covariance [xx, xy, yy]. */
export function principal([xx, xy, yy]) {
  const th = 0.5 * Math.atan2(2 * xy, xx - yy), mid = 0.5 * (xx + yy), d = Math.hypot(0.5 * (xx - yy), xy);
  return { th, s1: Math.sqrt(mid + d), s2: Math.sqrt(Math.max(0, mid - d)) };
}
/** Foster 2D integral: Gauss-Chebyshev across the wide axis, erfc across the narrow one. */
export function circlePc(miss, cov, R, scale = 1, tol = 1e-9) {
  const p = principal(cov), c = Math.cos(p.th), s = Math.sin(p.th), k = Math.sqrt(scale);
  const m0 = c * miss[0] + s * miss[1], m1 = -s * miss[0] + c * miss[1], s0 = p.s1 * k, s1 = p.s2 * k;
  let prev = null;
  for (let n = 32; ; n *= 2) {
    let sum = 0;
    for (let i = 1; i <= n; i++) {
      const t = (i * Math.PI) / (n + 1), x = R * Math.cos(t), h = R * Math.sin(t), z = (x - m0) / s0;
      sum += (Math.exp(-0.5 * z * z) / (s0 * Math.sqrt(2 * Math.PI))) * strip(-h, h, m1, s1) * h;
    }
    const val = (sum * Math.PI) / (n + 1);
    if ((prev !== null && Math.abs(val - prev) <= tol * Math.abs(val)) || n >= 8192) return val;
    prev = val;
  }
}
export function rtnCov(r, v, sig) {
  const B = rtn(r, v), C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += sig[k] * sig[k] * B[k][i] * B[k][j];
  return C;
}
const quad = (a, C, b) => dot(a, [dot(C[0], b), dot(C[1], b), dot(C[2], b)]);
export const proj = (X, Y, C) => [quad(X, C, X), quad(X, C, Y), quad(Y, C, Y)];
export function plane(r1, v1, r2, v2) {
  const dr = sub(r2, r1), dv = sub(v2, v1), speed = norm(dv), z = mul(dv, 1 / speed);
  let x = sub(dr, mul(z, dot(dr, z)));
  if (norm(x) <= 1e-12 * Math.max(1, norm(dr))) { const i = [0, 1, 2].reduce((b, j) => (Math.abs(z[j]) < Math.abs(z[b]) ? j : b), 0), e = [0, 0, 0]; e[i] = 1; x = cross(z, e); }
  x = unit(x); const y = cross(z, x);
  return { x, y, z, speed, miss: [dot(x, dr), dot(y, dr)] };
}
export function pc2d(r1, v1, C1, r2, v2, C2, R, full = true) {
  const P = plane(r1, v1, r2, v2), C = C1.map((row, i) => row.map((c, j) => c + C2[i][j])), cov = proj(P.x, P.y, C);
  const pc = circlePc(P.miss, cov, R, 1, full ? 1e-9 : 1e-5);
  const out = { ...P, C, cov, pc, dist: Math.hypot(P.miss[0], P.miss[1]) };
  if (!full) return out;
  const [a, b, c] = cov, [mx, my] = P.miss, det = a * c - b * b, pr = principal(cov);
  out.mahal = Math.sqrt((c * mx * mx - 2 * b * mx * my + a * my * my) / det);
  out.diluted = circlePc(P.miss, cov, R, 1.02) < circlePc(P.miss, cov, R, 0.98);
  const dur = (2 * (3 * Math.sqrt(quad(P.z, C, P.z)) + R)) / P.speed;
  const per = Math.min(...[[r1, v1], [r2, v2]].map(([r, v]) => 2 * Math.PI * Math.sqrt(oscA(r, v) ** 3 / MU)));
  const turn = Math.max(...[[r1, v1, C1], [r2, v2, C2]].map(([r, v, K]) => { const u = unit(v); return (quad(u, K, u) * norm(v)) / norm(r) / P.speed; }));
  out.usable = dur <= 0.01 * per && turn / pr.s2 <= 0.5;
  // largest Pc over a scale of the covariance
  if (out.dist <= R) out.max = 1;
  else {
    let lo = Math.log((out.mahal ** 2) / 2) - 4, hi = lo + 8; const f = (l) => circlePc(P.miss, cov, R, Math.exp(l), 1e-6);
    for (let i = 0; i < 40; i++) { const p = hi - 0.618 * (hi - lo), q = lo + 0.618 * (hi - lo); if (f(p) > f(q)) hi = q; else lo = p; }
    out.max = f(0.5 * (lo + hi));
  }
  return out;
}

// ---------- conjunction ----------
export const DIRS = { '+T': [0, 1, 0], '−T': [0, -1, 0], '+R': [1, 0, 0], '−R': [-1, 0, 0], '+N': [0, 0, 1], '−N': [0, 0, -1] };
export const PC_LIMIT = 1e-4, PC_GOAL = 1e-5, HBR = 5, MAXLEAD = 48 * 3600, GRID = 10, DVMAX = 0.2;
export const CASES = {
  cross: { label: 'Crossing debris', angle: 70, u: 35, miss: [45, 0, 220], s1: [20, 150, 15], s2: [45, 400, 35] },
  headon: { label: 'Near head-on', angle: 150, u: 60, miss: [-30, 0, 90], s1: [20, 150, 15], s2: [40, 350, 40] },
  oblique: { label: 'Shallow crossing', angle: 30, u: 10, miss: [60, 0, -260], s1: [25, 200, 20], s2: [60, 500, 50] },
};
const FJ2 = () => ({ mu: MU, j2: true, cda: 0, rho: null, acc: 0, dir: null });

/** Short two-body arc (universal f and g), for refining closest approach. */
export function kepler(r, v, dt) {
  const R = norm(r), a = oscA(r, v), n = Math.sqrt(MU / a ** 3), sa = Math.sqrt(a), sig = dot(r, v) / Math.sqrt(MU);
  let E = n * dt;
  for (let i = 0; i < 8; i++) E -= (E + (sig / sa) * (1 - Math.cos(E)) - (1 - R / a) * Math.sin(E) - n * dt) / (1 + (sig / sa) * Math.sin(E) - (1 - R / a) * Math.cos(E));
  const c = Math.cos(E), s = Math.sin(E), f = 1 - (a / R) * (1 - c), g = dt + (s - E) / n;
  const r1 = add(mul(r, f), mul(v, g)), R1 = norm(r1), fd = (-Math.sqrt(MU * a) * s) / (R * R1), gd = 1 - (a / R1) * (1 - c);
  return { r: r1, v: add(mul(r, fd), mul(v, gd)) };
}
export function tca(A, B) {
  let t = 0, a = A, b = B;
  for (let i = 0; i < 8; i++) {
    const dr = sub(b.r, a.r), dv = sub(b.v, a.v), st = -dot(dr, dv) / dot(dv, dv);
    t += st; a = kepler(A.r, A.v, t); b = kepler(B.r, B.v, t);
    if (Math.abs(st) < 1e-9) break;
  }
  return { dt: t, a, b };
}

export function makeCase(key, k = 1) {
  const c = CASES[key], A = meanState(RE + 550e3, CRAFT.inc, CRAFT.raan, c.u * D2R), B3 = rtn(A.r, A.v);
  const th = c.angle * D2R, V = norm(A.v), v2 = add(mul(B3[1], V * Math.cos(th)), mul(B3[2], V * Math.sin(th)));
  const z = unit(sub(v2, A.v)); let off = add(mul(B3[0], c.miss[0]), add(mul(B3[1], c.miss[1]), mul(B3[2], c.miss[2])));
  off = sub(off, mul(z, dot(off, z)));
  const S = { r: add(A.r, off), v: v2 };
  return buildCase(key, A, S, { s1: c.s1.map((x) => x * k), s2: c.s2.map((x) => x * k) });
}
/** Nominal history before closest approach, for a case. */
export function history(A, max = MAXLEAD) {
  const n = Math.round(max / GRID), hist = new Float64Array((n + 1) * 6), y = pack(A.r, A.v), f = FJ2();
  hist.set(y, 0);
  for (let i = 1; i <= n; i++) { rk4(y, -GRID, f); hist.set(y, i * 6); }
  return hist;
}
/** cov: { s1, s2 } RTN sigmas, or { R1, s2 } with a full 3x3 primary covariance in RTN axes. */
export function buildCase(key, A, S, cov, hist = history(A)) {
  const z = unit(sub(S.v, A.v)), C = { key, A, S, ...cov, hist, frame: [unit(cross(unit(A.r), z)), null, z], cache: new Map() };
  C.frame[1] = cross(z, C.frame[0]); // y: radial direction projected on the plane
  C.before = assess(C, A);
  return C;
}
function fullCov(r, v, M) {
  const B = rtn(r, v), C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[i][j] += B[a][i] * M[a][b] * B[b][j];
  return C;
}
export function assess(C, A, full = true) {
  const q = tca(A, C.S), o = pc2d(q.a.r, q.a.v, C.R1 ? fullCov(q.a.r, q.a.v, C.R1) : rtnCov(q.a.r, q.a.v, C.s1), q.b.r, q.b.v, rtnCov(q.b.r, q.b.v, C.s2), HBR, full);
  const dr = sub(q.b.r, q.a.r), [X, Y] = C.frame;
  return Object.assign(o, { dt: q.dt, at: [dot(X, dr), dot(Y, dr)], fcov: proj(X, Y, o.C), rtnMiss: rtn(q.a.r, q.a.v).map((e) => dot(e, dr)) });
}
export const burnTime = (dv, F = RAISE0.thrust) => (dv * CRAFT.mass) / F;
/** State change at the nominal closest approach from a finite burn starting `lead` seconds before it. */
export function burnShift(C, lead, dv, dir, F = RAISE0.thrust) {
  const i = Math.round(lead / GRID), L = i * GRID, y0 = C.hist.slice(i * 6, i * 6 + 6), f = FJ2();
  const dur = Math.min(L, burnTime(dv, F));
  if (dur <= 0) return new Float64Array(6);
  const base = coast(Float64Array.from(y0), L, f, GRID), y = y0;
  f.acc = F / CRAFT.mass; f.dir = dir; coast(y, dur, f, GRID); f.acc = 0;
  if (L - dur > 1e-9) coast(y, L - dur, f, GRID);
  return y.map((x, j) => x - base[j]);
}
export const shifted = (C, d, k = 1) => ({ r: C.A.r.map((x, j) => x + k * d[j]), v: C.A.v.map((x, j) => x + k * d[j + 3]) });
export const after = (C, lead, dv, dir) => assess(C, shifted(C, burnShift(C, lead, dv, DIRS[dir])));

/** Smallest dv meeting the goal, by geometric scan and bisection. */
export function smallest(pcOf, goal = PC_GOAL, max = DVMAX) {
  let lo = 0;
  for (let dv = 1e-3; ; dv = Math.min(max, dv * 1.6)) {
    if (pcOf(dv) <= goal) {
      let hi = dv;
      for (let i = 0; i < 12; i++) { const m = 0.5 * (lo + hi); if (pcOf(m) <= goal) hi = m; else lo = m; }
      return hi;
    }
    if (dv >= max) return null;
    lo = dv;
  }
}
/** Response per m/s for each axis, from a propagated 2 cm/s burn. */
export const PROBE = 0.02;
export function response(C, lead) {
  if (!C.cache.has(lead)) C.cache.set(lead, probe(C, lead));
  return C.cache.get(lead);
}
function probe(C, lead) {
  const ax = ['+R', '+T', '+N'].map((d) => burnShift(C, lead, PROBE, DIRS[d]).map((x) => x / PROBE));
  return (dir, dv) => { const d = DIRS[dir], j = d.findIndex((x) => x !== 0); return shifted(C, ax[j], d[j] * dv); };
}
export function recommend(C, lead, resp = response(C, lead)) {
  const max = Math.min(DVMAX, (0.5 * lead * RAISE0.thrust) / CRAFT.mass);
  const rows = Object.keys(DIRS).map((dir) => ({ dir, dv: smallest((dv) => assess(C, resp(dir, dv), false).pc, PC_GOAL, max) }));
  let best = rows.filter((r) => r.dv !== null).sort((a, b) => a.dv - b.dv)[0] ?? null;
  if (best) { // confirm on the full propagation, rounded up to 0.1 mm/s
    let dv = Math.ceil(best.dv * 1e4) / 1e4, o = after(C, lead, dv, best.dir);
    for (let i = 0; i < 10 && o.pc > PC_GOAL; i++) { dv = Math.ceil(dv * 1.03 * 1e4) / 1e4; o = after(C, lead, dv, best.dir); }
    best = dv <= max && o.pc <= PC_GOAL ? { dir: best.dir, dv, pc: o.pc, dist: o.dist } : null;
  }
  return { rows, best, max };
}
