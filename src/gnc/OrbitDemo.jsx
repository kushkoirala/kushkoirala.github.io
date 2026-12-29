import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import './gnc.css';
import { nice } from './charts.js';
import { Canvas, Chart, Legend, Slider, Seg } from './orbitUi.jsx';
import { fx, sci, pcCls, fit } from './orbitFmt.js';
import { Pipeline, LEADS } from './pipeline.js';
import { OdTab, ScreenTab } from './OdScreen.jsx';
import { secSig } from './screen.js';
import { RaiseEngine, WARPS } from './orbitEngine.js';
import * as o from './orbit.js';
import OrbitNotes from './OrbitNotes.jsx';

// ---------- orbit-plane view ----------
const EXAG = 8;
function drawOrbit(cv, en) {
  const { g, w, h } = fit(cv), s = en.sim, G = en.geo, c = en.cfg;
  const cx = w / 2, cy = h / 2 + 8, sc = (Math.min(w, h) * 0.46) / (o.RE + EXAG * 760e3);
  const rad = (alt) => (o.RE + EXAG * alt) * sc;
  const P = (th, alt) => [cx + Math.sin(th) * rad(alt), cy - Math.cos(th) * rad(alt)];
  const side = o.cross(G.N, G.noon), ang = (r) => Math.atan2(o.dot(r, side), o.dot(r, G.noon)), alt = (r) => o.norm(r) - o.RE;
  const ring = (a, lo, hi, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); for (let k = 0; k <= 120; k++) { const t = lo + ((hi - lo) * k) / 120, p = P(t, a); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke(); };
  // Sun and shadow
  const er = o.RE * sc, ecl = Math.PI * o.eclipseFraction(G.R, G.beta);
  if (ecl > 0) { g.fillStyle = 'rgba(2,6,23,0.8)'; g.fillRect(cx - er * Math.sin(ecl) * (G.R / o.RE), cy, 2 * er * Math.sin(ecl) * (G.R / o.RE), h); }
  const grad = g.createRadialGradient(cx - er * 0.3, cy - er * 0.4, er * 0.1, cx, cy, er);
  grad.addColorStop(0, '#1e5aa8'); grad.addColorStop(1, '#0b2547'); g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, er, 0, 2 * Math.PI); g.fill();
  g.strokeStyle = 'rgba(147,197,253,.35)'; g.lineWidth = 1; g.stroke();
  // target and start rings
  g.setLineDash([4, 5]); ring(c.target, 0, 2 * Math.PI, 'rgba(74,222,128,.55)', 1); ring(c.start, 0, 2 * Math.PI, 'rgba(148,163,184,.35)', 1); g.setLineDash([]);
  const a = G.R - o.RE;
  if (ecl > 0) ring(a, Math.PI - ecl, Math.PI + ecl, 'rgba(100,116,139,.9)', 5);
  if (!s.done) ring(a, -G.half, G.half, 'rgba(56,189,248,.85)', 5);
  // trail
  for (let i = 1; i < en.trail.length; i++) {
    const p = en.trail[i - 1], q = en.trail[i], A = P(ang(p), alt(p)), B = P(ang(q), alt(q));
    g.strokeStyle = q[3] > 0 ? 'rgba(56,189,248,' : 'rgba(203,213,225,'; g.strokeStyle += (0.15 + (0.75 * i) / en.trail.length) + ')';
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
  }
  const me = P(G.th, G.R - o.RE);
  g.fillStyle = s.frac > 0 ? '#38bdf8' : '#e2e8f0'; g.beginPath(); g.arc(me[0], me[1], 4.5, 0, 2 * Math.PI); g.fill();
  if (s.frac > 0) { const v = [Math.cos(G.th), Math.sin(G.th)]; g.strokeStyle = '#fbbf24'; g.lineWidth = 2; g.beginPath(); g.moveTo(me[0], me[1]); g.lineTo(me[0] - v[0] * 18, me[1] - v[1] * 18); g.stroke(); }
  // Sun marker
  g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(cx, 16, 6, 0, 2 * Math.PI); g.fill();
  g.font = '11px ui-monospace, monospace'; g.fillStyle = '#fcd34d'; g.textAlign = 'left'; g.fillText('Sun · β ' + fx((G.beta * 180) / Math.PI) + '°', cx + 12, 20);
}

