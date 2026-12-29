// Closed-loop simulation. Truth (plant, sensors, actuators) and flight software are separate objects:
// FlightSoftware.step receives only the measurement packet and returns only actuator commands.
import { add, mul, cross, norm, unit, clamp, angle, mv, inv3, qmul, qnorm, qerr, qangle, qrot, qfromrot, qdcm, frameZX, rng } from './math.js';
import { ENV, A_of, makeBody, integrate, wheelTorque, gravityGradient, magField, makeOrbit } from './core.js';
import { createFsw, makeController, retune, makeMekf, mekfStep, covariance, sigma } from './fsw.js';

const ctlConfig = (g) => ({ J: CFG.J, ...g, Ti: CFG.Ti, iLim: CFG.iLim, tLim: CFG.tLim, dt: CFG.dt, maxRate: CFG.slew });

const D2R = Math.PI / 180;
const C = Math.sqrt(2 / 3), S = Math.sqrt(1 / 3);
export const CFG = {
  dt: 0.25, stEvery: 4,                       // 4 Hz plant, gyro, control; 1 Hz star tracker
  J: [1.2, 0.02, 0, 0.02, 1.5, -0.01, 0, -0.01, 1.8],
  axes: [[C, 0, S], [0, C, S], [-C, 0, S], [0, -C, S]],
  Js: 1.6e-4, hmax: 0.1, tmax: 5e-3, coulomb: 1e-5, tach: 2e-6,
  tLim: 4e-3, iLim: 1e-3, Ti: 60, delay: 1,
  slew: 1.0 * D2R,
  mmax: 5, kB: 6e6, kU: 0.004,
  sv: 5e-6, su: 2e-7, bias0: 5e-5, st: 1e-4, mag: 5e-8, css: 3e-3,
  trackers: [unit([0.3, 1, 0.1]), unit([-0.3, -1, 0.1])],
  sunExcl: 35 * D2R, earthExcl: 15 * D2R, stMaxRate: 1.5 * D2R,
  disturb: [3e-6, -2e-6, 1.5e-6],
};
export const RPM = 60 / (2 * Math.PI) / CFG.Js;
export const DEFAULT_GAINS = { bw: 0.03, zeta: 0.7 };
export const MODES = ['DETUMBLE', 'SUN ACQ', 'NOMINAL', 'SAFE'];
export const LOGIC = {
  detExit: 0.35 * D2R, detHold: 10, detEnter: 2.0 * D2R, detEnterHold: 2,
  sunExit: 2 * D2R, sunHold: 20, stLoss: 120,
  fdirFast: 2e-4, fdirFastHold: 0.5, fdirThr: 1.5e-4, fdirTau: 4, fdirHold: 3, fdirProbe: 4e-4,
};
export const ORBIT = makeOrbit(550e3, 97.6 * D2R, 55 * D2R, -40 * D2R);


/* ---------------- flight software ---------------- */

export function targetAttitude(kind, eph, held) {
  if (kind === 'sun') return { q: frameZX(ENV.sun, ORBIT.N), w: [0, 0, 0] };
  if (kind === 'nadir') {
    // +Z zenith (payload on -Z faces nadir), +X along track
    const q = frameZX(eph.r, eph.v);
    return { q, w: mv(qdcm(q), mul(ORBIT.N, ORBIT.n)) };
  }
  return { q: held, w: [0, 0, 0] };
}

