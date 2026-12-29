import { useState, useSyncExternalStore } from 'react';
import { nice, sym, AXC } from './charts.js';
import { PC_LIMIT } from './orbit.js';
import { SEEDS } from './screen.js';
import { Canvas, Chart, Legend, Slider, Seg } from './orbitUi.jsx';
import { fx, sci, pcCls, fit } from './orbitFmt.js';

const RTN = ['Radial', 'Along-track', 'Cross-track'];
const QS = [0, 2e-12, 5e-12, 1e-11, 2e-11, 5e-11, 1e-10, 2e-10];
const EVERY = [40, 60, 120, 180, 300, 600];
const PCMIN = [0, 1e-10, 1e-9, 1e-8, 1e-7, 1e-6, 1e-5, 1e-4];
const ticks = (a, b, n = 4) => Array.from({ length: n + 1 }, (_, i) => +(a + ((b - a) * i) / n).toFixed(2));
const m3 = (s) => s.map((x) => fx(x, x < 10 ? 1 : 0)).join(' / ');
const Busy = ({ on, children }) => <span className={'tag ' + (on ? 'run' : 'pass')}>{on ? 'COMPUTING' : children}</span>;

export function OdTab({ pl, next }) {
  useSyncExternalStore(pl.subscribe, pl.getSnap);
  const c = pl.od, s = pl.sol, set = (v) => pl.setOd(v);
  const controls = (
    <>
      <Seg items={[['filter', 'Sequential filter'], ['batch', 'Batch least squares']]} value={c.method} onChange={(method) => set({ method })} />
      <Slider label="GNSS 1σ" min={1} max={30} step={1} value={c.sigma} onChange={(sigma) => set({ sigma })} text={c.sigma + ' m'} />
      <Slider label="Arc length" min={1} max={12} step={1} value={c.arc} onChange={(arc) => set({ arc })} text={c.arc + ' h'} />
      <Slider label="Fix interval" min={0} max={EVERY.length - 1} step={1} value={EVERY.indexOf(c.every)} onChange={(i) => set({ every: EVERY[i] })} text={c.every + ' s'} />
      <Slider label="Outage" min={0} max={80} step={5} value={c.gap} onChange={(gap) => set({ gap })} text={c.gap + ' %'} />
      <Slider label="Outage at" min={0.1} max={0.9} step={0.05} value={c.gapAt} disabled={!c.gap} onChange={(gapAt) => set({ gapAt })} text={Math.round(c.gapAt * 100) + ' %'} />
      <Slider label="Process noise" min={0} max={QS.length - 1} step={1} value={QS.indexOf(c.q)} onChange={(i) => set({ q: QS[i] })} text={c.q ? c.q.toExponential(0) : '0'} />
      <div className="bar">
        <button className={c.outliers ? 'on' : ''} onClick={() => set({ outliers: !c.outliers })}>3 % outliers</button>
        <button onClick={() => set({ seed: c.seed + 1 })}>New noise draw</button>
        <span style={{ flex: 1 }} /><button className="pri" onClick={next}>Screen →</button>
      </div>
    </>
  );
  if (!s) return <div className="pn">{controls}<p className="mu">{pl.error || 'Estimating…'}</p></div>;
  const R = s.rows, A = s.ahead, L = R[R.length - 1], x = R.map((r) => r.t / 3600), xa = A.map((r) => r.t / 3600);
  const ax = { x: [x[0], 0], xt: ticks(x[0], 0) }, filt = s.cfg.method === 'filter';
  const skip = filt ? Math.floor(R.length * 0.1) : 0;
  const errSpec = (k) => {
    const m = nice(Math.max(...R.slice(skip).map((r) => Math.max(3 * r.sig[k], Math.abs(r.err[k])))));
    return { ...ax, y: [-m, m], yt: sym(m), bands: [{ x, lo: R.map((r) => -3 * r.sig[k]), hi: R.map((r) => 3 * r.sig[k]), color: 'rgba(148,163,184,0.22)' }],
      series: [{ x, y: R.map((r) => r.err[k]), color: AXC[k], width: 1.5 }] };
  };
  const rm = nice(4 * s.cfg.sigma), nm = nice(Math.max(25, ...R.map((r) => r.nees)));
  const top = 10 ** Math.ceil(Math.log10(Math.max(...A.map((r) => Math.max(r.sig[1], Math.abs(r.err[1])))))), bot = 0.1;
  const lt = []; for (let v = bot; v <= top * 1.01; v *= 10) lt.push(+v.toPrecision(1));
  const nisOk = Math.abs(s.nis - 3) < 3 * Math.sqrt(6 / s.used) + (filt ? 0 : 0.1);
  return (
    <>
      <div className="g c2">
        <div className="pn"><h3>Tracking setup <Busy on={pl.busy.od}>SOLVED</Busy></h3>{controls}
          {c.method === 'batch' && c.q > 0 && <p className="sm l-warn">Batch ignores process noise inside the arc, so its covariance is optimistic.</p>}
          {pl.error && <p className="sm l-bad">{pl.error}</p>}</div>
        <div className="pn"><h3>Solution at end of arc <span className="mono">{s.it} Gauss–Newton it.{s.done ? '' : ' · not settled'}</span></h3>
          <div className="kpis">
            <div><small>Pos. error m</small><b>{fx(Math.hypot(...L.err), 2)}</b></div>
            <div><small>1σ RSS m</small><b>{fx(Math.hypot(...L.sig), 2)}</b></div>
            <div><small>Post-fit RMS m</small><b>{fx(s.rms, 2)}</b></div>
            <div><small>{filt ? 'Mean NIS (3)' : 'Mean χ² (3)'}</small><b style={{ color: nisOk ? undefined : '#f87171' }}>{fx(s.nis, 2)}</b></div>
            <div><small>Mean NEES (6)</small><b>{fx(s.nees, s.nees > 100 ? 0 : 1)}</b></div>
            <div><small>Fixes / rej.</small><b>{s.used}/{s.rej}</b></div>
          </div>
          <table><thead><tr><th>Ahead</th><th>1σ R / T / N m</th><th>Error R / T / N m</th></tr></thead>
            <tbody>{[0, 6, 12, 24, 48, 72].map((h) => { const r = A[h * 6]; return <tr key={h}><td>{h} h</td><td>{m3(r.sig)}</td><td>{m3(r.err)}</td></tr>; })}</tbody></table>
          <p className="sm mu">Simulated GNSS fixes. Process noise q in m²/s³ acts on truth and prediction. One run's NEES is noisy; 99.7 % bound is 20.1.</p></div>
      </div>
      <div className="g c3">
        {RTN.map((n, k) => <div className="pn" key={n}><h3>{n} error, m <Legend items={[['error', AXC[k]], ['±3σ', '#64748b']]} /></h3><Chart label={n + ' error'} spec={errSpec(k)} /></div>)}
        <div className="pn"><h3>{filt ? 'Pre-fit' : 'Post-fit'} residuals, m <Legend items={['X', 'Y', 'Z'].map((n, k) => [n, AXC[k]])} /></h3>
          <Chart label="Residuals" spec={{ ...ax, y: [-rm, rm], yt: sym(rm), hl: [{ v: 3 * s.cfg.sigma }, { v: -3 * s.cfg.sigma }], series: [0, 1, 2].map((k) => ({ x, y: R.map((r) => (r.res ? r.res[k] : null)), color: AXC[k], width: 1, alpha: 0.8 })) }} /></div>
        <div className="pn"><h3>Consistency <Legend items={[['NEES', '#38bdf8'], [filt ? 'NIS' : 'χ²', '#fbbf24']]} /></h3>
          <Chart label="NEES and NIS" spec={{ ...ax, y: [0, nm], yt: ticks(0, nm), hl: [{ v: 20.06, color: '#38bdf8' }, { v: 14.16, color: '#fbbf24' }],
            series: [{ x, y: R.map((r) => r.nis), color: '#fbbf24', width: 1, alpha: 0.6 }, { x, y: R.map((r) => r.nees), color: '#38bdf8', width: 2 }] }} /></div>
        <div className="pn"><h3>Predicted 1σ, m vs h <Legend items={['R', 'T', 'N'].map((n, k) => [n, AXC[k]])} /></h3>
          <Chart label="Predicted covariance" spec={{ x: [0, 72], xt: [0, 12, 24, 36, 48, 60, 72], y: [bot, top], logy: true, yt: lt,
            series: [...[0, 1, 2].map((k) => ({ x: xa, y: A.map((r) => r.sig[k]), color: AXC[k], width: 2 })), { x: xa, y: A.map((r) => Math.abs(r.err[1])), color: AXC[1], width: 1, dash: [3, 3], alpha: 0.7 }] }} /></div>
      </div>
      <p className="sm mu">Time in hours from the end of the arc. Dashed green in the prediction: actual along-track error.</p>
    </>
  );
}