// ---------- encounter-plane view ----------
function ellipse(g, X, Y, cov, k, color, fill) {
  const p = o.principal(cov); g.save(); g.translate(X, Y); g.rotate(-p.th); g.beginPath(); g.ellipse(0, 0, k * p.s1, k * p.s2, 0, 0, 2 * Math.PI); g.restore();
  if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = color; g.stroke();
}
function drawPlane(cv, B, A, R) {
  const { g, w, h } = fit(cv);
  if (!w || !h) return;
  let x0 = -50, x1 = 50, y0 = -50, y1 = 50;
  for (const P of A ? [B, A] : [B]) { const ex = 2.5 * Math.sqrt(P.fcov[0]), ey = 2.5 * Math.sqrt(P.fcov[2]); x0 = Math.min(x0, P.at[0] - ex); x1 = Math.max(x1, P.at[0] + ex); y0 = Math.min(y0, P.at[1] - ey); y1 = Math.max(y1, P.at[1] + ey); }
  const sc = Math.min((w * 0.9) / (x1 - x0), (h * 0.78) / (y1 - y0)), cx = w / 2 - ((x0 + x1) / 2) * sc, cy = h / 2 + ((y0 + y1) / 2) * sc;
  const X = (v) => cx + v[0] * sc, Y = (v) => cy - v[1] * sc, step = nice(Math.max(w, h) / sc / 8);
  g.font = '10px ui-monospace, monospace'; g.fillStyle = '#64748b'; g.lineWidth = 1; g.textAlign = 'left';
  for (let k = Math.ceil(-cx / sc / step); cx + k * step * sc < w; k++) { const px = cx + k * step * sc; g.strokeStyle = k ? 'rgba(148,163,184,.1)' : 'rgba(148,163,184,.3)'; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, h); g.stroke(); if (px < w - 50) g.fillText(step >= 1000 ? k * step / 1000 + ' km' : k * step + ' m', px + 3, h - 44); }
  for (let k = Math.ceil((cy - h) / sc / step); cy - k * step * sc > 0; k++) { const py = cy - k * step * sc; g.strokeStyle = k ? 'rgba(148,163,184,.1)' : 'rgba(148,163,184,.3)'; g.beginPath(); g.moveTo(0, py); g.lineTo(w, py); g.stroke(); }
  const sc2 = (c) => [c[0] * sc * sc, c[1] * sc * sc, c[2] * sc * sc];
  const draw = (P, col, fill) => { g.lineWidth = 1; for (const k of [3, 2, 1]) { g.setLineDash(k === 1 ? [] : [3, 4]); ellipse(g, X(P.at), Y(P.at), sc2(P.fcov), k, col, k === 1 ? fill : null); } g.setLineDash([]); g.fillStyle = col; g.beginPath(); g.arc(X(P.at), Y(P.at), 3.5, 0, 2 * Math.PI); g.fill(); };
  draw(B, 'rgba(248,113,113,.9)', 'rgba(248,113,113,.12)');
  if (A) { draw(A, 'rgba(56,189,248,.95)', 'rgba(56,189,248,.12)'); g.strokeStyle = 'rgba(226,232,240,.5)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(B.at), Y(B.at)); g.lineTo(X(A.at), Y(A.at)); g.stroke(); g.setLineDash([]); }
  g.strokeStyle = '#fbbf24'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, Math.max(2.5, R * sc), 0, 2 * Math.PI); g.stroke();
  g.fillStyle = '#94a3b8'; g.textAlign = 'left'; g.fillText('↑ radial', 10, 18); g.textAlign = 'right'; g.fillText('horizontal →', w - 10, h - 16);
}

