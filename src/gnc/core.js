// Port of the attitudekit models: rigid body with reaction wheels, environment, and the control laws.
import { add, sub, mul, axpy, dot, cross, norm, unit, clamp, mv, inv3, limitAxes, limitNorm, qerr, qdcm, qfromrot, qnorm } from './math.js';

export const ENV = {
  mu: 3.986004418e14, re: 6378137, we: 7.292115e-5,
  k: 7705525534541912, mEcef: [-0.04674361835957686, 0.1514576839029214, -0.9873578905996635],
  gmst0: 3.094514915622902, sun: [0.9997707763676968, -0.019641728188821136, -0.008520401099059273],
};

export const A_of = (axes, h) => {
  const o = [0, 0, 0];
  for (let i = 0; i < axes.length; i++) { o[0] += axes[i][0] * h[i]; o[1] += axes[i][1] * h[i]; o[2] += axes[i][2] * h[i]; }
  return o;
};

/** Rigid body. J includes the wheels; h is wheel momentum relative to the body. */
export function makeBody(J, axes, Js) {
  const M = J.slice();
  for (const a of axes) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[3 * i + j] -= Js * a[i] * a[j];
  return { J, axes, Js, Minv: inv3(M) };
}

/** One RK4 step. T external torque (body), u net motor torque per wheel. State y = [q4, w3, h...]. */
export function integrate(body, y, T, u, dt) {
  const { J, axes, Js, Minv } = body;
  const nw = axes.length, n = 7 + nw;
  const Te = sub(T, A_of(axes, u));
  const der = (s) => {
    const w = [s[4], s[5], s[6]];
    const H = add(mv(J, w), A_of(axes, s.slice(7)));
    const wd = mv(Minv, sub(Te, cross(w, H)));
    const d = new Array(n);
    d[0] = 0.5 * (-s[1] * w[0] - s[2] * w[1] - s[3] * w[2]);
    d[1] = 0.5 * (s[0] * w[0] + s[2] * w[2] - s[3] * w[1]);
    d[2] = 0.5 * (s[0] * w[1] + s[3] * w[0] - s[1] * w[2]);
    d[3] = 0.5 * (s[0] * w[2] + s[1] * w[1] - s[2] * w[0]);
    d[4] = wd[0]; d[5] = wd[1]; d[6] = wd[2];
    for (let i = 0; i < nw; i++) d[7 + i] = u[i] - Js * dot(axes[i], wd);
    return d;
  };
  const st = (k, f) => { const s = new Array(n); for (let i = 0; i < n; i++) s[i] = y[i] + f * k[i]; return s; };
  const k1 = der(y), k2 = der(st(k1, dt / 2)), k3 = der(st(k2, dt / 2)), k4 = der(st(k3, dt));
  const o = new Array(n);
  for (let i = 0; i < n; i++) o[i] = y[i] + (dt / 6) * (k1[i] + 2 * (k2[i] + k3[i]) + k4[i]);
  const q = qnorm(o);
  o[0] = q[0]; o[1] = q[1]; o[2] = q[2]; o[3] = q[3];
  return o;
}

/** Net rotor torque: Coulomb friction and momentum limit. */
export function wheelTorque(drive, h, coulomb, hmax, dt) {
  let hd = drive - coulomb * Math.sign(h);
  if (h * (h + hd * dt) <= 0) {
    if (Math.abs(drive) <= coulomb) hd = -h / dt;
    else if (Math.abs(h) <= 1e-12 * hmax) hd = drive - coulomb * Math.sign(drive);
  }
  if (Math.abs(h) >= hmax && Math.sign(hd) === Math.sign(h)) hd = 0;
  return hd;
}

export function gravityGradient(r, C, J, mu = ENV.mu) {
  const R = norm(r), rb = mv(C, mul(r, 1 / R));
  return mul(cross(rb, mv(J, rb)), (3 * mu) / (R * R * R));
}
export function magField(r, t) {
  const g = ENV.gmst0 + ENV.we * t, c = Math.cos(g), s = Math.sin(g), e = ENV.mEcef;
  const m = [c * e[0] - s * e[1], s * e[0] + c * e[1], e[2]];
  const R = norm(r), rh = mul(r, 1 / R);
  return mul(sub(mul(rh, 3 * dot(m, rh)), m), ENV.k / (R * R * R));
}
/** Circular Keplerian orbit. */
export function makeOrbit(alt, inc, raan, u0) {
  const a = ENV.re + alt, n = Math.sqrt(ENV.mu / (a * a * a));
  const P = [Math.cos(raan), Math.sin(raan), 0];
  const Q = [-Math.sin(raan) * Math.cos(inc), Math.cos(raan) * Math.cos(inc), Math.sin(inc)];
  return { a, n, P, Q, N: cross(P, Q), at(t) {
    const u = u0 + n * t, c = Math.cos(u), s = Math.sin(u);
    const r = add(mul(P, a * c), mul(Q, a * s));
    const v = add(mul(P, -a * n * s), mul(Q, a * n * c));
    const along = dot(r, ENV.sun);
    const lit = !(along < 0 && norm(axpy(r, -along, ENV.sun)) < ENV.re);
    return { r, v, lit };
  } };
}

/* ---------------- control laws ---------------- */

const colScale = (J, s) => J.map((x, i) => x * s[i % 3]);

