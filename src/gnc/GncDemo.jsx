import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import './gnc.css';
import { Engine, SCENARIOS, WINDOW, requirements, nisBounds, rateDeg } from './engine.js';
import { loopAnalysis, MC, REQ } from './analysis.js';
import { CFG, RPM, MODES, LOGIC, DEFAULT_GAINS, D2R, sigma } from './sim.js';
import { norm } from './math.js';
import { plot, nice, sym, AXC, WHC } from './charts.js';
import Notes from './Notes.jsx';
import parity from './fswParity.json';

const PARITY = Math.max(...parity.rows.map((r) => r.err));

const Report = lazy(() => import('../GncPage.jsx'));
const WARPS = [1, 10, 30, 100, 200, 500];
const MAXRPM = CFG.hmax * RPM;
const TAG = { pass: 'PASS', fail: 'FAIL', run: 'RUN', idle: 'N/A' };
const deg = (x) => (x >= 10 ? x.toFixed(1) : x >= 1 ? x.toFixed(2) : x.toFixed(3)) + '°';

function Chart({ spec, small, label }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) plot(ref.current, spec); });
  return <canvas ref={ref} className={'ch' + (small ? ' s' : '')} role="img" aria-label={label} />;
}
const Legend = ({ items }) => <span className="leg">{items.map(([n, c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}</span>;
const XYZ = ['X', 'Y', 'Z'].map((n, i) => [n, AXC[i]]);
const Blk = ({ name, hz, children, cls = '', cpp }) => <div className={'blk ' + cls}><b><span>{name}{cpp && <i className="cpp">C++</i>}</span><em>{hz}</em></b>{children}</div>;

function summarize(runs, gains) {
  const n = runs.length, T = MC.horizon / MC.every + 1;
  const env = (k) => {
    const lo = [], hi = [], med = [];
    for (let i = 0; i < T; i++) { const v = runs.map((r) => r[k][i]).sort((a, b) => a - b); lo.push(v[0]); hi.push(v[n - 1]); med.push(v[n >> 1]); }
    return { lo, hi, med };
  };
  const ne = runs.map((r) => r.nees).filter(Number.isFinite), det = runs.map((r) => r.tDet).filter(Number.isFinite);
  return { runs, gains, done: n === MC.runs, rate: runs.filter((r) => r.ok).length / n, R: env('rate'), E: env('err'),
    nees: ne.reduce((a, b) => a + b, 0) / ne.length, detMax: Math.max(...det) };
}
const MCX = Array.from({ length: MC.horizon / MC.every + 1 }, (_, i) => (i * MC.every) / 60);

export default function GncDemo() {
  const [en] = useState(() => new Engine());
  useSyncExternalStore(en.subscribe, en.getSnap);
  const [tab, setTab] = useState('live');
  const [notes, setNotes] = useState(false);
  const [axis, setAxis] = useState(0);
  const [mc, setMc] = useState(null);
  const [noGl, setNoGl] = useState(false);
  const view = useRef(null), workers = useRef([]);
  const closeNotes = useCallback(() => setNotes(false), []);

  useEffect(() => {
    if (tab !== 'live') return undefined;
    let scene = null, dead = false, id, prev = performance.now(), last = 0;
    import('./scene.js').then((m) => { if (!dead) scene = m.createScene(view.current); }).catch(() => { if (!dead) setNoGl(true); });
    const tick = (now) => {
      en.advance(Math.max(0, (now - prev) / 1000)); prev = now;
      if (scene) scene.draw(en.sim);
      if (en.running && now - last > 120) { last = now; en.emit(); }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { dead = true; cancelAnimationFrame(id); if (scene) scene.dispose(); };
  }, [en, tab]);

  const stopMc = () => { workers.current.forEach((w) => w.terminate()); workers.current = []; };
  useEffect(() => stopMc, []);
  const runMc = () => {
    stopMc();
    const gains = { ...en.gains }, runs = [], k = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    setMc({ runs: [], gains, done: false });
    for (let j = 0; j < k; j++) {
      const w = new Worker(new URL('./mc.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => { runs.push(data.r); setMc(summarize(runs.slice(), gains)); if (runs.length === MC.runs) stopMc(); };
      w.postMessage({ from: j, n: MC.runs, stride: k, gains });
      workers.current.push(w);
    }
  };

  const gains = en.gains;
  const loop = useMemo(() => loopAnalysis(gains), [gains]);
  const s = en.sim, f = s.fsw, H = en.hist;
  const tabs = (
    <div className="bar">
      <button className={tab === 'live' ? 'on' : ''} onClick={() => setTab('live')}>Live simulation</button>
      <button className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Reference results</button>
      <span style={{ flex: 1 }} />
      <button onClick={() => setNotes(true)}>Design notes</button>
    </div>
  );
  if (tab === 'report') return (
    <div>
      <div className="gnc" style={{ marginBottom: 16 }}>{tabs}{notes && <Notes onClose={closeNotes} />}</div>
      <div className="max-w-4xl mx-auto"><Suspense fallback={<p>Loading…</p>}><Report /></Suspense></div>
    </div>
  );

  const t1 = Math.max(s.t, WINDOW), x = H.map((p) => p.t);
  const base = { x: [t1 - WINDOW, t1], xt: [0, 150, 300, 450, 600].map((d) => Math.round(t1 - WINDOW + d)) };
  const col = (fn) => H.map(fn);
  const wmax = nice(Math.max(0.1, ...H.flatMap((p) => p.w.map(Math.abs))));
  const rmax = Math.min(6000, nice(Math.max(500, ...H.flatMap((p) => p.rpm.map(Math.abs)))));
  const emax = nice(Math.max(0.005, ...H.map((p) => (p.sig ? Math.max(p.sig[axis], Math.abs(p.est[axis])) : 0))));
  const nb = f.nisN >= 10 && f.stAge < 5 ? nisBounds(f.nisN) : null;
  const nisOk = nb && f.nisAvg >= nb[0] && f.nisAvg <= nb[1];
  const nom = f.mode === 'NOMINAL', nIso = f.nIso(), mag = f.mode === 'DETUMBLE' || nIso > 1;
  const err = s.evalErr / D2R, rate = rateDeg(s);
  const stale = mc && (mc.gains.bw !== gains.bw || mc.gains.zeta !== gains.zeta);
  const load = (k) => en.act((_, e) => { e.running = true; e.load(k); });
  const mcSpec = (k, E, o) => ({ x: [0, 90], xt: [0, 15, 30, 45, 60, 75, 90], ...o,
    bands: [{ x: MCX, lo: E.lo, hi: E.hi, color: 'rgba(56,189,248,0.18)' }],
    series: [...mc.runs.map((r) => ({ x: MCX, y: r[k], color: r.ok ? '#38bdf8' : '#f87171', alpha: r.ok ? 0.25 : 0.9, width: 1 })), { x: MCX, y: E.med, color: '#f8fafc', width: 2 }] });
  const bode = { x: [1e-3, 2], logx: true, xt: [0.001, 0.01, 0.1, 1], vl: [{ v: loop.fc, color: '#4ade80' }] };

  return (
    <div className="gnc">
      {tabs}
      {notes && <Notes onClose={closeNotes} />}
      <div className="bar">
        <button className="pri" onClick={() => en.act((_, e) => { e.running = !e.running; })}>{en.running ? 'Pause' : 'Start'}</button>
        <button onClick={() => load(en.name)}>Reset</button>
        <span className="sep" />
        <span className="mu sm">Warp</span>
        {WARPS.map((w) => <button key={w} className={en.warp === w ? 'on' : ''} onClick={() => en.act((_, e) => { e.warp = w; })}>{w}×</button>)}
        <span className="sep" />
        <span className="mu sm">Scenario</span>
        {Object.entries(SCENARIOS).map(([k, v]) => <button key={k} className={en.name === k ? 'on' : ''} onClick={() => load(k)}>{v.label}</button>)}
        <span className="mono" style={{ marginLeft: 'auto' }}>T+{s.t.toFixed(0)} s</span>
      </div>

      <div className="g top">
        <div className="view">
          <div className="cv" ref={view} />
          {noGl && <p className="hud" style={{ top: 60, left: 12 }}>3D view needs WebGL. The simulation still runs.</p>}
          <div className="hud mono" style={{ top: 10, left: 10 }}>{f.mode} · {s.eph.lit ? 'sunlit' : 'eclipse'} · 550 km</div>
          <div className="hud" style={{ bottom: 10, left: 10 }}>Solid: body axes · Dashed: commanded axes · Drag to orbit · Not to scale</div>
        </div>
        <div className="pn">
          <h3>Mode <span className="mono">{(s.t - f.tMode).toFixed(0)} s</span></h3>
          <div className="modes">{MODES.map((m) => <div key={m} className={f.mode === m ? 'act' + (m === 'SAFE' ? ' safe' : '') : ''}>{m}</div>)}</div>
          <div className="kpis">
            <div><small>|ω| °/s</small><b>{rate.toFixed(rate < 0.1 ? 3 : 2)}</b></div>
            <div><small>{f.cmd ? 'Pointing err' : 'Sun angle'}</small><b>{deg(err)}</b></div>
            <div><small>Know. 3σ</small><b>{s.estErr ? ((3 * sigma(f.kf, axis)) / D2R).toFixed(3) + '°' : '—'}</b></div>
          </div>
          <h3>Target</h3>
          <div className="bar">
            {[['sun', 'Sun'], ['nadir', 'Nadir'], ['inertial', 'Inertial hold']].map(([k, l]) => (
              <button key={k} disabled={!nom} title={nom ? '' : 'Available in NOMINAL'} className={f.target === k ? 'on' : ''} onClick={() => en.act((q) => q.fsw.setTarget(k, q.t))}>{l}</button>
            ))}
          </div>
          <h3>Reaction wheels <span>rpm, limit ±{MAXRPM.toFixed(0)}</span></h3>
          {s.h.map((h, i) => {
            const p = Math.min(50, (Math.abs(h) / CFG.hmax) * 50);
            return (
              <div className="wh" key={i}>
                <span style={{ color: WHC[i] }}>RW{i + 1}</span>
                <div className="meter" title={'FDIR residual ' + (f.res[i] * 1e3).toFixed(3) + ' mN·m'}><i style={{ background: WHC[i], width: p + '%', left: (h < 0 ? 50 - p : 50) + '%' }} /></div>
                <span className="mono" style={{ textAlign: 'right' }}>{f.iso[i] ? <span className="l-bad">ISOLATED</span> : (h * RPM).toFixed(0)}</span>
                <button className={s.failed[i] ? 'bad' : ''} aria-label={(s.failed[i] ? 'Restore' : 'Fail') + ' RW' + (i + 1)} onClick={() => en.act((q) => q.failWheel(i))}>{s.failed[i] ? 'Restore' : 'Fail'}</button>
              </div>
            );
          })}
          <p className="sm mu">FDIR latency: <span className="mono">{s.latency === null ? '—' : s.latency.toFixed(1) + ' s'}</span> · threshold {(LOGIC.fdirFast * 1e3).toFixed(1)} mN·m for {LOGIC.fdirFastHold} s</p>
          <h3>Inject</h3>
          <div className="bar">
            <button onClick={() => en.kick(0.3)}>Disturb 0.3°/s</button>
            <button onClick={() => en.kick(3)}>Tumble 3°/s</button>
            <button className={s.stOff ? 'bad' : ''} onClick={() => en.act((q) => q.toggleTracker())}>{s.stOff ? 'Restore tracker' : 'Tracker outage'}</button>
            {f.mode === 'SAFE' && <button className="warn" onClick={() => en.act((q) => q.fsw.recover(q.t))}>Command recovery</button>}
          </div>
          <h3>Event log</h3>
          <div className="log">{s.events.map((e, i) => <div key={s.events.length - i + e.msg + e.t}><span className="mu">{e.t.toFixed(0)}</span><span className="mu">{e.src}</span><span className={'l-' + e.lvl}>{e.msg}</span></div>)}</div>
        </div>
      </div>

      <div className="arch">
        <div className="zone"><p>Truth / plant</p><div className="blks"><Blk name="Rigid body" hz="4 Hz">RK4, 4 wheels, 3 rods</Blk></div></div>
        <span className="arr">→</span>
        <div className="zone"><p>Sensors</p><div className="blks"><Blk name="Gyro" hz="4 Hz">Mag, CSS, tach</Blk><Blk name="ST" hz="1 Hz" cls={s.stOk ? '' : 'off'}>{s.stOk ? 'Tracking' : 'No fix'}</Blk></div></div>
        <span className="arr">→</span>
        <div className="zone fsw"><p>Flight software · measurements only · commands return to plant with 1-frame delay</p>
          <div className="blks">
            <Blk cpp name="Estimation" hz="4 Hz" cls={f.kf.aligned ? '' : 'off'}>{f.kf.aligned ? (f.stAge > 2 ? 'Gyro prop. ' + f.stAge.toFixed(0) + ' s' : 'MEKF, 6 states') : 'Awaiting fix'}</Blk>
            <Blk cpp name="Guidance" hz="4 Hz" cls={nom ? '' : 'off'}>{nom ? f.target : 'Idle'}</Blk>
            <Blk cpp={nom} name="Control" hz="4 Hz">{mag ? 'B-dot' : nom ? 'PID, 1°/s cap' : 'Sun pointing'}</Blk>
            <Blk cpp name="Allocation" hz="4 Hz" cls={mag ? 'off' : ''}>{mag ? 'Wheels off' : 'pinv, ' + (4 - nIso) + ' wheels'}</Blk>
            <Blk cpp name="FDIR" hz="4 Hz" cls={nIso || f.mode === 'SAFE' ? 'alert' : ''}>{f.mode === 'SAFE' ? 'SAFE' : nIso ? nIso + ' isolated' : 'Monitoring'}</Blk>
          </div>
        </div>
      </div>

      <p className="sm mu fswnote">C++17 core (WebAssembly). Plant and sensors are JavaScript. Max controller and MEKF difference from the Python reference: <span className="mono">{PARITY === 0 ? '0 (bit-identical)' : PARITY.toExponential(1)}</span> over {parity.steps.toLocaleString('en-US')} open-loop steps and two 4000 s closed-loop runs.</p>

      <div className="g c3">
        <div className="pn"><h3>Body rate, °/s <Legend items={XYZ} /></h3>
          <Chart label="Body rate" spec={{ ...base, y: [-wmax, wmax], yt: sym(wmax), series: AXC.map((c, i) => ({ x, y: col((p) => p.w[i]), color: c })) }} /></div>
        <div className="pn"><h3>Pointing error, ° <span>{f.cmd ? 'to target' : 'Sun angle'} · limit 0.1°</span></h3>
          <Chart label="Pointing error" spec={{ ...base, logy: true, y: [1e-3, 200], yt: [0.001, 0.01, 0.1, 1, 10, 100], hl: [{ v: REQ.point, color: '#fbbf24' }], series: [{ x, y: col((p) => p.e), color: '#38bdf8' }] }} /></div>
        <div className="pn"><h3>Wheel speed, rpm <Legend items={WHC.map((c, i) => [String(i + 1), c])} /></h3>
          <Chart label="Wheel speed" spec={{ ...base, y: [-rmax, rmax], yt: sym(rmax), series: WHC.map((c, i) => ({ x, y: col((p) => p.rpm[i]), color: c })) }} /></div>
      </div>

      <div className="g c3">
        <div className="pn">
          <h3>MEKF attitude error, ° <span className="bar">{['X', 'Y', 'Z'].map((a, i) => <button key={a} style={{ padding: '0 7px' }} className={axis === i ? 'on' : ''} onClick={() => setAxis(i)}>{a}</button>)}</span></h3>
          <Chart label="Estimation error with 3 sigma bounds" spec={{ ...base, y: [-emax, emax], yt: sym(emax), series: [
            { x, y: col((p) => (p.sig ? p.sig[axis] : null)), color: '#fbbf24', dash: [5, 4] },
            { x, y: col((p) => (p.sig ? -p.sig[axis] : null)), color: '#fbbf24', dash: [5, 4] },
            { x, y: col((p) => (p.est ? p.est[axis] : null)), color: AXC[axis] }] }} />
          <table><tbody>
            <tr><td>Mean NIS ({f.nisN} updates)</td><td>{nb ? f.nisAvg.toFixed(2) : '—'}</td><td className="mu">{nb ? nb[0].toFixed(2) + '–' + nb[1].toFixed(2) : 'E = 3'}</td><td><span className={'tag ' + (!nb ? 'idle' : nisOk ? 'pass' : 'fail')}>{!nb ? 'N/A' : nisOk ? 'OK' : 'OUT'}</span></td></tr>
            <tr><td>Inside ±3σ (dashed)</td><td>{en.total ? ((100 * en.inside) / en.total).toFixed(1) + ' %' : '—'}</td><td className="mu">99.7 %</td><td /></tr>
            <tr><td>Gyro bias est. / true, °/h</td><td>{f.kf.aligned ? ((f.kf.b[axis] / D2R) * 3600).toFixed(1) : '—'}</td><td className="mu">{((s.bias[axis] / D2R) * 3600).toFixed(1)}</td><td /></tr>
            <tr><td>Torque cmd |τ|, mN·m</td><td>{(norm(f.T) * 1e3).toFixed(2)}</td><td className="mu">≤ 4 /axis</td><td /></tr>
            <tr><td>Dipole cmd |m|, A·m²</td><td>{norm(f.m).toFixed(2)}</td><td className="mu">≤ 5 /axis</td><td /></tr>
          </tbody></table>
        </div>

        <div className="pn">
          <h3>Loop shaping, L(z) <span><button style={{ padding: '0 7px' }} onClick={() => en.setGains({ ...DEFAULT_GAINS })}>Defaults</button></span></h3>
          <label className="sl">ωn / 2π<input type="range" min="0.01" max="0.08" step="0.005" value={gains.bw} onChange={(e) => en.setGains({ ...gains, bw: +e.target.value })} /><span className="mono">{gains.bw.toFixed(3)} Hz</span></label>
          <label className="sl">Damping ζ<input type="range" min="0.4" max="1.2" step="0.05" value={gains.zeta} onChange={(e) => en.setGains({ ...gains, zeta: +e.target.value })} /><span className="mono">{gains.zeta.toFixed(2)}</span></label>
          <Chart small label="Bode magnitude" spec={{ ...bode, y: [-60, 80], yt: [-60, -20, 0, 40, 80], hl: [{ v: 0 }], series: [{ x: loop.f, y: loop.mag, color: '#38bdf8' }] }} />
          <Chart small label="Bode phase" spec={{ ...bode, y: [-270, -90], yt: [-270, -180, -90], hl: [{ v: -180 }], series: [{ x: loop.f, y: loop.ph, color: '#c084fc' }] }} />
          <p className="mono sm">PM {loop.pm.toFixed(0)}° · GM {loop.gm.toFixed(1)} / {loop.gmLow.toFixed(1)} dB · fc {loop.fc.toFixed(3)} Hz · DM {loop.delayMargin.toFixed(1)} s</p>
          <p className="sm mu">Gain (dB) and phase (°) vs frequency (Hz). GM upper / lower, DM delay margin.</p>
        </div>

        <div className="pn">
          <h3>Requirements</h3>
          <table><tbody>{requirements(en, loop, mc).map((r) => <tr key={r.name}><td>{r.name}</td><td className="mu">{r.lim}</td><td>{r.val}</td><td><span className={'tag ' + r.st}>{TAG[r.st]}</span></td></tr>)}</tbody></table>
        </div>
      </div>

      <div className="pn">
        <h3>Monte Carlo dispersion <span>{MC.runs} runs · tip-off 1–4°/s · inertia ±15 % · sensor noise 0.5–2×</span></h3>
        <div className="bar">
          <button className="pri" disabled={mc && !mc.done} onClick={runMc}>{mc && !mc.done ? mc.runs.length + ' / ' + MC.runs : 'Run Monte Carlo'}</button>
          {mc && mc.R && <span className="mono" style={{ marginLeft: 8 }}>Success {(100 * mc.rate).toFixed(0)} % ({mc.runs.filter((r) => r.ok).length}/{mc.runs.length}) · max detumble {mc.detMax.toFixed(0)} s · mean NEES {mc.nees.toFixed(1)}</span>}
          {stale && <span className="l-warn sm">Gains changed since this run</span>}
          <span style={{ marginLeft: 'auto' }} className="sm mu"><Legend items={[['median', '#f8fafc'], ['envelope', '#38bdf8'], ['failed', '#f87171']]} /> · minutes</span>
        </div>
        {mc && mc.R && (
          <div className="g c2">
            <div><p className="sm mu">|ω|, °/s</p><Chart label="Monte Carlo body rate" spec={mcSpec('rate', mc.R, { y: [0, 4], yt: [0, 1, 2, 3, 4], vl: [{ v: REQ.detumble / 60, color: '#fbbf24' }] })} /></div>
            <div><p className="sm mu">Pointing error, °</p><Chart label="Monte Carlo pointing error" spec={mcSpec('err', mc.E, { logy: true, y: [1e-3, 200], yt: [0.001, 0.01, 0.1, 1, 10, 100], hl: [{ v: REQ.point, color: '#fbbf24' }] })} /></div>
          </div>
        )}
      </div>
    </div>
  );
}
