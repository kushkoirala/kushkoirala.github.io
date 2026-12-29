// Replays the C++ core's reference vectors through the WebAssembly build.
// usage: node scripts/validate-fsw.mjs <fsw>/tests/data [sil.json out.json]
import fs from 'node:fs';
import { createFsw, solveDescent } from '../src/gnc/fsw.js';

const { buf, call } = createFsw();
const ops = { C: 'ctl_configure', c: 'ctl_step', F: 'mekf_configure', f: 'mekf_step' };
const M = [
  ['c', 'Controller torque', 0, 9, 'N·m', 1e-14], ['c', 'Controller error', 9, 12, 'rad', 1e-13], ['c', 'Controller flags', 12, 14, '', 0],
  ['f', 'MEKF quaternion', 0, 4, '', 1e-12], ['f', 'MEKF rate and bias', 4, 10, 'rad/s', 1e-13], ['f', 'MEKF 1σ (relative)', 10, 16, '', 1e-9, true], ['f', 'MEKF flags', 16, 20, '', 0],
].map(([op, name, a, b, unit, tol, rel]) => ({ op, name, a, b, unit, tol, rel, err: 0 }));
let steps = 0;
for (const file of ['controller.txt', 'mekf.txt']) {
  for (const line of fs.readFileSync(process.argv[2] + '/' + file, 'utf8').trim().split('\n')) {
    const [l, r] = line.slice(2).split('|').map((s) => s.trim().split(/\s+/).filter(Boolean).map(Number));
    const op = line[0];
    buf.set(l); call(ops[op]);
    if (r.length) steps++;
    for (const m of M) if (m.op === op) for (let i = m.a; i < m.b; i++) {
      const e = Math.abs(buf[i] - r[i]) / (m.rel ? Math.abs(r[i]) : 1);
      if (!(e <= m.err)) m.err = e;
    }
  }
}
const rows = M.map(({ name, err, unit, tol }) => ({ name, err, unit, tol, ok: err <= tol }));
console.table(rows);
if (process.argv[4]) {
  const sil = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const worst = (k) => Math.max(...sil.runs.map((r) => r.max_abs_err[k]));
  const loop = [['pointing', 'Pointing error', 'rad'], ['rate', 'Body rate', 'rad/s'], ['est_q', 'Estimated quaternion', ''], ['est_bias', 'Estimated gyro bias', 'rad/s']]
    .map(([k, name, unit]) => ({ name: 'SIL: ' + name, err: worst(k), unit, tol: sil.tolerance[k], ok: worst(k) <= sil.tolerance[k] }));
  fs.writeFileSync(process.argv[4], JSON.stringify({ steps, rows: [...rows, ...loop] }, null, 1));
}
let dt = 0, df = 0, bad = 0;
for (const line of fs.readFileSync(process.argv[2] + '/descent.txt', 'utf8').trim().split('\n')) {
  const [l, r] = line.slice(2).split('|').map((s) => s.trim().split(/\s+/).map(Number));
  const p = solveDescent(l);
  if (p.code !== r[0]) bad++;
  dt = Math.max(dt, Math.abs(p.t1 - r[1]), Math.abs(p.t2 - r[2]), Math.abs(p.tf - r[3]));
  df = Math.max(df, Math.abs(p.fuel - r[4]));
}
console.log('Descent: max error', dt.toExponential(1), 's,', df.toExponential(1), 'kg,', bad, 'mismatched results');
if (bad || !(dt <= 0.2 && df <= 0.2)) process.exit(1);
if (!steps || rows.some((r) => !r.ok)) process.exit(1);
