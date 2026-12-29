// Orbit determination from simulated GNSS position fixes: batch least squares, a sequential filter, and covariance prediction.
import { MU, RE, J2, CRAFT, meanState, rk4, pack, unpack, rtn } from './orbit.js';

export const H = 20; // integration step, s
const F = { mu: MU, j2: true, cda: 0, rho: null, acc: 0, dir: null };
export const OD0 = { method: 'filter', sigma: 5, arc: 6, every: 60, gap: 25, gapAt: 0.45, q: 2e-11, outliers: false, seed: 7 };
export const PRIOR = [1000, 1000, 1000, 1, 1, 1];
const EDIT = 5;

export function rng(seed) {
  let s = seed >>> 0;
  const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { u, n: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) };
}

// ---------- small dense algebra, row-major ----------
export const eye = () => { const m = new Float64Array(36); for (let i = 0; i < 6; i++) m[i * 7] = 1; return m; };
export function mm(A, B) { const C = new Float64Array(36); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const a = A[i * 6 + k]; for (let j = 0; j < 6; j++) C[i * 6 + j] += a * B[k * 6 + j]; } return C; }
/** A P A^T */
export function sandwich(A, P) {
  const T = mm(A, P), C = new Float64Array(36);
  for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) { let s = 0; for (let k = 0; k < 6; k++) s += T[i * 6 + k] * A[j * 6 + k]; C[i * 6 + j] = C[j * 6 + i] = s; }
  return C;
}
export function chol(A, n) {
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
    L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-300)) : s / L[j * n + j];
  }
  return L;
}
export function csolve(L, b, n) {
  const x = Float64Array.from(b);
  for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) x[i] -= L[i * n + k] * x[k]; x[i] /= L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= L[k * n + i] * x[k]; x[i] /= L[i * n + i]; }
  return x;
}
export function quadf(e, P, n) { const x = csolve(chol(P, n), e, n); let s = 0; for (let i = 0; i < n; i++) s += e[i] * x[i]; return s; }
const block3 = (P) => [P[0], P[1], P[2], P[6], P[7], P[8], P[12], P[13], P[14]];
export const mat3 = (P) => [[P[0], P[1], P[2]], [P[6], P[7], P[8]], [P[12], P[13], P[14]]];
function rot6(y, inv) {
  const { r, v } = unpack(y), B = rtn(r, v), M = new Float64Array(36);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const c = inv ? B[j][i] : B[i][j]; M[i * 6 + j] = M[(i + 3) * 6 + j + 3] = c; }
  return M;
}
export const toRtn = (y, P) => sandwich(rot6(y, false), P);
export const fromRtn = (y, P) => sandwich(rot6(y, true), P);
export const sigRtn = (y, P) => { const Q = toRtn(y, P); return [Math.sqrt(Q[0]), Math.sqrt(Q[7]), Math.sqrt(Q[14])]; };

