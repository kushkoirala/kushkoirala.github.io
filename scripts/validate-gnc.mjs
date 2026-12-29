// Compares the browser port (src/gnc/core.js in JS, controller and MEKF in C++/WebAssembly) with reference outputs from attitudekit.
// usage: node scripts/validate-gnc.mjs <reference.json> [out.json]
import fs from 'node:fs';
import { makeBody, integrate, makeAllocator, allocate, A_of, makeBdot, bdot, makeSunLaw, sunLaw, unload, magField, gravityGradient } from '../src/gnc/core.js';
import { createFsw, makeController, control, makeMekf, mekfStep, sigma } from '../src/gnc/fsw.js';
import { qdcm } from '../src/gnc/math.js';

const R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { J, axes, Js, dt } = R;
const diff = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
const qdiff = (a, b) => Math.min(diff(a, b), diff(a, b.map((x) => -x)));

const body = makeBody(J, axes, Js);
const fsw = createFsw();
const c = makeController(fsw, { J, bw: 0.03, zeta: 0.7, Ti: 60, iLim: 1e-3, tLim: 4e-3, dt });
const al = makeAllocator(axes, 5e-3, 0.1, dt);
let y = R.y0.slice(), dq = 0, dw = 0, dh = 0;
for (let k = 0; k < 800; k++) {
  const q = y.slice(0, 4), w = y.slice(4, 7), h = y.slice(7);
  if (k % 40 === 0) { const r = R.loop[k / 40]; dq = Math.max(dq, qdiff(q, r.slice(0, 4))); dw = Math.max(dw, diff(w, r.slice(4, 7))); dh = Math.max(dh, diff(h, r.slice(7))); }
  const T = control(c, q, w, R.qc, R.wc, A_of(axes, h));
  y = integrate(body, y, R.T, allocate(al, T, h, [false, k >= 400, false, false]), dt);
}
const b = makeBdot({ k: 4e6, mmax: 5, tau: 1, dt });
let db = 0; for (const [B, m] of R.bdot) db = Math.max(db, diff(bdot(b, B), m));
const L = makeSunLaw({ J, bw: 0.03, zeta: 0.7, maxRate: 0.015, searchRate: 0.005, tLim: 4e-3, tau: 5, dt });
let ds = 0; for (const [m, T] of R.sun) ds = Math.max(ds, diff(sunLaw(L, m, [0.004, -0.003, 0.002], [0.01, 0, -0.01]), T));
const du = diff(unload(R.unload.hb, R.unload.B, 0.005, 5), R.unload.m);
const f = makeMekf(fsw, { sv: 5e-6, su: 2e-7, cross: 5e-5, roll: 3e-4, s0: 3e-4, b0: 5e-5, dt });
let kq = 0, kb = 0, ks = 0;
for (const [g, m, q, o] of R.mekf) {
  mekfStep(f, g, m);
  if (q) { kq = Math.max(kq, qdiff(f.q, q)); kb = Math.max(kb, diff(f.b, o.slice(0, 3))); for (let i = 0; i < 6; i++) ks = Math.max(ks, Math.abs(sigma(f, i) / o[3 + i] - 1)); }
}
const dB = diff(magField(R.env.r, R.env.t), R.env.B), dg = diff(gravityGradient(R.env.r, qdcm(R.qc), J), R.env.gg);
const rows = [
  ['Closed loop, 200 s (plant + PID + allocation, wheel dropped at 100 s): quaternion', dq, '', 1e-9],
  ['Closed loop: body rate', dw, 'rad/s', 1e-9],
  ['Closed loop: wheel momentum', dh, 'N·m·s', 1e-9],
  ['B-dot dipole', db, 'A·m²', 1e-6],
  ['Sun acquisition torque', ds, 'N·m', 1e-12],
  ['Momentum unloading dipole', du, 'A·m²', 1e-9],
  ['MEKF quaternion', kq, '', 1e-10],
  ['MEKF gyro bias', kb, 'rad/s', 1e-12],
  ['MEKF 1σ (relative)', ks, '', 1e-6],
  ['Magnetic field', dB, 'T', 1e-9],
  ['Gravity-gradient torque', dg, 'N·m', 1e-15],
].map(([name, err, unit, tol]) => ({ name, err, unit, tol, ok: err <= tol }));
console.table(rows);
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(rows, null, 1));
if (rows.some((r) => !r.ok)) process.exit(1);
