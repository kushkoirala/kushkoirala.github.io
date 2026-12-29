// Shared state of orbit determination, screening and the selected event. The work runs in a worker.
import { OD0 } from './od.js';
import { SCR0 } from './screen.js';

export const LEADS = [0.5, 1, 2, 3, 4, 6, 9, 12, 18, 24, 36, 48];

export class Pipeline {
  constructor() {
    this.listeners = new Set(); this.snap = 0; this.od = { ...OD0 }; this.scr = { ...SCR0 };
    this.sol = null; this.res = null; this.event = null; this.busy = {}; this.ids = { od: 0, screen: 0, event: 0, repeat: 0 }; this.error = '';
  }
  subscribe = (f) => { this.listeners.add(f); return () => this.listeners.delete(f); };
  getSnap = () => this.snap;
  emit() { this.snap++; this.listeners.forEach((f) => f()); }
  start() {
    if (this.w) return;
    this.w = new Worker(new URL('./od.worker.js', import.meta.url), { type: 'module' });
    this.w.onmessage = ({ data: m }) => {
      const type = m.type === 'error' ? m.what : m.type;
      if (m.id !== this.ids[type]) return;
      this.busy[type] = false;
      if (m.type === 'error') this.error = m.msg;
      else if (type === 'od') this.sol = m.sol;
      else if (type === 'screen') this.res = m.res;
      else if (type === 'repeat') this.repeat = { tag:m.tag, ...m.result };
      else { this.event = { ev: m.ev, hist: m.hist, covs: m.covs, id: m.id }; if (this.onOpen) this.onOpen(); }
      this.emit();
    };
    this.send('od', { cfg: this.od }); this.send('screen', { cfg: this.scr });
  }
  stop() { if (this.w) this.w.terminate(); this.w = null; clearTimeout(this.timer); }
  send(type, m) { this.busy[type] = true; this.error = ''; this.w.postMessage({ type, id: ++this.ids[type], ...m }); this.emit(); }
  later(f) { clearTimeout(this.timer); this.timer = setTimeout(f, 200); }
  invalidate() {
    this.ids.event++; this.ids.repeat++;
    this.busy.event=this.busy.repeat=false;
    this.repeat=this.event=this.res=null;
  }
  setOd(c) {
    this.invalidate();
    this.sol=null;
    this.od = { ...this.od, ...c }; this.busy.od = this.busy.screen = true; this.ids.od++; this.ids.screen++; this.emit();
    this.later(() => { this.send('od', { cfg: this.od }); this.send('screen', { cfg: this.scr }); });
  }
  setScr(c) {
    const rerun = ['days', 'radius', 'pad'].some((k) => k in c);
    this.scr = { ...this.scr, ...c };
    if (!rerun) { this.emit(); return; }
    this.invalidate();
    if (this.busy.od) return this.setOd({});
    this.busy.screen = true; this.ids.screen++; this.emit();
    this.later(() => this.send('screen', { cfg: this.scr }));
  }
  open(ev, onOpen) { this.repeat=null; this.ids.repeat++; this.busy.repeat=false; this.onOpen = onOpen; this.send('event', { ev, leads: LEADS.map((h) => h * 3600) }); }
}