// ---------- variational equations ----------
const KJ = 1.5 * J2 * MU * RE * RE;
function grad(x, y, z, G) {
  const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), r3 = r2 * r, r5 = r3 * r2, r7 = r5 * r2, z2 = z * z;
  const c = -MU / r3, d = (3 * MU) / r5;
  // a_i = c p_i + f p_i (s_i - 5 z^2/r^2), f = -KJ / r^5
  const f = -KJ / r5, q = (5 * z2) / r2, p = [x, y, z];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const s = (i === 2 ? 3 : 1) - q, e = i === j ? 1 : 0;
    const df = (5 * KJ * p[j]) / r7, ds = -((j === 2 ? 10 * z : 0) / r2) + (10 * z2 * p[j]) / (r2 * r2);
    G[i * 3 + j] = c * e + d * p[i] * p[j] + df * p[i] * s + f * (e * s + p[i] * ds);
  }
}
const G0m = new Float64Array(9), G1m = new Float64Array(9), G2m = new Float64Array(9);
const S1 = new Float64Array(36), S2 = new Float64Array(36), S3 = new Float64Array(36), S4 = new Float64Array(36), ST = new Float64Array(36), YM = new Float64Array(6);
function dv(S, G, o) {
  for (let j = 0; j < 18; j++) o[j] = S[j + 18];
  for (let i = 0; i < 3; i++) { const a = G[i * 3], b = G[i * 3 + 1], c = G[i * 3 + 2]; for (let j = 0; j < 6; j++) o[18 + i * 6 + j] = a * S[j] + b * S[6 + j] + c * S[12 + j]; }
}
/** Advance state y and transition S by h. */
export function stepStm(y, S, h) {
  grad(y[0], y[1], y[2], G0m);
  YM.set(y); rk4(YM, h / 2, F); grad(YM[0], YM[1], YM[2], G1m);
  rk4(y, h, F); grad(y[0], y[1], y[2], G2m);
  dv(S, G0m, S1);
  for (let i = 0; i < 36; i++) ST[i] = S[i] + 0.5 * h * S1[i];
  dv(ST, G1m, S2);
  for (let i = 0; i < 36; i++) ST[i] = S[i] + 0.5 * h * S2[i];
  dv(ST, G1m, S3);
  for (let i = 0; i < 36; i++) ST[i] = S[i] + h * S3[i];
  dv(ST, G2m, S4);
  for (let i = 0; i < 36; i++) S[i] += (h / 6) * (S1[i] + 2 * S2[i] + 2 * S3[i] + S4[i]);
}
/** White acceleration noise of density q (isotropic): q [[h^3/3, h^2/2], [h^2/2, h]]. */
export function addQ(P, q, h) {
  for (let i = 0; i < 3; i++) { P[i * 7] += (q * h ** 3) / 3; P[i * 7 + 3] += (q * h * h) / 2; P[i * 7 + 18] += (q * h * h) / 2; P[i * 7 + 21] += q * h; }
}
function kick(y, q, h, R) {
  if (q <= 0) return;
  const a = Math.sqrt((q * h ** 3) / 3), b = ((q * h * h) / 2) / a, c = Math.sqrt(q * h - b * b);
  for (let i = 0; i < 3; i++) { const n1 = R.n(), n2 = R.n(); y[i] += a * n1; y[i + 3] += b * n1 + c * n2; }
}
/** Carry state and covariance forward T seconds. */
export function predict(y0, P0, T, q, h = H) {
  const y = Float64Array.from(y0); let P = Float64Array.from(P0);
  const n = Math.ceil(T / h - 1e-9);
  for (let i = 0; i < n; i++) { const S = eye(); stepStm(y, S, T / n); P = sandwich(S, P); addQ(P, q, T / n); }
  return { y, P };
}

// ---------- truth ----------
export const MAXARC = 12 * 3600, HORIZON = 3 * 86400;
let nominal = null;
/** Noiseless nominal orbit; index MAXARC/H is t = 0. */
export function nominalTruth() {
  if (nominal) return nominal;
  const st = meanState(RE + 550e3, CRAFT.inc, CRAFT.raan, 0.3), y = pack(st.r, st.v), n = (MAXARC + HORIZON) / H + 10;
  nominal = new Float64Array((n + 1) * 6); nominal.set(y, 0);
  for (let i = 1; i <= n; i++) { rk4(y, H, F); nominal.set(y, i * 6); }
  return nominal;
}
export const I0 = MAXARC / H;
function truth(q, seed) {
  const N = nominalTruth(); if (q <= 0) return N;
  const R = rng(seed * 7919 + 1), T = new Float64Array(N.length), y = N.slice(0, 6); T.set(y, 0);
  for (let i = 1; i < N.length / 6; i++) { rk4(y, H, F); kick(y, q, H, R); T.set(y, i * 6); }
  return T;
}
const row = (T, i) => T.slice(i * 6, i * 6 + 6);