export class FlightSoftware {
  constructor(gains, log, start) {
    this.log = log;
    this.mode = 'DETUMBLE'; this.tMode = 0; this.hold = 0; this.hold2 = 0;
    this.core = createFsw();   // Separate controller, filter and supervisor per vehicle
    this.ctl = makeController(this.core, ctlConfig(gains));
    this.kf = makeMekf(this.core, { sv: CFG.sv, su: CFG.su, cross: CFG.st, roll: CFG.st, s0: CFG.st, b0: CFG.bias0, dt: CFG.dt });
    this.core.action(start === "nominal" ? 1 : 0);
    this.gains = { ...gains };
    this.target = 'sun'; this.held = [1, 0, 0, 0]; this.cmd = null;
    this.iso = [false, false, false, false]; this.res = [0, 0, 0, 0]; this.cnt = [0, 0, 0, 0];
    this.hPrev = null; this.uPrev = [0, 0, 0, 0]; this.uNext = [0, 0, 0, 0]; this.T = [0, 0, 0]; this.m = [0, 0, 0];
    this.stAge = Infinity; this.safeWhy = ''; this.nisAvg = 3; this.nisN = 0; this.nisBuf = []; this.nisSum = 0; this.settledFor = 0; this.tTarget = 0;
  }
  setGains(g) { this.gains = { ...g }; retune(this.ctl, ctlConfig(g)); }
  setTarget(kind, t) {
    const id = ['sun', 'nadir', 'inertial'].indexOf(kind);
    if (id < 0) throw new Error('Invalid pointing reference');
    this.core.buf.set(this.kf.q);
    if (this.core.action(id + 2)) throw new Error('Command rejected');
    this.target = kind; this.tTarget = t;
    this.log(t, 'CMD', 'Target: ' + kind);
  }
  clearWheel(i, t) {
    if (!Number.isInteger(i) || i < 0 || i >= 4 || this.core.action(5+i)) return;
    this.iso[i] = false; this.res[i] = 0;
    this.log(t, 'CMD', 'Ground cleared RW' + (i+1) + ' isolation');
  }
  recover(t) {
    if (this.mode !== 'SAFE') return;
    if (this.core.action(9)) return this.log(t,'CMD',this.blocked ? 'Saturation latched, reset scenario' : this.nIso()>1 ? 'Recovery rejected, fewer than 3 wheels' : 'Recovery rejected, no recent tracker fix','warn');
    this.mode='NOMINAL'; this.tMode=this.tTarget=t;
    this.log(t,'FSW','SAFE → NOMINAL by ground command');
  }
  nIso() { return this.iso.filter(Boolean).length; }
  step(z) {
    const { t, gyro, st, B, sun, h, eph } = z;
    mekfStep(this.kf, gyro, st);
    if (st) {
      this.stAge = 0;
      if (this.kfFresh) {
        this.nisBuf.push(this.kf.nis); this.nisSum += this.kf.nis;
        if (this.nisBuf.length > 100) this.nisSum -= this.nisBuf.shift();
        this.nisN = this.nisBuf.length; this.nisAvg = this.nisSum / this.nisN;
      }
      this.kfFresh = true;
    } else this.stAge += CFG.dt;
    // Fixed packet. Fault truth and the scoring state stay on the host.
    const { buf, call } = this.core;
    buf.set([t,...this.kf.q,...this.kf.w,...B,...(sun || [0,0,0]),...eph.r,...eph.v,
      ...ENV.sun,...h,Number(this.kf.aligned),Number(!!st),Number(!!sun)]);
    call('sup_step');
    const part=(i,n)=>Array.from(buf.subarray(i,i+n));
    const u=part(0,4);
    this.uPrev=u;
    this.res=part(4,4); this.m=part(8,3); this.T=part(11,3);
    this.stAge=buf[22];
    for (let i=0;i<4;i++) {
      const now=!!(buf[23] & (1<<i));
      if (now && !this.iso[i]) {
        this.log(t,'FDIR','RW'+(i+1)+' torque residual '+(this.res[i]*1000).toFixed(2)+' mN·m, isolated','bad');
      }
      this.iso[i]=now;
    }
    this.blocked=!!buf[25]; const mode=MODES[buf[24]];
    if (mode!==this.mode) {
      const why = mode==='SAFE' ? (this.blocked ? 'wheel saturation, no torque authority' : this.nIso()>1 ? 'insufficient wheels' : 'tracker timeout') :
        mode==='NOMINAL' ? 'Sun acquired and attitude aligned' : mode==='DETUMBLE' ? 'high body rate' : 'rate settled';
      this.log(t,'FSW',this.mode+' → '+mode+' · '+why,mode==='SAFE'?'bad':'good');
      this.mode=mode;this.tMode=this.tTarget=t;
    }
    this.cmd=mode==='NOMINAL' ? {q:part(14,4),w:part(18,3)} : null;
    return {u,m:this.m};
  }
}

/* ---------------- truth + loop ---------------- */

export class Sim {
  constructor(o = {}) {
    this.o = o; this.r = rng(o.seed ?? 7);
    this.events = []; this.k = 0; this.t = 0;
    const sc = o.jScale ?? [1, 1, 1];
    this.J = CFG.J.map((x, i) => x * Math.sqrt(sc[Math.floor(i / 3)] * sc[i % 3]));
    this.body = makeBody(this.J, CFG.axes, CFG.Js);
    this.ns = o.noise ?? 1;
    this.bias = this.r.n3(CFG.bias0);
    this.failed = [false, false, false, false]; this.tFail = [0, 0, 0, 0]; this.stOff = false;
    this.latency = null;
    this.fsw = new FlightSoftware(o.gains ?? DEFAULT_GAINS, (t, src, msg, lvl) => this.log(t, src, msg, lvl), o.start);
    this.eph = ORBIT.at(0);
    if (o.start === 'nominal') {
      const g = targetAttitude('sun', this.eph);
      this.y = [...g.q, 0, 0, 0, 0, 0, 0, 0];
      this.fsw.mode = 'NOMINAL';
      this.log(0, 'SIM', 'Start in NOMINAL, Sun pointing');
    } else {
      const q = o.q0 ?? qfromrot([1.6, -0.9, 0.7]);
      this.y = [...q, ...(o.w0 ?? [2.2, -1.6, 1.4].map((x) => x * D2R)), 0, 0, 0, 0];
      this.log(0, 'SIM', `Release, tip-off ${(norm(this.y.slice(4, 7)) / D2R).toFixed(1)}°/s`);
    }
    this.qPrev = null;
    this.step();
  }
  log(t, src, msg, lvl = 'info') {
    if (src === 'FDIR' && msg.includes('isolated') && msg.startsWith('RW')) {
      const i = +msg[2] - 1;
      this.latency = this.failed[i] ? t - this.tFail[i] : null;
      msg += this.failed[i] ? ` (latency ${this.latency.toFixed(1)} s)` : ' (FALSE ALARM)';
    }
    if (!this.o.quiet) { this.events.unshift({ t, src, msg, lvl }); if (this.events.length > 80) this.events.pop(); }
  }
  get q() { return this.y.slice(0, 4); }
  get w() { return this.y.slice(4, 7); }
  get h() { return this.y.slice(7); }

