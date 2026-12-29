// Usage: node scripts/validate-gnc-basilisk.mjs <attitudekit>/tests/fixtures/oracle [out.json]
// Runs the browser plant against frozen Basilisk 2.12.2 reference cases.
import fs from 'node:fs';
import { makeBody, integrate, gravityGradient, A_of } from '../src/gnc/core.js';
import { dcmq, qdcm, add, mv, mtv } from '../src/gnc/math.js';

const load = (id) => {
  const f = JSON.parse(fs.readFileSync(process.argv[2] + '/' + id + '.json', 'utf8'));
  return { i: Object.fromEntries(Object.entries(f.inputs).map(([k, v]) => [k, v.value])), o: f.outputs };
};
const dt = 0.05, rows = [];
function run(name, { i, o }, { axes = [], Js = 0, h0 = [], torque = () => [0, 0, 0], motor = () => [] } = {}) {
  const J = i.inertia.flat(), body = makeBody(J, axes, Js);
  let y = [...dcmq(o.dcm_body_from_inertial.value[0].flat()), ...i.rate_initial_body, ...h0];
  const every = Math.round(i.sample / dt), N = Math.round(i.duration / dt);
  const err = { rate_body: 0, dcm_body_from_inertial: 0, wheel_speed: 0 };
  const cmp = (k, got, ref) => { err[k] = Math.max(err[k], ...got.map((x, j) => Math.abs(x - ref[j]))); };
  for (let k = 0; k <= N; k++) {
    if (k % every === 0) {
      const s = k / every;
      cmp('rate_body', y.slice(4, 7), o.rate_body.value[s]);
      cmp('dcm_body_from_inertial', qdcm(y), o.dcm_body_from_inertial.value[s].flat());
      if (axes.length) cmp('wheel_speed', y.slice(7).map((x) => x / Js), o.wheel_speed.value[s]);
    }
    if (k < N) y = integrate(body, y, torque(k * dt, y, J), motor(k), dt);
  }
  if (o.angular_momentum_inertial) {
    err.angular_momentum_inertial = 0;
    cmp('angular_momentum_inertial', mtv(qdcm(y), add(mv(J, y.slice(4, 7)), A_of(axes, y.slice(7)))), o.angular_momentum_inertial.value);
  }
  const label = { rate_body: ['body rate', 'rad/s'], dcm_body_from_inertial: ['DCM', ''], wheel_speed: ['wheel speed', 'rad/s'], angular_momentum_inertial: ['momentum', 'N·m·s'] };
  for (const k in err) if (o[k]) rows.push({ name: name + ': ' + label[k][0], err: err[k], unit: label[k][1], tol: o[k].tolerance.abs, ok: err[k] <= o[k].tolerance.abs });
}
run('Torque-free tumble, 600 s', load('rigid-torque-free-01'));
const wf = load('wheel-momentum-exchange-01');
run('Wheel momentum exchange, 200 s', wf, { axes: wf.i.wheel_axes_body, Js: wf.i.wheel_spin_inertia, h0: wf.i.wheel_speed_initial.map((x) => x * wf.i.wheel_spin_inertia),
  motor: (k) => (k < Math.round(wf.i.torque_phase / dt) ? wf.i.motor_torque : [0, 0, 0, 0]) });
const gf = load('gravity-gradient-torque-01');
const { gravitational_parameter: mu } = gf.i;
const terr = Math.max(...gf.o.torque_body.value.map((ref, k) => {
  const g = gravityGradient(gf.o.position_inertial.value[k], gf.o.dcm_body_from_inertial.value[k].flat(), gf.i.inertia.flat(), mu);
  return Math.max(...g.map((x, j) => Math.abs(x - ref[j])));
}));
const ttol = gf.o.torque_body.tolerance.abs;
rows.push({ name: 'Gravity gradient: torque at recorded states', err: terr, unit: 'N·m', tol: ttol, ok: terr <= ttol });
console.table(rows);
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(rows, null, 1));
if (rows.some((r) => !r.ok)) process.exit(1);