// ---------- estimators ----------
/** Reference states and transitions over the arc. */
export function linearise(x0, n, k) {
  const y = Float64Array.from(x0), X = [Float64Array.from(y)], phi = [], cum = [eye()];
  for (let i = 0; i < n; i++) {
    const S = eye(); for (let j = 0; j < k; j++) stepStm(y, S, H);
    phi.push(S); cum.push(mm(S, cum[i])); X.push(Float64Array.from(y));
  }
  return { X, phi, cum };
}
function states(x0, n, k) {
  const y = Float64Array.from(x0), X = [Float64Array.from(y)];
  for (let i = 0; i < n; i++) { for (let j = 0; j < k; j++) rk4(y, H, F); X.push(Float64Array.from(y)); }
  return X;
}
/** Gauss-Newton weighted least squares with an a priori, in columns scaled by the a priori sigmas. */
export function batch(xbar, Z, use, sig, k) {
  const n = Z.length - 1; let x = Float64Array.from(xbar), lin = linearise(x, n, k), X = lin.X, it = 0, P, done = false;
  for (it = 1; it <= 15; it++) {
    if (it === 3) { lin = linearise(x, n, k); X = lin.X; }
    const N = eye(), b = new Float64Array(6);
    for (let j = 0; j < 6; j++) b[j] = (xbar[j] - x[j]) / PRIOR[j];
    for (let i = 0; i <= n; i++) {
      if (!use[i]) continue;
      const C = lin.cum[i];
      for (let a = 0; a < 3; a++) {
        const h = [0, 1, 2, 3, 4, 5].map((j) => (C[a * 6 + j] * PRIOR[j]) / sig), r = (Z[i][a] - X[i][a]) / sig;
        for (let p = 0; p < 6; p++) { b[p] += h[p] * r; for (let s = 0; s < 6; s++) N[p * 6 + s] += h[p] * h[s]; }
      }
    }
    const L = chol(N, 6), d = csolve(L, b, 6); P = new Float64Array(36);
    for (let j = 0; j < 6; j++) { const e = new Float64Array(6); e[j] = 1; const c = csolve(L, e, 6); for (let i = 0; i < 6; i++) P[i * 6 + j] = c[i] * PRIOR[i] * PRIOR[j]; }
    let small = true;
    for (let j = 0; j < 6; j++) { x[j] += d[j] * PRIOR[j]; if (Math.abs(d[j] * PRIOR[j]) > 1e-2 * Math.sqrt(P[j * 7])) small = false; }
    X = states(x, n, k);
    if (small && it >= 3) { done = true; break; }
  }
  return { x, P, X, it: Math.min(it, 15), done };
}
/** Sequential filter on deviations from a reference, one scalar update per axis. */
export function filter(xbar, lin, Z, use, sig, q, dt, edit) {
  let d = Float64Array.from(xbar, (v, j) => v - lin.X[0][j]), P = new Float64Array(36);
  for (let j = 0; j < 6; j++) P[j * 7] = PRIOR[j] ** 2;
  const out = [];
  for (let i = 0; i < Z.length; i++) {
    if (i > 0) {
      const S = lin.phi[i - 1], e = new Float64Array(6);
      for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) e[a] += S[a * 6 + b] * d[b];
      d = e; P = sandwich(S, P); addQ(P, q, dt);
    }
    let res = null, nis = null, rej = false;
    if (use[i]) {
      res = [0, 1, 2].map((a) => Z[i][a] - lin.X[i][a] - d[a]);
      const Sm = block3(P); Sm[0] += sig * sig; Sm[4] += sig * sig; Sm[8] += sig * sig;
      nis = quadf(res, Sm, 3);
      rej = edit && res.some((r, a) => Math.abs(r) > EDIT * Math.sqrt(Sm[a * 4]));
      if (!rej) for (let a = 0; a < 3; a++) {
        const s = P[a * 7] + sig * sig, K = [0, 1, 2, 3, 4, 5].map((j) => P[j * 6 + a] / s), rowA = P.slice(a * 6, a * 6 + 6), nu = Z[i][a] - lin.X[i][a] - d[a];
        for (let j = 0; j < 6; j++) { d[j] += K[j] * nu; for (let m = 0; m < 6; m++) P[j * 6 + m] -= K[j] * rowA[m]; }
      }
    }
    out.push({ x: Float64Array.from(d, (v, j) => v + lin.X[i][j]), P, res, nis, rej });
  }
  return out;
}
function errRow(t, x, P, tr) {
  const { r, v } = unpack(tr), B = rtn(r, v), e = Array.from(x, (c, j) => c - tr[j]);
  return { t, err: B.map((b) => b[0] * e[0] + b[1] * e[1] + b[2] * e[2]), sig: sigRtn(x, P), nees: quadf(e, P, 6) };
}

