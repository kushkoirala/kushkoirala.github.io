import { CFG, RPM, DEFAULT_GAINS, Sim, sigma, D2R } from './sim.js';
import { REQ } from './analysis.js';
import { norm } from './math.js';

export const SCENARIOS = {
  release: { label: 'Release & detumble', warp: 200, make: (g) => new Sim({ gains: g }), script: [] },
  fault: { label: 'Wheel failure in slew', warp: 30, make: (g) => { const s = new Sim({ gains: g, start: 'nominal' }); s.run(120); return s; },
    script: [[125, (s) => s.fsw.setTarget('nadir', s.t)], [165, (s) => s.failWheel(1)]] },
  outage: { label: 'Tracker loss → safe', warp: 30, make: (g) => { const s = new Sim({ gains: g, start: 'nominal' }); s.run(120); return s; },
    script: [[150, (s) => s.toggleTracker()], [330, (s) => { if (s.stOff) s.toggleTracker(); }]] },
};
export const WINDOW = 600;

/** Wilson-Hilferty approximation of a chi-square quantile. */
const chi2 = (k, z) => k * (1 - 2 / (9 * k) + z * Math.sqrt(2 / (9 * k))) ** 3;
export function nisBounds(n) { const k = 3 * n; return [chi2(k, -2.576) / n, chi2(k, 2.576) / n]; }

export class Engine {
  constructor(name = 'release', gains = DEFAULT_GAINS) {
    this.gains = { ...gains }; this.listeners = new Set(); this.running = true; this.load(name);
  }
  load(name) {
    const sc = SCENARIOS[name];
    this.name = name; this.warp = sc.warp; this.sim = sc.make(this.gains); this.script = sc.script.slice();
    this.hist = []; this.acc = 0; this.inside = 0; this.total = 0;
    this.req = { det: null, detStart: this.sim.fsw.mode === 'DETUMBLE' ? 0 : null, settle: null, key: null, peak: 0, hpeak: 0 };
    this.track(); this.sample(); this.emit();
  }
  subscribe = (f) => { this.listeners.add(f); return () => this.listeners.delete(f); };
  getSnap = () => this.snap;
  emit() { this.snap = { n: (this.snap?.n ?? 0) + 1 }; this.listeners.forEach((f) => f()); }
  act(f) { f(this.sim, this); this.track(); this.emit(); }
  setGains(g) { this.gains = g; this.sim.fsw.setGains(g); this.emit(); }

  track() {
    const s = this.sim, f = s.fsw, r = this.req;
    if (f.mode === 'DETUMBLE') { if (r.detStart === null) { r.detStart = f.tMode; r.det = null; } }
    else if (r.detStart !== null) { r.det = f.tMode - r.detStart; r.detStart = null; }
    if (f.mode === 'NOMINAL') {
      const key = f.tTarget + f.target;
      if (key !== r.key) { r.key = key; r.settle = null; r.peak = 0; r.t0 = f.tTarget; r.hold = 0; }
      const e = s.evalErr / D2R;
      if (r.settle === null) {
        r.hold = e <= REQ.point ? r.hold + CFG.dt : 0;
        if (r.hold >= 10) r.settle = Math.max(0, s.t - 10 - r.t0);
      } else r.peak = Math.max(r.peak, e);
    } else r.key = null;
    for (let i = 7; i < 11; i++) r.hpeak = Math.max(r.hpeak, Math.abs(s.y[i]) / CFG.hmax);
  }
  sample() {
    const s = this.sim, f = s.fsw;
    const sg = s.estErr ? [0, 1, 2].map((i) => sigma(f.kf, i)) : null;
    if (sg && f.stAge < 2) for (let i = 0; i < 3; i++) { this.total++; if (Math.abs(s.estErr[i]) <= 3 * sg[i]) this.inside++; }
    this.hist.push({ t: s.t, w: s.w.map((x) => x / D2R), e: Math.max(s.evalErr / D2R, 1e-3), rpm: s.h.map((x) => x * RPM),
      est: sg ? s.estErr.map((x) => x / D2R) : null, sig: sg ? sg.map((x) => (3 * x) / D2R) : null });
    while (this.hist.length && this.hist[0].t < s.t - WINDOW) this.hist.shift();
  }
  advance(real) {
    if (!this.running) return;
    this.acc += Math.min(real, 0.1) * this.warp;
    const s = this.sim;
    while (this.acc >= CFG.dt) {
      this.acc -= CFG.dt;
      while (this.script.length && s.t >= this.script[0][0]) this.script.shift()[1](s);
      s.step(); this.track();
      if (s.k % 8 === 0) this.sample();
    }
  }
  kick(d) { this.act((s) => { s.kick(d); Object.assign(this.req, { settle: null, peak: 0, t0: s.t, hold: 0 }); }); }
}