function drawTimeline(cv, evs, hours, sel) {
  const { g, w, h } = fit(cv); if (!w) return [];
  const L = 44, Rr = 10, T = 8, B = 20, X = (t) => L + (t / hours) * (w - L - Rr), Y = (p) => T + ((-Math.log10(Math.max(p, 1e-10))) / 10) * (h - T - B);
  g.font = '10px ui-monospace, monospace'; g.lineWidth = 1; g.fillStyle = '#94a3b8'; g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let e = 0; e >= -10; e -= 2) { g.strokeStyle = 'rgba(148,163,184,.15)'; g.beginPath(); g.moveTo(L, Y(10 ** e)); g.lineTo(w - Rr, Y(10 ** e)); g.stroke(); g.fillText('1e' + e, L - 5, Y(10 ** e)); }
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const t of ticks(0, hours)) g.fillText(t + ' h', Math.min(X(t), w - 16), h - B + 5);
  g.setLineDash([4, 4]); g.strokeStyle = '#f87171'; g.beginPath(); g.moveTo(L, Y(PC_LIMIT)); g.lineTo(w - Rr, Y(PC_LIMIT)); g.stroke(); g.setLineDash([]);
  return evs.map((e) => {
    const px = X(e.t / 3600), py = Y(e.pc); g.fillStyle = e.pc > PC_LIMIT ? '#f87171' : e.pc > 1e-5 ? '#38bdf8' : '#4ade80';
    g.beginPath(); g.arc(px, py, e.key === sel ? 6 : 4, 0, 2 * Math.PI); g.fill();
    if (e.key === sel) { g.strokeStyle = '#fff'; g.stroke(); }
    return [px, py, e];
  });
}

