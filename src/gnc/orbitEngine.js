// Live state for the orbit page: the raise simulation and the conjunction workspace.
import { Raise, RAISE0, RE, CRAFT, epochTc, unpack } from './orbit.js';

export const WARPS = [[600, '10 min/s'], [3600, '1 h/s'], [21600, '6 h/s'], [86400, '1 d/s'], [172800, '2 d/s']];
const DECAY = 250e3, LIMIT = 90 * 86400;

export class RaiseEngine {
  constructor() { this.listeners = new Set(); this.month = 3; this.cfg = { ...RAISE0 }; this.warp = 86400; this.reset(); }
  subscribe = (f) => { this.listeners.add(f); return () => this.listeners.delete(f); };
  getSnap = () => this.snap;
  emit() { this.snap = { n: (this.snap?.n ?? 0) + 1 }; this.listeners.forEach((f) => f()); }
  reset() {
    this.sim = new Raise(this.cfg, { tc: epochTc(this.month) }); this.hist = []; this.trail = []; this.state = 'thrust'; this.acc = 0; this.running = true;
    this.plan = this.sim.estimate(); this.sample(); this.emit();
  }
  set(c) {
    const restart = 'start' in c && c.start !== this.cfg.start;
    Object.assign(this.cfg, c);
    if (restart) { this.reset(); return; }
    this.sim.set(c);
    if (this.state === 'done' && !this.sim.done) this.state = 'thrust';
    this.emit();
  }
  setMonth(m) { this.month = m; this.reset(); }
  alt() { return this.sim.a - RE; }
  toggle() { if (this.state === 'thrust' || this.state === 'coast') { this.running = !this.running; this.emit(); } else this.reset(); }
  setWarp(w) { this.warp = w; this.emit(); }
  sample() {
    const s = this.sim, g = s.geometry(), e = s.estimate();
    this.geo = g;
    this.hist.push({ d: s.t / 86400, alt: this.alt() / 1000, dv: s.dv, prop: (s.m0 - s.m) * 1000, drag: e.dragAcc, thr: e.acc });
  }
  advance(dtReal) {
    if (!this.running) return;
    const s = this.sim;
    this.acc += Math.min(dtReal, 0.1) * this.warp;
    let n = 0, last = this.hist.length ? this.hist[this.hist.length - 1].d : 0;
    while (this.acc >= 10 && n < 4000) {
      s.step(10); this.acc -= 10; n++;
      if (n % 6 === 0) { const { r } = unpack(s.y); this.trail.push([r[0], r[1], r[2], s.frac]); if (this.trail.length > 700) this.trail.splice(0, this.trail.length - 700); }
      if (s.t / 86400 - last >= 0.05) { this.sample(); last = s.t / 86400; }
      if (s.done) { this.state = 'done'; this.running = false; this.sample(); break; }
      if (this.alt() < DECAY) { this.state = 'decay'; this.running = false; this.sample(); break; }
      if (s.t >= LIMIT) { this.state = 'limit'; this.running = false; this.sample(); break; }
    }
    if (n) { this.geo = s.geometry(); if (this.state === 'thrust' || this.state === 'coast') this.state = s.frac > 0 ? 'thrust' : 'coast'; }
    if (this.acc > 4000 * 10) this.acc = 0;
  }
}
