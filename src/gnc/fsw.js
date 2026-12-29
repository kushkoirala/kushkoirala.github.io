// Binding to the C++ attitude controller, MEKF and supervisor, compiled to WebAssembly.
// Buffer layout follows the core's C interface (capi.h, ABI 1).
import wasm from './fswWasm.js';

const STATUS = ['ok', 'not configured', 'invalid config', 'invalid input', 'numerical fault'];
let module = null;

/** One controller, one filter and one supervisor in their own WebAssembly instance. */
export function createFsw() {
  module ??= new WebAssembly.Module(Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0)));
  const x = new WebAssembly.Instance(module, {}).exports;
  x._initialize();
  if (x.fsw_abi_version() !== 1) throw new Error('fsw: unsupported ABI');
  const buf = new Float64Array(x.memory.buffer, x.fsw_buffer(0), 36);
  const call = (name) => { const s = x['fsw_' + name](0); if (s) throw new Error('fsw ' + name + ': ' + STATUS[s]); };
  return { buf, call, action: (id) => x.fsw_sup_action(0, id) };
}

const ctlConfig = ({ J, bw, zeta, Ti, iLim, tLim, dt, maxRate = 0 }) => [dt, ...J, bw, bw, bw, zeta, zeta, zeta, Ti, iLim, tLim, maxRate, 0, 1];

export function makeController(fsw, cfg) { fsw.buf.set(ctlConfig(cfg)); fsw.call('ctl_configure'); return fsw; }
export function retune(fsw, cfg) { fsw.buf.set(ctlConfig(cfg)); fsw.call('ctl_retune'); }
export const resetController = (fsw) => fsw.call('ctl_reset');
export const resetIntegrator = (fsw) => fsw.call('ctl_reset_integrator');

export function control({ buf, call }, q, w, qc, wc, hb) {
  buf.set(q, 0); buf.set(w, 4); buf.set(qc, 7); buf.set(wc, 11); buf.fill(0, 14, 17); buf.set(hb, 17); buf[20] = 1;
  call('ctl_step');
  return [buf[0], buf[1], buf[2]];
}

export function makeMekf(fsw, { sv, su, cross, roll, s0, b0, dt }) {
  fsw.buf.set([dt, sv, su, cross, roll, s0, b0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  fsw.call('mekf_configure');
  return { fsw, q: [1, 0, 0, 0], w: [0, 0, 0], b: [0, 0, 0], sig: new Float64Array(6), aligned: false, nis: NaN };
}

export function mekfStep(f, gyro, meas) {
  const { buf, call } = f.fsw;
  buf.set(gyro, 0); buf[3] = 1;
  if (meas) buf.set(meas, 4);
  buf[8] = meas ? 1 : 0; buf[13] = 0;
  call('mekf_step');
  f.q = [buf[0], buf[1], buf[2], buf[3]];
  f.w = [buf[4], buf[5], buf[6]];
  f.b = [buf[7], buf[8], buf[9]];
  for (let i = 0; i < 6; i++) f.sig[i] = buf[10 + i];
  f.aligned = buf[16] === 1;
  if (buf[18] === 1) f.nis = buf[20];
}

export function covariance({ fsw }) { fsw.call('mekf_covariance'); return fsw.buf; }
export const sigma = (f, i) => f.sig[i];

let descentBuf = null;
/** C++ descent guidance. Layout follows fsw_descent_solve in capi.h. */
export function loadDescent() {
  if (!descentBuf) {
    module ??= new WebAssembly.Module(Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0)));
    const x = new WebAssembly.Instance(module, {}).exports;
    x._initialize();
    descentBuf = { x, buf: new Float64Array(x.memory.buffer, x.fsw_descent_buffer(), 32) };
  }
}
export function solveDescent(input) {
  loadDescent();
  const { x, buf } = descentBuf;
  buf.fill(0); buf.set(input);
  x.fsw_descent_solve();
  const o = Array.from(buf.slice(0, 22));
  const segments = [];
  for (let k = 0; k < 36; k++) {
    x.fsw_descent_segment(k);
    if (buf[0] > 0) segments.push({ h: buf[0], u: [buf[1], buf[2], buf[3]], phase: Math.floor(k / 12) });
  }
  return { code: o[0], t1: o[1], t2: o[2], tf: o[3], fuel: o[4], touch: o[5], margin: o[6], iterations: o[7], seed: o.slice(8), segments };
}