export function determine(cfg, withData = null) {
  const T = truth(cfg.q, cfg.seed), k = cfg.every / H, n = Math.round((cfg.arc * 3600) / cfg.every), i0 = I0 - n * k;
  const R = rng(cfg.seed * 104729 + 3), tr = [], Z = [], use = [];
  for (let i = 0; i <= n; i++) {
    const s = row(T, i0 + i * k); tr.push(s);
    const out = R.u() < 0.03 && cfg.outliers ? 15 : 1;
    Z.push([0, 1, 2].map((a) => s[a] + out * cfg.sigma * R.n()));
    const f = i / n; use.push(!(cfg.gap > 0 && f >= cfg.gapAt && f < cfg.gapAt + cfg.gap / 100));
  }
  const xbar = Float64Array.from(tr[0], (c, j) => c + PRIOR[j] * R.n());
  if (withData) Object.assign(withData, { Z, use, xbar, tr });
  let keep = use.slice(), fit = batch(xbar, Z, keep, cfg.sigma, k);
  for (let pass = 0; pass < 3; pass++) {
    const next = use.map((u, i) => u && [0, 1, 2].every((a) => Math.abs(Z[i][a] - fit.X[i][a]) <= EDIT * cfg.sigma));
    if (next.every((u, i) => u === keep[i])) break;
    keep = next; fit = batch(xbar, Z, keep, cfg.sigma, k);
  }
  const lin = linearise(fit.x, n, k), rows = [];
  let xEnd, PEnd, nisSum = 0, nisN = 0, rej = 0, ss = 0;
  if (cfg.method === 'filter') {
    filter(xbar, lin, Z, use, cfg.sigma, cfg.q, cfg.every, true).forEach((o, i) => {
      const e = errRow((i - n) * cfg.every, o.x, o.P, tr[i]);
      Object.assign(e, { res: o.rej ? null : o.res, nis: o.rej ? null : o.nis });
      if (o.rej) rej++; else if (o.res) { nisSum += o.nis; nisN++; for (let a = 0; a < 3; a++) ss += (Z[i][a] - o.x[a]) ** 2; }
      rows.push(e); xEnd = o.x; PEnd = o.P;
    });
  } else {
    for (let i = 0; i <= n; i++) {
      const P = sandwich(lin.cum[i], fit.P), e = errRow((i - n) * cfg.every, lin.X[i], P, tr[i]);
      e.res = null; e.nis = null;
      if (use[i] && !keep[i]) rej++;
      if (keep[i]) { e.res = [0, 1, 2].map((a) => Z[i][a] - lin.X[i][a]); e.nis = e.res.reduce((s, r) => s + (r / cfg.sigma) ** 2, 0); nisSum += e.nis; nisN++; for (const r of e.res) ss += r * r; }
      rows.push(e); xEnd = lin.X[i]; PEnd = P;
    }
  }
  return { cfg, rows, xEnd, PEnd, rtnEnd: toRtn(xEnd, PEnd), T, nis: nisSum / nisN, used: nisN, rej, rms: Math.sqrt(ss / (3 * nisN)), it: fit.it, done: fit.done,
    nees: rows.reduce((s, r) => s + r.nees, 0) / rows.length, fit };
}

export function stm(y0, T) { const y = Float64Array.from(y0), S = eye(); for (let i = 0; i < T / H; i++) stepStm(y, S, H); return S; }

/** Ephemeris every H seconds and covariance every COV seconds from t = 0. */
export const COV = 600;
export function forecast(sol, span = HORIZON) {
  const n = span / H, eph = new Float64Array((n + 1) * 6), y = Float64Array.from(sol.xEnd), cov = [sol.PEnd], rows = [];
  let P = sol.PEnd; eph.set(y, 0);
  const per = COV / H;
  for (let i = 0; i <= n; i++) {
    if (i % per === 0) { if (i) cov.push(P); rows.push(errRow(i * H, y, P, row(sol.T, I0 + i))); }
    if (i === n) break;
    const S = eye(); stepStm(y, S, H); P = sandwich(S, P); addQ(P, sol.cfg.q, H); eph.set(y, (i + 1) * 6);
  }
  return { eph, cov, rows, q: sol.cfg.q };
}
export function covAt(fc, t) {
  const i = Math.min(fc.cov.length - 1, Math.floor(t / COV)), j = (i * COV) / H;
  return predict(fc.eph.slice(j * 6, j * 6 + 6), fc.cov[i], t - i * COV, fc.q).P;
}