// ---------- raise ----------
function RaiseTab() {
  const [en] = useState(() => new RaiseEngine());
  useSyncExternalStore(en.subscribe, en.getSnap);
  const view = useRef(null);
  useEffect(() => {
    let id, prev = performance.now(), last = 0, shown = '';
    const tick = (now) => {
      en.advance((now - prev) / 1000); prev = now;
      if (view.current) drawOrbit(view.current, en);
      if (now - last > 150) { last = now; if (en.running || shown !== en.state) { shown = en.state; en.emit(); } }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [en]);
  const s = en.sim, c = en.cfg, H = en.hist, last = H[H.length - 1], est = s.estimate(), plan = en.plan;
  const days = 4 * Math.ceil(Math.max(4, last.d, (plan.t / 86400) * 1.1) / 4);
  const xs = H.map((p) => p.d), xt = [0, 0.25, 0.5, 0.75, 1].map((k) => k * days);
  const amax = Math.max(c.target, c.start) / 1000 + 20, amin = Math.min(c.start / 1000, ...H.map((p) => p.alt)) - 20;
  const ratio = est.dragAcc / est.acc;
  const status = { thrust: ['THRUSTING', 'run'], coast: [o.inShadow(en.geo.r, en.geo.s) ? 'ECLIPSE · COAST' : 'COAST · OUTSIDE ARC', 'idle'], done: ['AT TARGET', 'pass'], decay: ['DECAYED', 'fail'], limit: ['90-DAY LIMIT', 'fail'] }[en.state];
  return (
    <>
      <div className="bar">
        <button className="pri" onClick={() => en.toggle()}>{en.running ? 'Pause' : en.state === 'thrust' || en.state === 'coast' ? 'Start' : 'Again'}</button>
        <button onClick={() => en.reset()}>Reset</button>
        <span className="sep" />
        <span className="mu sm">Warp</span>
        {WARPS.map(([w, l]) => <button key={w} className={en.warp === w ? 'on' : ''} onClick={() => en.setWarp(w)}>{l}</button>)}
        <span className="mono" style={{ marginLeft: 'auto' }}>T+{fx(s.t / 86400, 2)} d</span>
      </div>
      <div className="g top">
        <div className="view">
          <canvas className="cv" ref={view} style={{ width: '100%', height: '100%' }} role="img" aria-label="Orbit plane view" />
          <div className="hud mono" style={{ top: 10, left: 10 }}>{status[0]} · {fx(en.alt() / 1000)} km</div>
          <div className="hud" style={{ bottom: 10, left: 10 }}>Orbit plane, Sun up · <span style={{ color: '#38bdf8' }}>■</span> thrust arc <span style={{ color: '#64748b' }}>■</span> eclipse · altitude ×{EXAG}</div>
        </div>
        <div className="pn">
          <h3>Raise <span className={'tag ' + status[1]}>{status[0]}</span></h3>
          <div className="kpis">
            <div><small>Mean alt. km</small><b>{fx(en.alt() / 1000)}</b></div>
            <div><small>Δv m/s</small><b>{fx(s.dv, 2)}</b></div>
            <div><small>Propellant g</small><b>{fx((s.m0 - s.m) * 1000)}</b></div>
            <div><small>Elapsed d</small><b>{fx(s.t / 86400, 2)}</b></div>
            <div><small>Duty</small><b>{fx(s.t ? (100 * s.on) / s.t : 100 * est.duty, 0)}%</b></div>
            <div><small>Drag / thrust</small><b>{fx(100 * ratio, ratio < 0.1 ? 2 : 1)}%</b></div>
          </div>
          <Slider label="Thrust" min={0.5} max={10} step={0.5} value={c.thrust * 1000} onChange={(v) => en.set({ thrust: v / 1000 })} text={fx(c.thrust * 1000) + ' mN'} />
          <Slider label="Start alt." min={300} max={500} step={10} value={c.start / 1000} onChange={(v) => en.set({ start: v * 1000, target: Math.max(c.target, (v + 10) * 1000) })} text={c.start / 1000 + ' km'} />
          <Slider label="Target alt." min={Math.max(450, c.start / 1000 + 10)} max={700} step={10} value={c.target / 1000} onChange={(v) => en.set({ target: v * 1000 })} text={c.target / 1000 + ' km'} />
          <Slider label="Power share" min={0.3} max={1} step={0.05} value={c.share} onChange={(v) => en.set({ share: v })} text={Math.round(c.share * 100) + ' %'} />
          <div className="bar"><span className="mu sm" style={{ width: 90 }}>Solar activity</span><Seg items={[['low', 'Low'], ['mean', 'Mean'], ['high', 'High']]} value={c.activity} onChange={(v) => en.set({ activity: v })} /></div>
          <div className="bar">
            <button className={c.gated ? 'on' : ''} onClick={() => en.set({ gated: !c.gated })}>Eclipse gating</button>
            <button className={c.drag ? 'on' : ''} onClick={() => en.set({ drag: !c.drag })}>Drag</button>
            <select className="mono" value={en.month} onChange={(e) => en.setMonth(+e.target.value)} aria-label="Start month" style={{ background: '#1a2639', color: 'inherit', border: '1px solid #33445e', borderRadius: 6, padding: '3px 6px' }}>
              {o.MONTHS.map((m, i) => <option key={m} value={i}>Start {m} 2027</option>)}
            </select>
          </div>
          <table>
            <thead><tr><th>Closed-form plan at start</th><th>Plan</th><th>Live</th></tr></thead>
            <tbody>
              <tr><td>Δv (Edelbaum)</td><td>{fx(plan.dv, 1)} m/s</td><td>{fx(s.dv, 1)}</td></tr>
              <tr><td>Thrust arc duty</td><td>{fx(100 * plan.duty, 0)} %</td><td>{fx(s.t ? (100 * s.on) / s.t : NaN, 0)}</td></tr>
              <tr><td>Duration</td><td>{fx(plan.t / 86400, 1)} d</td><td>{fx(s.t / 86400, 1)}</td></tr>
              <tr><td>Propellant</td><td>{fx(plan.prop * 1000, 0)} g</td><td>{fx((s.m0 - s.m) * 1000, 0)}</td></tr>
            </tbody>
          </table>
          <p className="sm mu">Plan ignores drag and holds β. Changes apply live; start altitude and month restart.</p>
        </div>
      </div>
      <div className="g c3">
        <div className="pn"><h3>Mean altitude, km vs days <Legend items={[['mean', '#38bdf8'], ['target', '#4ade80']]} /></h3>
          <Chart label="Altitude" spec={{ x: [0, days], xt, y: [amin, amax], yt: [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(amin + k * (amax - amin))), hl: [{ v: c.target / 1000, color: '#4ade80' }],
            series: [{ x: xs, y: H.map((p) => p.alt), color: '#38bdf8', width: 2 }] }} /></div>
        <div className="pn"><h3>Δv and propellant <Legend items={[['Δv m/s', '#fbbf24'], ['prop. g', '#c084fc']]} /></h3>
          <Chart label="Delta-v" spec={(() => { const m = nice(Math.max(plan.dv * 1.1, last.dv, last.prop, plan.prop * 1100)); return { x: [0, days], xt, y: [0, m], yt: [0, m / 4, m / 2, (3 * m) / 4, m],
            series: [{ x: xs, y: H.map((p) => p.dv), color: '#fbbf24', width: 2 }, { x: xs, y: H.map((p) => p.prop), color: '#c084fc', width: 2 }] }; })()} /></div>
        <div className="pn"><h3>Acceleration <Legend items={[['thrust m/s²', '#38bdf8'], ['drag m/s²', '#f87171']]} /></h3>
          <Chart label="Accelerations" spec={{ x: [0, days], xt, y: [1e-8, 1e-3], logy: true, yt: [1e-8, 1e-6, 1e-4], yfmt: (t) => t.toExponential(0),
            series: [{ x: xs, y: H.map((p) => p.thr), color: '#38bdf8', width: 2 }, { x: xs, y: H.map((p) => p.drag || null), color: '#f87171', width: 2 }] }} /></div>
      </div>
    </>
  );
}

// ---------- conjunction ----------
const scale3 = (M, k) => M.map((r) => r.map((v) => v * k * k));
function ConjTab({ event, pl }) {
  const [key, setKey] = useState(event ? 'screened' : 'cross');
  const [k, setK] = useState(1);
  const [lead, setLead] = useState(() => (event ? ([...LEADS].reverse().find((h) => h <= Math.min(12, event.ev.t / 3600)) ?? LEADS[0]) : 6));
  const [dv, setDv] = useState(0);
  const [dir, setDir] = useState('+T');
  const tag = [event?.id, lead, dv, dir].join('/');
  const repeated = pl.repeat?.tag === tag ? pl.repeat : null;
  const scr = key === 'screened';
  const caseAt = useMemo(() => {
    if (!scr) { const one = o.makeCase(key, k); return () => one; }
    const memo = new Map(), { ev, hist, covs } = event;
    return (h) => {
      if (!memo.has(h)) memo.set(h, o.buildCase(ev.key, ev.A, ev.S, { R1: scale3(covs[LEADS.indexOf(h)], k), s2: secSig(ev.sc, h * 3600).map((x) => x * k) }, hist));
      return memo.get(h);
    };
  }, [scr, event, key, k]);
  const C = useMemo(() => caseAt(lead), [caseAt, lead]);
  const resp = useMemo(() => o.response(C, lead * 3600), [C, lead]);
  const rec = useMemo(() => o.recommend(C, lead * 3600, resp), [C, lead, resp]);
  const A = useMemo(() => (dv > 0 ? o.after(C, lead * 3600, dv / 1000, dir) : null), [C, lead, dv, dir]);
  const B = C.before, maxDv = rec.max * 1000;
  const curve = useMemo(() => {
    const xs = Array.from({ length: 41 }, (_, i) => (i / 40) * 100);
    return { xs, ys: Object.keys(o.DIRS).map((d) => xs.map((x) => (x / 1000 > rec.max ? null : Math.max(1e-10, o.assess(C, resp(d, x / 1000), false).pc)))) };
  }, [C, resp, rec.max]);
  const vsLead = useMemo(() => (dv > 0 ? LEADS.map((h) => { const K = caseAt(h); return Math.max(1e-10, o.assess(K, o.response(K, h * 3600)(dir, dv / 1000), false).pc); }) : null), [caseAt, dv, dir]);
  const COL = { '+T': '#38bdf8', '−T': '#0ea5e9', '+R': '#fbbf24', '−R': '#f59e0b', '+N': '#c084fc', '−N': '#a855f7' };
  const apply = () => { if (rec.best) { setDir(rec.best.dir); setDv(Math.round(rec.best.dv * 10000) / 10); } };
  const P = A ?? B, burnMin = (o.burnTime(dv / 1000) / 60);
  return (
    <>
      <div className="bar">
        <span className="mu sm">Encounter</span>
        {event && <button className={scr ? 'on' : ''} onClick={() => { setKey('screened'); setDv(0); }}>{event.ev.id} · T+{fx(event.ev.t / 3600, 1)} h</button>}
        {Object.entries(o.CASES).map(([kk, v]) => <button key={kk} className={key === kk ? 'on' : ''} onClick={() => { setKey(kk); setDv(0); }}>{v.label}</button>)}
        <span className="sep" />
        <span className="mono" style={{ marginLeft: 'auto' }}>TCA at 550 km · {fx(B.speed / 1000, 1)} km/s · {fx((Math.acos(o.dot(o.unit(C.A.v), o.unit(C.S.v))) * 180) / Math.PI, 0)}°</span>
      </div>
      <div className="g top">
        <div className="view" style={{ minHeight: 460 }}>
          <Canvas className="cv" style={{ width: '100%', height: '100%' }} label="Encounter plane" draw={(cv) => drawPlane(cv, B, A, o.HBR)} />
          <div className="hud mono" style={{ top: 10, right: 10 }}>Encounter plane at TCA</div>
          <div className="hud" style={{ bottom: 10, left: 10 }}><span style={{ color: '#f87171' }}>●</span> no burn <span style={{ color: '#38bdf8' }}>●</span> after burn · ellipses 1/2/3σ combined · <span style={{ color: '#fbbf24' }}>○</span> {o.HBR} m hard body</div>
        </div>
        <div className="pn">
          <h3>Risk <span className={'tag ' + pcCls(P.pc)}>{P.pc > o.PC_LIMIT ? 'MANEUVER' : P.pc > o.PC_GOAL ? 'WATCH' : 'CLEAR'}</span></h3>
          <table>
            <thead><tr><th /><th>No burn</th><th>After burn</th></tr></thead>
            <tbody>
              <tr><td>Pc (2D)</td><td><span className={'tag ' + pcCls(B.pc)}>{sci(B.pc)}</span></td><td>{A ? <span className={'tag ' + pcCls(A.pc)}>{sci(A.pc)}</span> : '—'}</td></tr>
              <tr><td>Miss m</td><td>{fx(B.dist, 0)}</td><td>{A ? fx(A.dist, 0) : '—'}</td></tr>
              <tr><td>TCA shift s</td><td>0</td><td>{A ? fx(A.dt - B.dt, 3) : '—'}</td></tr>
              <tr><td>R / T / N m</td><td>{B.rtnMiss.map((x) => fx(x, 0)).join(' / ')}</td><td>{A ? A.rtnMiss.map((x) => fx(x, 0)).join(' / ') : '—'}</td></tr>
              <tr><td>Mahalanobis</td><td>{fx(B.mahal, 2)}</td><td>{A ? fx(A.mahal, 2) : '—'}</td></tr>
              <tr><td>Diluted</td><td>{B.diluted ? 'yes' : 'no'}</td><td>{A ? (A.diluted ? 'yes' : 'no') : '—'}</td></tr>
              <tr><td>Max Pc (any σ)</td><td>{sci(B.max)}</td><td>{A ? sci(A.max) : '—'}</td></tr>
              {scr && <tr><td>1σ T m (pri / sec)</td><td>{fx(Math.sqrt(C.R1[1][1]), 0)} / {fx(C.s2[1], 0)}</td><td>held</td></tr>}
              <tr><td>2D method valid</td><td>{B.usable ? 'yes' : 'no'}</td><td>{A ? (A.usable ? 'yes' : 'no') : '—'}</td></tr>
            </tbody>
          </table>
          <h3>Avoidance burn <span className="mono">{dv > 0 ? fx(burnMin, 1) + ' min at 2 mN' : ''}</span></h3>
          <Slider label="Lead time" min={0} max={LEADS.length - 1} step={1} value={LEADS.indexOf(lead)} onChange={(i) => { setLead(LEADS[i]); setDv((d) => Math.min(d, Math.floor((500 * LEADS[i] * 3600 * o.RAISE0.thrust) / o.CRAFT.mass))); }} text={lead + ' h'} />
          <Slider label="Δv" min={0} max={Math.floor(maxDv*10)/10} step={0.1} value={Math.min(dv, maxDv)} onChange={setDv} text={fx(dv, 1) + ' mm/s'} />
          <div className="dirs" role="group" aria-label="Burn direction">{Object.keys(o.DIRS).map((d) => <button key={d} className={dir === d ? 'on' : ''} onClick={() => setDir(d)}>{d}</button>)}</div>
          <Slider label="Cov. scale" min={0.5} max={3} step={0.25} value={k} onChange={(v) => { setK(v); }} text={'×' + k.toFixed(2)} />
          <div className="bar">
            <button className="pri" disabled={!rec.best || (scr && lead*3600 > event.ev.t)} onClick={apply}>Apply recommended</button>
            <span className="sm">{rec.best ? <>{rec.best.dir} · {fx(rec.best.dv * 1000, 1)} mm/s → Pc {sci(rec.best.pc)}</> : 'No burn within limits'}</span>
          </div>
          <p className="sm mu">Smallest Δv bringing Pc ≤ {o.PC_GOAL.toExponential(0)} at this lead. Threshold {o.PC_LIMIT.toExponential(0)}. Secondary unchanged; covariance at TCA held through the burn.{scr ? ' Covariance is predicted over the lead time, as if tracking continued until then.' : ' Fixed covariance.'}{scr && lead * 3600 > event.ev.t ? ' This lead starts before the present.' : ''}</p>
          {scr && <>
            <button disabled={pl.busy.repeat || dv<=0 || dv>maxDv || lead*3600>event.ev.t}
              onClick={()=>pl.send('repeat',{tag, ev:event.ev, lead:lead*3600, dv:dv/1000, dir, cfg:pl.scr})}>
              {pl.busy.repeat ? 'Propagating…' : 'Re-screen after burn'}</button>
            {pl.error && <p role="alert">{pl.error}</p>}
            {repeated && <div className="sm" aria-live="polite">
              <strong>{repeated.count} objects · {repeated.rows.length} approaches inside {repeated.radius/1000} km</strong>
              <p>Selected pass · {repeated.selected ? repeated.selected.miss.toFixed(1)+' m' : 'outside search or unmatched'}</p>
              <p>Closest three · {repeated.rows.slice(0,3).map(r=>r.id+' '+r.miss.toFixed(1)+' m').join(' · ') || 'none'}</p>
              <p className="mu">Burn through day {repeated.span/86400}. Miss distance only, no Pc.</p>
            </div>}
          </>}
        </div>
      </div>
      <div className="g c3">
        <div className="pn"><h3>Pc vs Δv (mm/s) · {lead} h <Legend items={Object.entries(COL)} /></h3>
          <Chart label="Pc versus delta-v" spec={{ x: [0, 100], xt: [0, 25, 50, 75, 100],  y: [1e-10, 1], logy: true, yt: [1e-10, 1e-8, 1e-6, 1e-4, 1e-2, 1], yfmt: (t) => t.toExponential(0),
            hl: [{ v: o.PC_LIMIT, color: '#f87171' }, { v: o.PC_GOAL, color: '#4ade80' }], vl: dv > 0 ? [{ v: dv, color: '#e2e8f0' }] : [],
            series: Object.keys(o.DIRS).map((d, i) => ({ x: curve.xs, y: curve.ys[i], color: COL[d], width: d === dir ? 2.5 : 1.2, dash: d.startsWith('−') ? [5, 3] : [] })) }} /></div>
        <div className="pn"><h3>Pc vs lead time <span>{dv > 0 ? dir + ' ' + fx(dv, 1) + ' mm/s' : ''}</span></h3>
          {vsLead ? <Chart label="Pc versus lead" spec={{ x: [0.5, 48], logx: true, xt: [0.5, 1, 2, 6, 12, 24, 48], xfmt: (t) => t + ' h', y: [1e-10, 1], logy: true, yt: [1e-10, 1e-8, 1e-6, 1e-4, 1e-2, 1], yfmt: (t) => t.toExponential(0),
            hl: [{ v: o.PC_LIMIT, color: '#f87171' }, { v: o.PC_GOAL, color: '#4ade80' }], vl: [{ v: lead, color: '#e2e8f0' }],
            series: [{ x: LEADS, y: vsLead, color: COL[dir], width: 2 }, { x: LEADS, y: LEADS.map((h) => Math.max(1e-10, caseAt(h).before.pc)), color: '#f87171', width: 1, dash: [4, 4] }] }} />
            : <p className="sm mu" style={{ padding: '40px 0', textAlign: 'center' }}>Set a Δv to see how lead time changes its effect.</p>}</div>
        <div className="pn"><h3>Smallest Δv by direction · {lead} h</h3>
          <table><thead><tr><th>Dir.</th><th>Δv mm/s</th><th>Burn min</th></tr></thead>
            <tbody>{rec.rows.map((r) => <tr key={r.dir} style={rec.best && r.dir === rec.best.dir ? { color: '#4ade80' } : null}><td>{r.dir}</td><td>{r.dv ? fx(r.dv * 1000, 1) : '> ' + fx(maxDv, 0)}</td><td>{r.dv ? fx(o.burnTime(r.dv) / 60, 1) : '—'}</td></tr>)}</tbody></table>
          <p className="sm mu">Along-track burns grow with lead (≈ 3·Δv·t). Radial and cross-track do not.</p></div>
      </div>
    </>
  );
}

export default function OrbitDemo() {
  const [tab, setTab] = useState(()=>['od','screen','conj'].includes(new URLSearchParams(location.search).get('view'))?new URLSearchParams(location.search).get('view'):'raise');
  const [pl] = useState(() => new Pipeline());
  useSyncExternalStore(pl.subscribe, pl.getSnap);
  useEffect(() => {
    if (['od','screen'].includes(new URLSearchParams(location.search).get('view'))) pl.start();
    return () => pl.stop();
  }, [pl]);
  const go = (t) => { if (t === 'od' || t === 'screen') pl.start(); setTab(t); };
  const [notes, setNotes] = useState(false);
  const close = useCallback(() => setNotes(false), []);
  return (
    <div className="gnc orb">
      <div className="bar">
        {[['raise', 'Orbit raising'], ['od', 'Orbit determination'], ['screen', 'Screening'], ['conj', 'Conjunction avoidance']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}
        <span style={{ flex: 1 }} />
        <button onClick={() => setNotes(true)}>Design notes</button>
      </div>
      {notes && <OrbitNotes onClose={close} />}
      {tab === 'raise' && <RaiseTab />}
      {tab === 'od' && <OdTab pl={pl} next={() => go('screen')} />}
      {tab === 'screen' && <ScreenTab pl={pl} open={() => setTab('conj')} />}
      {tab === 'conj' && <ConjTab pl={pl} key={pl.event ? pl.event.id : 0} event={pl.event} />}
    </div>
  );
}