/** PID attitude controller. maxRate (optional) caps the implied rate command (Kp/Kd) e. */
export function makeController({ J, bw, zeta, Ti, iLim, tLim, dt, maxRate = Infinity }) {
  const wc = 2 * Math.PI * bw;
  const Kp = colScale(J, [wc * wc, wc * wc, wc * wc]);
  const Kd = colScale(J, [2 * zeta * wc, 2 * zeta * wc, 2 * zeta * wc]);
  const ke = wc / (2 * zeta);
  return { J, Kp, Kd, KiT: Kp.map((x) => (Ti ? (x / Ti) * dt : 0)), iLim, tLim, ke, maxRate, I: [0, 0, 0] };
}
export function control(c, q, w, qc, wc, hb) {
  const dq = qerr(q, qc);
  let e = [2 * dq[1], 2 * dq[2], 2 * dq[3]];
  const wcb = mv(qdcm(dq), wc);
  const we = sub(w, wcb);
  let sat = false;
  if (c.maxRate < Infinity) {
    const lim = c.maxRate / c.ke;
    if (norm(e) > lim) { e = limitNorm(qrotv(dq), lim); sat = true; }
  }
  if (!sat) { const dI = mv(c.KiT, e); c.I = c.I.map((x, i) => clamp(x + dI[i], -c.iLim, c.iLim)); }
  const fb = sub(sub(mul(mv(c.Kp, e), -1), mv(c.Kd, we)), c.I);
  const ff = cross(wcb, add(mv(c.J, wcb), hb));
  return limitAxes(add(fb, ff), c.tLim);
}
const qrotv = (e) => [2 * e[1], 2 * e[2], 2 * e[3]];

/** Minimum-norm allocation -pinv(A) T with direction-preserving scaling. */
export function makeAllocator(axes, tmax, hmax, dt) {
  const table = [];
  for (let k = -1; k < axes.length; k++) {
    const A = axes.map((a, i) => (i === k ? [0, 0, 0] : a));
    const M = new Array(9).fill(0);
    for (const a of A) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[3 * i + j] += a[i] * a[j];
    const Mi = inv3(M);
    table.push(A.map((a) => [0, 1, 2].map((j) => -(a[0] * Mi[j] + a[1] * Mi[3 + j] + a[2] * Mi[6 + j]))));
  }
  return { axes, table, tmax, hmax, dt };
}
export function allocate(al, T, h, failed) {
  let k = 0, n = 0;
  failed.forEach((f, i) => { if (f) { k = i + 1; n++; } });
  if (n > 1) return h.map(() => 0);
  const m = al.table[k].map((row) => dot(row, T));
  let s = 1;
  m.forEach((x, i) => {
    const a = Math.abs(x);
    if (a > 0) {
      s = Math.min(s, al.tmax / a);
      if (x * h[i] > 0) s = Math.min(s, Math.max(al.hmax - Math.abs(h[i]), 0) / al.dt / a);
    }
  });
  return m.map((x) => clamp(x * s, -al.tmax, al.tmax));
}

/** B-dot detumble on three orthogonal rods. */
export function makeBdot({ k, mmax, tau, dt }) {
  return { k, mmax, dt, alpha: tau > 0 ? 1 - Math.exp(-dt / tau) : 1, prev: null, bd: [0, 0, 0], n: 0 };
}
export function bdot(b, B) {
  if (!b.prev) { b.prev = B; b.n = 1; return [0, 0, 0]; }
  const d = mul(sub(B, b.prev), 1 / b.dt);
  b.bd = b.n < 2 ? d : axpy(b.bd, b.alpha, sub(d, b.bd));
  b.prev = B; b.n = 2;
  return limitAxes(mul(b.bd, -b.k), b.mmax);
}

/** Cross-product momentum unloading. */
export function unload(hb, B, k, mmax) {
  return mul(cross(hb, B), k / dot(B, B)).map((x) => clamp(x, -mmax, mmax));
}

/** Sun acquisition from Sun sensors and gyro. */
export function makeSunLaw({ J, bw, zeta, maxRate, searchRate, tLim, tau, dt }) {
  const wc = 2 * Math.PI * bw;
  return { J, Kd: J.map((x) => x * 2 * zeta * wc), ke: wc / (2 * zeta), maxRate, searchRate, tLim, dt,
    blend: tau > 0 ? 1 - Math.exp(-dt / tau) : 1, s: null, angle: Math.PI, a: [0, 0, 1], search: [1, 0, 0] };
}
export function sunLaw(L, meas, w, hb) {
  let carried = L.s ? unit(mv(qdcm(qfromrot(mul(w, L.dt))), L.s)) : null;
  if (meas) L.s = carried ? unit(axpy(carried, L.blend, sub(meas, carried))) : unit(meas);
  else L.s = carried;
  let cmd;
  if (L.s) {
    const c = cross(L.a, L.s), sn = norm(c);
    L.angle = Math.atan2(sn, dot(L.a, L.s));
    const ax = sn > 1e-9 ? mul(c, 1 / sn) : L.search;
    cmd = limitNorm(mul(ax, L.ke * L.angle), L.maxRate);
  } else cmd = mul(L.search, L.searchRate);
  return limitAxes(add(mv(L.Kd, sub(cmd, w)), cross(w, add(mv(L.J, w), hb))), L.tLim);
}
