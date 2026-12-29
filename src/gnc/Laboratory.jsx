import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import './gnc.css';
import { url } from './routes.js';
import { Toggle, Knob, Player, Measures, Trace, Export, Shell, SourceLinks, Tag } from './Instruments.jsx';
import { mission } from './experiments.js';
import { ORBIT, CFG, RPM, MODES } from './sim.js';
import { WHC } from './charts.js';
import before from './baseline.json';

const Attitude = lazy(() => import('./GncDemo.jsx'));
const Dynamics = lazy(() => import('./OrbitDemo.jsx'));
const Mechanics = lazy(() => import('./Mechanics.jsx'));
const Architecture = lazy(() => import('./Architecture.jsx'));
const Verification = lazy(() => import('./Verification.jsx'));
const BLUE = '#38bdf8', GREY = '#94a3b8', RED = '#f87171';
const deg = (x) => (x >= 10 ? x.toFixed(1) : x >= 1 ? x.toFixed(2) : x.toFixed(3)) + '°';

export default function Laboratory({ slug }) {
  const view = slug.split('/')[1] ?? '';
  const live = view === 'attitude-control' || view === 'orbit';
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      {view === 'attitude-control' ? <Attitude /> : view === 'orbit' ? <Dynamics />
        : view === 'flex' || view === 'landing' ? <Mechanics key={view} landingMode={view === 'landing'} />
        : view === 'architecture' ? <Architecture /> : view === 'verification' ? <Verification /> : <Console key={view} view={view} />}
      {live && <div className="gnc srcbar"><SourceLinks view={view} /></div>}
    </Suspense>
  );
}