  // operator actions on the truth side
  kick(dps) {
    const d = unit(this.r.n3(1));
    for (let i = 0; i < 3; i++) this.y[4 + i] += d[i] * dps * D2R;
    this.log(this.t, 'SIM', `Injected Δω = ${dps}°/s`, 'warn');
  }
  failWheel(i) {
    if (!this.failed[i]) { this.failed[i] = true; this.tFail[i] = this.t; this.log(this.t, 'SIM', `Injected RW${i + 1} failure (motor off)`, 'warn'); }
    else { this.failed[i] = false; this.log(this.t, 'SIM', `RW${i + 1} hardware restored`); this.fsw.clearWheel(i, this.t); }
  }
  toggleTracker() { this.stOff = !this.stOff; this.log(this.t, 'SIM', this.stOff ? 'Star tracker outage injected' : 'Star tracker restored', this.stOff ? 'warn' : 'info'); }

  sense(q, w, h, Cm, B) {
    const r = this.r, ns = this.ns, dt = CFG.dt;
    // rate-integrating gyro: mean rate over the last frame
    const avg = this.qPrev ? mul(qrot(qerr(q, this.qPrev)), 1 / dt) : w; this.qPrev = q;
    this.bias = add(this.bias, r.n3(CFG.su * Math.sqrt(dt)));
    const gyro = add(add(avg, this.bias), r.n3((ns * CFG.sv) / Math.sqrt(dt)));
    const sunB = mv(Cm, ENV.sun), nadirB = unit(mv(Cm, mul(this.eph.r, -1)));
    const limb = Math.asin(ENV.re / ORBIT.a);
    this.stOk = !this.stOff && norm(w) < CFG.stMaxRate && CFG.trackers.some((b) => angle(b, sunB) > CFG.sunExcl && angle(b, nadirB) > limb + CFG.earthExcl);
    const st = this.stOk && this.k % CFG.stEvery === 0 ? qnorm(qmul(q, qfromrot(r.n3(ns * CFG.st)))) : null;
    const sun = this.eph.lit ? unit(add(sunB, r.n3(ns * CFG.css))) : null;
    return { t: this.t, gyro, st, sun, B: add(mv(Cm, B), r.n3(ns * CFG.mag)), h: h.map((x) => x + ns * CFG.tach * r.n()), eph: { r: this.eph.r, v: this.eph.v } };
  }

  step() {
    const q = this.q, w = this.w, h = this.h, Cm = qdcm(q);
    this.eph = ORBIT.at(this.t);
    const B = magField(this.eph.r, this.t);
    this.packet = this.sense(q, w, h, Cm, B);
    const { u, m } = this.fsw.step(this.packet);
    // evaluation only (never fed back)
    this.qEval = q;
    this.evalErr = this.fsw.cmd ? qangle(qerr(q, this.fsw.cmd.q)) : angle([0, 0, 1], mv(Cm, ENV.sun));
    this.estErr = this.fsw.kf.aligned ? qrot(qerr(q, this.fsw.kf.q)) : null;
    if (this.estErr) {
      const P = covariance(this.fsw.kf), e = this.estErr, v = mv(inv3([P[0], P[1], P[2], P[6], P[7], P[8], P[12], P[13], P[14]]), e);
      this.nees = e[0] * v[0] + e[1] * v[1] + e[2] * v[2];
    }
    const T = add(add(gravityGradient(this.eph.r, Cm, this.J), cross(m, mv(Cm, B))), CFG.disturb);
    const hd = u.map((x, i) => wheelTorque(this.failed[i] ? 0 : clamp(x, -CFG.tmax, CFG.tmax), h[i], CFG.coulomb, CFG.hmax, CFG.dt));
    this.y = integrate(this.body, this.y, T, hd, CFG.dt);
    this.k++; this.t = this.k * CFG.dt;
  }
  run(sec) { for (let i = 0, n = Math.round(sec / CFG.dt); i < n; i++) this.step(); }
}
export { sigma, D2R };