export function ScreenTab({ pl, open }) {
  useSyncExternalStore(pl.subscribe, pl.getSnap);
  const [selKey, setSel] = useState(null);
  const c = pl.scr, r = pl.res, set = (v) => pl.setScr(v);
  const evs = r ? r.events.filter((e) => e.pc >= c.pcMin) : [], sel = evs.find((e) => e.key === selKey) ?? evs[0];
  const pick = (ev) => { const b = ev.currentTarget.getBoundingClientRect(), hits = drawTimeline(ev.currentTarget, evs, r.cfg.days * 24, sel?.key);
    const near = hits.map(([x, y, e]) => [Math.hypot(x - ev.clientX + b.left, y - ev.clientY + b.top), e]).sort((p, q) => p[0] - q[0])[0];
    if (near && near[0] < 14) setSel(near[1].key); };
  return (
    <>
      <div className="g c2">
        <div className="pn"><h3>Screening setup <Busy on={pl.busy.screen}>{r ? fx(r.ms, 0) + ' MS' : ''}</Busy></h3>
          <Slider label="Window" min={0.5} max={3} step={0.5} value={c.days} onChange={(days) => set({ days })} text={c.days + ' d'} />
          <Slider label="Miss radius" min={1} max={20} step={1} value={c.radius / 1000} onChange={(v) => set({ radius: v * 1000 })} text={c.radius / 1000 + ' km'} />
          <Slider label="Filter pad" min={0} max={50} step={5} value={c.pad / 1000} onChange={(v) => set({ pad: v * 1000 })} text={c.pad / 1000 + ' km'} />
          <Slider label="Min Pc shown" min={0} max={PCMIN.length - 1} step={1} value={PCMIN.indexOf(c.pcMin)} onChange={(i) => set({ pcMin: PCMIN[i] })} text={c.pcMin ? c.pcMin.toExponential(0) : 'all'} />
          <p className="sm mu">Synthetic catalogue. {SEEDS.length} objects (marked ◆) were seeded near the true path; the rest are random. Primary covariance comes from the current OD solution.</p>
          {pl.error && <p className="sm l-bad">{pl.error}</p>}</div>
        <div className="pn"><h3>Filter funnel <span>objects remaining</span></h3>
          {r && <div className="funnel">{r.funnel.map(([n, k]) => <div key={n}><span>{n}</span><i><b style={{ width: Math.max(0.5, (100 * k) / r.funnel[0][1]) + '%' }} /></i><em>{k}</em></div>)}</div>}
          {r && <p className="sm mu">{r.brackets} approaches refined · {r.events.length} inside the volume · {r.high} with Pc ≥ 1e-4</p>}</div>
      </div>
      {r && <div className="g top">
        <div className="pn"><h3>Conjunctions by Pc <span>{evs.length} shown</span></h3>
          <Canvas className="ch" label="Conjunction timeline" draw={(cv) => drawTimeline(cv, evs, r.cfg.days * 24, sel?.key)} onClick={pick} />
          <div className="evlist"><table><thead><tr><th>Object</th><th>TCA h</th><th>Miss m</th><th>km/s</th><th>Pc</th></tr></thead>
            <tbody>{evs.map((e) => <tr key={e.key} className={e === sel ? 'sel' : ''} onClick={() => setSel(e.key)}>
              <td><button onClick={() => setSel(e.key)}>{e.seeded ? '◆ ' : ''}{e.id}</button></td><td>{fx(e.t / 3600, 2)}</td><td>{fx(e.miss, 0)}</td><td>{fx(e.speed / 1000, 1)}</td><td><span className={'tag ' + pcCls(e.pc)}>{sci(e.pc)}</span></td></tr>)}</tbody></table></div>
          {!evs.length && <p className="sm mu">No conjunctions match.</p>}</div>
        <div className="pn"><h3>{sel ? sel.id : 'Event'} <span>{sel ? (sel.seeded ? 'seeded' : 'random') : ''}</span></h3>
          {sel && <>
            <table><tbody>
              <tr><td>TCA</td><td>T+{fx(sel.t / 3600, 2)} h</td></tr>
              <tr><td>Miss</td><td>{fx(sel.miss, 0)} m</td></tr>
              <tr><td>Rel. speed</td><td>{fx(sel.speed / 1000, 2)} km/s</td></tr>
              <tr><td>Pc from now</td><td><span className={'tag ' + pcCls(sel.pc)}>{sci(sel.pc)}</span></td></tr>
              <tr><td>Primary 1σ R/T/N</td><td>{m3(sel.sig1)} m</td></tr>
              <tr><td>Secondary 1σ R/T/N</td><td>{m3(sel.sig2)} m</td></tr>
            </tbody></table>
            <button className="pri" disabled={pl.busy.event || pl.busy.screen} onClick={() => pl.open(sel, open)}>{pl.busy.event ? 'Preparing…' : 'Open in avoidance'}</button>
            <p className="sm mu">Here covariance is predicted from now to TCA. In avoidance it is predicted from the decision time, one lead ahead of TCA.</p></>}
        </div>
      </div>}
    </>
  );
}