function Spacecraft({ frame }) {
  const host = useRef(null), scene = useRef(null), latest = useRef(null);
  const [noGl, setNoGl] = useState(false);
  const eph = ORBIT.at(frame.t);
  useEffect(() => {
    const state = { t: frame.t, eph: ORBIT.at(frame.t), q: frame.q, fsw: { cmd: frame.cmd } };
    latest.current = state; scene.current?.draw(state);
  }, [frame]);
  useEffect(() => {
    let gone = false;
    import('./scene.js').then((mod) => {
      if (gone) return;
      scene.current = mod.createScene(host.current);
      scene.current.draw(latest.current);
    }).catch(() => { if (!gone) setNoGl(true); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);
  return (
    <div className="view">
      <div className="cv" ref={host} />
      {noGl && <p className="hud" style={{ top: 60, left: 12 }}>3D view needs WebGL. The simulation still runs.</p>}
      <div className="hud mono" style={{ top: 10, left: 10 }}>{frame.mode} · {eph.lit ? 'sunlit' : 'eclipse'} · 550 km</div>
      <div className="hud" style={{ bottom: 10, left: 10 }}>Solid: body axes · Dashed: commanded axes · Drag to orbit · Not to scale</div>
    </div>
  );
}

const DEFAULTS = { kind: 'wheel', noise: 1, inertia: 1, seed: 7, wheel: 1, offset: 240, delay: false };
function initial(view) {
  const q = new URLSearchParams(view === 'faults' ? location.search : '');
  const read = (key, min, max, d) => (q.has(key) && Number.isInteger(+q.get(key)) && +q.get(key) >= min && +q.get(key) <= max ? +q.get(key) : d);
  return { ...DEFAULTS, seed: read('seed', 1, 999, 7), wheel: read('wheel', 1, 4, 2) - 1, offset: read('offset', 0, 400, 240) };
}

const FDIR = 'fast: |u_cmd − Δh/Δt| > 0.2 mN·m, same sign, 2 frames\nslow: LPF(u_cmd − Δh/Δt, τ = 4 s) > 0.15 mN·m for 3 s';
function FdirNotes() {
  return (
    <>
      <h4>Fault detection</h4>
      <pre>{FDIR}</pre>
      <ul>
        <li>A ±0.4 mN·m null-space square wave keeps a dead motor observable. If one motor stops, the other three put that torque on the body until isolation.</li>
        <li>The fast test must hold both on time and with one extra frame of latency, and on two consecutive frames, so a single bad tachometer sample is rejected.</li>
        <li>After a fast isolation in pointing, the measured impulse deficit is repaid by the other wheels at up to 0.5 mN·m per axis. Skipped while slewing or saturated.</li>
        <li>Flight software sees measurements only. The fault flag stays in the simulator.</li>
      </ul>
      <h4>Previous detector</h4>
      <ul>
        <li>Slow test only: {before.latency.toFixed(1)} s latency and {before.peak.toFixed(2)}° peak on the default case; {before.grid.pass}/84 campaign cases passed.</li>
      </ul>
    </>
  );
}
function ScoreNotes() {
  return (
    <>
      <h4>Scoring</h4>
      <ul>
        <li>Nadir is commanded at 125 s. The event follows after the chosen offset.</li>
        <li>Settled once the error stays within 0.1° for 10 s. Any later excursion above 0.1° fails.</li>
        <li>The healthy run uses the same seed and dispersions.</li>
      </ul>
    </>
  );
}

function Console({ view }) {
  const [opts, set] = useState(() => initial(view));
  const change = (values) => set((o) => ({ ...o, ...values }));
  const result = useMemo(() => mission(opts), [opts]);
  const reference = useMemo(() => mission({ ...opts, kind: 'control' }), [opts]);
  const setup = view === 'faults' && (
    <>
      <Toggle label="Fault" value={opts.kind} set={(kind) => change({ kind })}
        items={[['wheel', 'Motor off'], ['pair', 'Two motors'], ['tracker', 'Tracker outage'], ['kick', 'Disturb 0.3°/s'], ['control', 'Healthy']]} />
      {['wheel', 'pair'].includes(opts.kind) && <><span className="sep" /><Toggle label="Wheel" value={opts.wheel} set={(wheel) => change({ wheel })} items={[0, 1, 2, 3].map((i) => [i, 'RW' + (i + 1)])} /></>}
      <span className="sep" />
      <button className={opts.delay ? 'warn' : ''} aria-pressed={opts.delay} onClick={() => change({ delay: !opts.delay })}>+1 frame latency</button>
      <label className="mu sm">Seed <input type="number" min="1" max="999" value={opts.seed} onChange={(e) => change({ seed: Math.min(999, Math.max(1, Math.round(+e.target.value))) })} /></label>
      <button onClick={() => set(DEFAULTS)}>Defaults</button>
    </>
  );
  return <Playback key={JSON.stringify(opts)} {...{ result, reference, view, opts, change, setup }} />;
}

// Compress the long slew and slow down around the fault.
function tourRate(t) {
  if (t < 125) return 2;
  if (t < 362) return 16;
  if (t < 368) return 0.5;
  return 4;
}
const after = (run) => Math.max(...run.samples.filter((s) => s.t >= run.t0 && s.t <= run.t0 + 35).map((s) => s.err));
const vec = (v, n = 4, k = 1) => v.map((x) => (x * k).toFixed(n)).join('  ');

function Playback({ result: r, reference, view, opts, change, setup }) {
  const guided = view === '', computer = view === 'computer';
  const [t, seek] = useState(guided ? 120 : Math.max(120, r.t0 + (computer ? 5 : -5)));
  const [compare, setCompare] = useState(true);
  const rows = r.samples, end = guided ? 420 : rows.at(-1).t;
  const i = Math.min(rows.length - 1, Math.max(0, Math.round((t - 120) / CFG.dt)));
  const f = rows[i];
  const series = useMemo(() => r.samples.map((v, n) => {
    const k = (v.t - before.t0) / before.dt;
    return { t: v.t, err: v.tracked ? v.err : null, base: reference.samples[n].tracked ? reference.samples[n].err : null,
      old: Number.isInteger(k) ? before.err[k] : undefined, signal: 1000 * v.res[opts.wheel], load: v.load, nominal: reference.samples[n].load };
  }), [r, reference, opts.wheel]);
  const eventAfter = r.correct === null ? null : r.t0 + r.correct;
  const [post, postRef] = useMemo(() => [after(r), after(reference)], [r, reference]);
  const steps = [
    [120, 'Sun pointing', 'Four healthy wheels. Gyro, star tracker and tachometer measurements only.'],
    [125, 'Slew to nadir', 'Slew limited to 1°/s. Settled after ' + r.settle.toFixed(0) + ' s.'],
    [r.t0, 'RW2 motor off', 'The null-space probe on the other three wheels now torques the body.'],
    [eventAfter ?? r.t0 + 10, 'Isolate and reallocate', 'Two frames of missing torque isolate RW2 after ' + r.correct?.toFixed(2) + ' s. The rest take over and repay the lost impulse.'],
    [r.t0 + 25, 'Result', 'Peak after the fault ' + post.toFixed(3) + '° (healthy ' + postRef.toFixed(3) + '°, limit 0.1°). The previous detector took ' + before.latency.toFixed(1) + ' s and reached ' + before.peak.toFixed(2) + '°.'],
  ];
  const at = steps.findLastIndex(([time]) => f.t >= time);
  const domain = guided ? [340, 420] : [Math.max(120, r.t0 - 25), Math.min(end, r.t0 + (opts.kind === 'tracker' ? 215 : 90))];
  const focus = series.filter((a) => a.t >= domain[0] && a.t <= domain[1]);
  const seen = eventAfter != null && f.t >= eventAfter;
  const csv = () => rows.map((v) => ({ seed: opts.seed, scenario: opts.kind, selectedRW: opts.wheel + 1, eventSec: r.t0, noiseScale: opts.noise, inertiaScale: opts.inertia, delaySec: opts.delay ? 0.25 : 0, seconds: v.t, mode: v.mode, trackerFix: v.tracker, gyroRadSec: v.gyro.join(' '), tachNms: v.tach.join(' '), fieldT: v.field.join(' '), pointingDeg: v.tracked ? v.err : null, peakWheelPercent: v.load, threeSigmaDeg: v.sigma, isolated: v.iso.map(Number).join(' '), wheelMomentumNms: v.h.join(' '), driveNm: v.drive.join(' '), residualNm: v.res.join(' ') }));

  const bar = guided ? (
    <>
      <button className={compare ? 'on' : ''} aria-pressed={compare} onClick={() => setCompare(!compare)}>Compare previous detector</button>
      <a className="btn" href={url('faults')}>Change fault</a>
      <a className="btn" href={url('attitude-control')}>Live simulation</a>
      <Export file={'telemetry-' + opts.seed} rows={csv} />
    </>
  ) : computer ? (
    <>
      <button onClick={() => seek(Math.max(120, f.t - CFG.dt))}>−1 frame</button>
      <button onClick={() => seek(Math.min(end, f.t + CFG.dt))}>+1 frame</button>
      <span className="sep" />
      <button onClick={() => seek(r.t0)}>Fault</button>
      <button onClick={() => seek(eventAfter)}>Isolation</button>
      <Export file={'telemetry-' + opts.seed} rows={csv} />
    </>
  ) : <>{setup}<Export file={'telemetry-' + opts.seed} rows={csv} /></>;

  const notes = (
    <>
      {computer && <>
        <h4>Frames</h4>
        <ul>
          <li>MEKF, controller and supervisor are C++17 in WebAssembly at a fixed 0.25 s step.</li>
          <li>Each frame shows the measurements at that time. Wheel drive is the command computed one frame earlier.</li>
          <li>An isolated wheel keeps its momentum and coasts on friction.</li>
        </ul>
      </>}
      <FdirNotes />
      <ScoreNotes />
      <h4>Limits</h4>
      <ul>
        <li>Rigid body, perfect ephemeris. The only wheel fault is a full motor loss; a partial loss falls to the slow test.</li>
        <li>Two wheels out: SAFE on magnetic damping. Tracker outage: SAFE after 120 s, then a scripted recovery command.</li>
        <li>Extra latency delays every measurement by one frame. No hardware timing.</li>
      </ul>
    </>
  );

  return (
    <Shell view={view} bar={bar} notes={notes}>
      <Player start={120} end={end} t={t} seek={seek} speed={computer ? 1 : 4} guidedRate={guided ? tourRate : null} autoplay={guided} />
      <div className="g top">
        {computer ? <Computer f={f} /> : <Spacecraft frame={f} />}
        <div className="pn">
          <h3>Mode <span className="mono">seed {opts.seed}</span></h3>
          <div className="modes">{MODES.map((m) => <div key={m} className={f.mode === m ? 'act' + (m === 'SAFE' ? ' safe' : '') : ''}>{m}</div>)}</div>
          <Measures rows={[
            ['|ω| °/s', f.rate.toFixed(f.rate < 0.1 ? 3 : 2)],
            [f.tracked ? 'Pointing err' : 'Sun angle', deg(f.err)],
            ['Know. 3σ', f.sigma.toFixed(3) + '°'],
          ]} />
          {guided && <>
            <h3>Sequence</h3>
            <div className="steps">{steps.map(([time, name], n) => (
              <button key={name} className={at === n ? 'on' : ''} aria-pressed={at === n} onClick={() => seek(time)}><span>{n + 1}. {name}</span><span className="mono">{time} s</span></button>
            ))}</div>
            <p style={{ minHeight: 55 }} aria-live="polite">{steps[at][2]}</p>
          </>}
          {view === 'faults' && <>
            <h3>Case</h3>
            <Knob name="Event offset" unit="s" value={opts.offset} min={0} max={400} step={1} set={(offset) => change({ offset })} />
            <Knob name="Inertia" unit="×" value={opts.inertia} min={0.8} max={1.2} step={0.05} digits={2} set={(inertia) => change({ inertia })} />
            <Knob name="Sensor noise" unit="×" value={opts.noise} min={0.5} max={2} step={0.1} digits={1} set={(noise) => change({ noise })} />
          </>}
          <h3>Reaction wheels <span>rpm</span></h3>
          {f.h.map((h, j) => {
            const p = Math.min(50, (Math.abs(h) / CFG.hmax) * 50);
            return (
              <div className="wh" key={j} style={{ gridTemplateColumns: '34px 1fr 70px' }}>
                <span style={{ color: WHC[j] }}>RW{j + 1}</span>
                <div className="meter"><i style={{ background: WHC[j], width: p + '%', left: (h < 0 ? 50 - p : 50) + '%' }} /></div>
                <span className="mono" style={{ textAlign: 'right' }}>{f.iso[j] ? <span className="l-bad">ISOLATED</span> : (h * RPM).toFixed(0)}</span>
              </div>
            );
          })}
          <p className="sm mu">FDIR latency: <span className="mono">{seen ? r.correct.toFixed(2) + ' s' : '—'}</span> · threshold 0.2 mN·m for 0.5 s</p>
          {!guided && <>
            <h3>Event log</h3>
            <div className="log">{r.events.filter((e) => e.t <= f.t && e.t >= 120).reverse().map((e, n) => (
              <div key={n} onClick={() => seek(e.t)}><span className="mu">{e.t.toFixed(1)}</span><span className="mu">{e.src}</span><span className={'l-' + e.lvl}>{e.msg}</span></div>
            ))}</div>
          </>}
        </div>
      </div>
      <div className="g c3">
        <Trace label="Pointing error, °" domain={domain} data={focus} limit={0.1} cursor={t} seek={seek}
          lines={[...(guided && compare ? [['old', RED, 'Previous']] : []), ['err', BLUE, 'This run'], ['base', GREY, 'Healthy', [4, 4]]]} />
        <Trace label={'RW' + (opts.wheel + 1) + ' FDIR residual, mN·m'} domain={domain} data={focus} cursor={t} seek={seek} lines={[['signal', WHC[opts.wheel], 'RW' + (opts.wheel + 1)]]} />
        <div className="pn">
          <h3>Requirements <span>full run</span></h3>
          <table>
            <thead><tr><th>Check</th><th>Limit</th><th>Value</th><th /></tr></thead>
            <tbody>
              <tr><td>Settling</td><td>≤ 400 s</td><td>{r.settle === null ? '—' : r.settle.toFixed(1) + ' s'}</td><td><Tag ok={r.settle !== null && r.settle <= 400} /></td></tr>
              <tr><td>Peak after settling</td><td>≤ 0.1°</td><td>{r.settle === null ? '—' : r.peak.toFixed(3) + '°'}</td><td><Tag ok={r.pointing} /></td></tr>
              <tr><td>Healthy run</td><td /><td>{reference.peak.toFixed(3) + '°'}</td><td /></tr>
              {['wheel', 'pair'].includes(opts.kind) && <tr><td>FDIR latency</td><td>≤ 30 s</td><td>{r.correct === null ? '—' : r.correct.toFixed(2) + ' s'}</td><td><Tag ok={r.correct !== null && r.correct <= 30} /></td></tr>}
              <tr><td>False isolation</td><td>none</td><td>{r.alarm ? 'yes' : 'none'}</td><td><Tag ok={!r.alarm} /></td></tr>
              <tr><td>Wheel momentum</td><td>&lt; 100 %</td><td>{r.mom.toFixed(0)} %</td><td><Tag ok={r.mom < 100} /></td></tr>
              {guided && <tr><td>Previous detector</td><td>≤ 0.1°</td><td>{before.peak.toFixed(3)}°</td><td><Tag ok={false} /></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </Shell>
  );
}

function Computer({ f }) {
  const groups = [
    ['Measurements', [
      ['Gyro', vec(f.gyro, 4, 1e3), 'mrad/s'],
      ['Magnetometer', vec(f.field, 3, 1e6), 'µT'],
      ['Wheel momentum', vec(f.tach, 4, 1e3), 'mN·m·s'],
      ['Star tracker', f.tracker ? 'fix' : 'no fix, age ' + f.age.toFixed(2) + ' s', ''],
    ]],
    ['Flight software', [
      ['Estimated q', vec(f.estimate), ''],
      ['Gyro bias', vec(f.gyroBias, 3, 1e6), 'µrad/s'],
      ['Commanded q', f.cmd ? vec(f.cmd.q) : '—', ''],
      ['Body torque', vec(f.torque, 3, 1e3), 'mN·m'],
      ['FDIR residual', vec(f.res, 3, 1e3), 'mN·m'],
    ]],
    ['Commands', [
      ['Wheel drive', vec(f.drive, 3, 1e3), 'mN·m'],
      ['Dipole', vec(f.dipole, 3), 'A·m²'],
    ]],
  ];
  return (
    <div className="pn">
      <h3>Frame {Math.round(f.t / CFG.dt)} <span>4 Hz · q scalar first</span></h3>
      {groups.map(([g, rows]) => (
        <div key={g} className={'zone' + (g === 'Flight software' ? ' fsw' : '')}>
          <p>{g}{g === 'Flight software' && <i className="cpp">C++</i>}</p>
          <table><tbody>{rows.map(([k, v, u]) => <tr key={k}><td style={{ width: 130 }}>{k}</td><td style={{ whiteSpace: 'pre-wrap' }}>{v}</td><td className="mu" style={{ width: 70 }}>{u}</td></tr>)}</tbody></table>
        </div>
      ))}
    </div>
  );
}