export function requirements(en, loop, mc) {
  const s = en.sim, f = s.fsw, r = en.req, nom = f.mode === 'NOMINAL';
  const row = (name, lim, val, st) => ({ name, lim, val, st });
  const pf = (ok) => (ok ? 'pass' : 'fail');
  const out = [];
  if (r.det !== null) out.push(row('Detumble time', '≤ ' + REQ.detumble + ' s', r.det.toFixed(0) + ' s', pf(r.det <= REQ.detumble)));
  else if (r.detStart !== null) { const d = s.t - r.detStart; out.push(row('Detumble time', '≤ ' + REQ.detumble + ' s', d.toFixed(0) + ' s', d > REQ.detumble ? 'fail' : 'run')); }
  else out.push(row('Detumble time', '≤ ' + REQ.detumble + ' s', '—', 'idle'));
  const sl = '≤ ' + REQ.settle + ' s';
  if (nom && r.settle !== null) out.push(row('Settling time to 0.1°', sl, r.settle.toFixed(0) + ' s', pf(r.settle <= REQ.settle)));
  else if (nom) { const d = s.t - r.t0; out.push(row('Settling time to 0.1°', sl, d.toFixed(0) + ' s', d > REQ.settle ? 'fail' : 'run')); }
  else out.push(row('Settling time to 0.1°', sl, '—', 'idle'));
  out.push(nom && r.settle !== null ? row('Peak pointing error, settled', '≤ 0.1°', r.peak.toFixed(3) + '°', pf(r.peak <= REQ.point)) : row('Peak pointing error, settled', '≤ 0.1°', '—', 'idle'));
  const k = s.estErr ? (3 * Math.max(sigma(f.kf, 0), sigma(f.kf, 1), sigma(f.kf, 2))) / D2R : null;
  out.push(row('Knowledge 3σ, worst axis', '≤ ' + REQ.know + '°', k === null ? '—' : k.toFixed(4) + '°', k === null || !nom ? 'idle' : pf(k <= REQ.know)));
  out.push(row('Phase margin', '≥ ' + REQ.pm + '°', loop.pm.toFixed(0) + '°', pf(loop.pm >= REQ.pm)));
  const gm = Math.min(loop.gm, loop.gmLow);
  out.push(row('Gain margin', '≥ ' + REQ.gm + ' dB', gm.toFixed(1) + ' dB', pf(gm >= REQ.gm)));
  out.push(row('Peak wheel momentum', '< 100 %', (100 * r.hpeak).toFixed(0) + ' %', pf(r.hpeak < 0.999)));
  out.push(s.latency === null ? row('FDIR detection latency', '≤ ' + REQ.fdir + ' s', '—', 'idle') : row('FDIR detection latency', '≤ ' + REQ.fdir + ' s', s.latency.toFixed(1) + ' s', pf(s.latency <= REQ.fdir)));
  out.push(mc && mc.done ? row('Monte Carlo success', '≥ 95 %', (100 * mc.rate).toFixed(0) + ' %', pf(mc.rate >= REQ.mc)) : row('Monte Carlo success', '≥ 95 %', '—', mc ? 'run' : 'idle'));
  return out;
}
export const rateDeg = (s) => norm(s.w) / D2R;
