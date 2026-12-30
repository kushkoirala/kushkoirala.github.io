import { useEffect, useMemo, useRef, useState } from 'react';
import { Knob, Measures, Player, Trace, Export, Toggle, Shell, Tag } from './Instruments.jsx';
import { Legend } from './orbitUi.jsx';
import { nice } from './charts.js';
import { REFERENCE, SLOPE, VEHICLE, REPLAN, CUTOFF, KICK, TOLERANCE, plan, fly, storedPlan, phases } from './descent.js';

const blue = '#38bdf8', amber = '#fbbf24', grey = '#94a3b8', high = '#fb923c', low = '#38bdf8', white = '#e2e8f0';
const tint = (ph) => (ph === 1 ? low : high);
const base = { loss: 0, wind: 0, bias: 0, feedback: true };
const preset = [['Nominal', base], ['Lateral Δv', { ...base, wind: 5 }], ['Thrust loss', { ...base, loss: 5 }], ['Altimeter bias', { ...base, bias: -6 }]];
const SPARE = VEHICLE.mass - VEHICLE.dry;
const knobs = [
  ['alt', 'Altitude', 400, 2500, 25, 'm', 1, 0], ['range', 'Range', 0, 3000, 25, 'm', 1, 0],
  ['vz', 'Vertical speed', -110, 0, 1, 'm/s', 1, 0], ['vh', 'Outward speed', -100, 120, 1, 'm/s', 1, 0],
  ['tmin', 'Min thrust', 2000, 8000, 100, 'kN', 1000, 2], ['tmax', 'Max thrust', 9000, 20000, 100, 'kN', 1000, 2],
];
const has = (d) => d >= 0.05;
const sw = (p) => [has(p.t1) ? p.t1 : null, has(p.t2 - p.t1) ? p.t2 : null];
const f2 = (v) => (v == null ? '—' : v.toFixed(2));
const signed = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);
const grid = (max, n) => { const s = nice(max / n), o = []; for (let v = 0; v <= max + 1e-6; v += s) o.push(v); return o; };

let cache = null;
const reference = () => {
  if (!cache) { const full = plan(REFERENCE); cache = { s: REFERENCE, full, result: fly(REFERENCE, full, base), stored: storedPlan() }; }
  return cache;
};

/** Solves and flies in a worker, keeping only the latest request. */
function useDescent(s, options) {
  const [out, setOut] = useState(reference);
  const job = useRef(null);
  useEffect(() => {
    const w = new Worker(new URL('./descent.worker.js', import.meta.url), { type: 'module' });
    const j = { w, id: 0, busy: false, next: null };
    j.send = (m) => { j.busy = true; w.postMessage(m); };
    w.onmessage = ({ data }) => {
      setOut(data);
      j.busy = false;
      if (j.next) { const m = j.next; j.next = null; j.send(m); }
    };
    job.current = j;
    return () => { w.terminate(); job.current = null; };
  }, []);
  const [asked, ask] = useState(0);
  useEffect(() => {
    const j = job.current;
    if (!j || (j.id === 0 && s === REFERENCE && options === base)) return;
    const m = { id: ++j.id, s, options };
    ask(m.id);
    if (j.busy) j.next = m; else j.send(m);
  }, [s, options]);
  return [out, (out.id ?? 0) < asked];
}

function Notes() {
  return <>
    <h4>Model</h4>
    <pre>{'ṙ = v,  v̇ = T / m − g ẑ,  ṁ = −α |T|\nα = 4.53e-4 s/m,  g = 3.7114 m/s²,  m = 1905 → 1505 kg\n|T| = Tmax → Tmin → Tmax\nT / |T| = p / |p|,  p(s) = a + b (s − ½),  s = t / tf'}</pre>
    <ul>
      <li>Minimum-fuel point-mass descent. Without path constraints the optimal thrust is max–min–max and the primer vector p is linear in time.</li>
      <li>The solver chooses the three phase durations and the six primer coefficients. The first or middle phase may vanish, giving min–max or one burn.</li>
      <li>Each phase is 12 constant-thrust segments, integrated exactly.</li>
      <li>A feasible SQP minimizes propellant. Every step is restored onto the terminal conditions (zero position and velocity). Up to six starting guesses; the better of the first two solutions is kept.</li>
      <li>C++ compiled to WebAssembly, with a Python reference.</li>
    </ul>
    <h4>Glide slope</h4>
    <ul>
      <li>If the path dips under the 4° cone, a kink along the cone normal is added to the primer and the lowest point is held 0.5 m above the cone. A second kink lifts the final approach if needed.</li>
      <li>Plans more than 1 cm under the cone in the first 99 % of the flight are rejected. This is a local method: “no landing found” does not prove that none exists.</li>
    </ul>
    <h4>Feedback</h4>
    <pre>{'T = T_plan + m (0.15 (r_plan − r) + 0.75 (v_plan − v))'}</pre>
    <ul>
      <li>A bang-bang plan leaves no spare thrust. Once a second, if tracking error builds up or delivered thrust differs from the command, the solver replans from the measured state.</li>
      <li>A thrust reserve was not used: narrowing both limits by 8 % costs about 37 of the 39 kg spare in the reference case.</li>
      <li>PD trims between replans and in the last {CUTOFF} s. If replanning fails, the previous plan is kept.</li>
      <li>Pass: contact within 5 m, below 2 m/s, and above the glide slope (1 cm tolerance).</li>
    </ul>
    <h4>Comparison</h4>
    <ul>
      <li>The stored solution is 240 segments from an offline optimizer that is not included. Its switch times are inferred from the impulse in each half of the flight.</li>
    </ul>
    <h4>Limits</h4>
    <ul>
      <li>No attitude, tilt limit, terrain, noise or contact dynamics. See the <a href="/projects/mars-lander/">Mars lander</a> and <a href="/projects/mars-lander/pioneer/">Pioneer</a> pages.</li>
      <li>Delivered thrust is assumed measured. An altimeter bias is invisible to guidance.</li>
      <li>The 24 m/s cross-range speed of the reference case is kept for every start.</li>
    </ul>
  </>;
}

function Comparison({ live, stored, same }) {
  const a = sw(live), b = sw(stored);
  const rows = [['Max → min, s', a[0], b[0]], ['Min → max, s', a[1], b[1]], ['Touchdown, s', live.tf, stored.tf], ['Propellant, kg', live.fuel, stored.fuel]];
  return (
    <div className="pn">
      <h3>Live solver and stored solution <span>{same ? 'Undisturbed plan' : 'Both for the reference case'}</span></h3>
      <table>
        <thead><tr><th /><th>Live</th><th>Stored</th><th>Difference</th></tr></thead>
        <tbody>{rows.map(([n, x, y]) => <tr key={n}><td>{n}</td><td>{f2(x)}</td><td>{f2(y)}</td><td>{x == null ? '—' : signed(x - y)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export default function Descent() {
  const [s, setS] = useState(REFERENCE);
  const [options, set] = useState(base);
  const [clock, seek] = useState(0);
  const [compare, setCompare] = useState(false);
  const [{ s: shown, full, result }, busy] = useDescent(s, options);
  const ref = reference(), stored = ref.stored;
  const same = shown === REFERENCE || knobs.every(([k]) => shown[k] === REFERENCE[k]);
  const rows = result?.rows;
  const runs = useMemo(() => (rows ? phases(rows) : []), [rows]);
  const plotRows = useMemo(() => {
    if (!rows) return [];
    const o = [];
    rows.forEach((r, i) => {
      const kn = r.thrust / 1000, q = { t: r.t, margin: r.margin, hi: r.phase === 1 ? null : kn, lo: r.phase === 1 ? kn : null };
      if (i > 0 && rows[i - 1].phase !== r.phase) {
        const prev = rows[i - 1];
        o.push({ t: prev.t, margin: prev.margin, hi: r.phase === 1 ? null : kn, lo: r.phase === 1 ? kn : null });
      }
      o.push(q);
    });
    if (compare) o.push(...stored.rows.map((r) => ({ t: r.t, sm: r.margin, sk: r.thrust / 1000 })));
    return o;
  }, [rows, compare, stored]);
  const extent = useMemo(() => {
    let r = shown.range, z = shown.alt;
    for (const q of rows ?? []) { r = Math.max(r, q.range); z = Math.max(z, q.z); }
    if (compare) for (const q of stored.rows) { r = Math.max(r, q.range); z = Math.max(z, q.z); }
    return [Math.max(1000, r * 1.06), Math.max(500, z * 1.1)];
  }, [rows, shown, compare, stored]);
  const [range, ymax] = extent;
  const X = (x) => 55 + 555 * x / range, Y = (y) => 306 - 263 * y / ymax;
  const path = (a) => a.map((q, j) => (j ? 'L' : 'M') + X(q.range).toFixed(1) + ' ' + Y(q.z).toFixed(1)).join('');
  const segs = useMemo(() => runs.map((q) => {
    const part = rows.slice(q.i0).filter((r) => r.t <= q.to);
    return { ...q, part, d: part.map((r, j) => (j ? 'L' : 'M') + (55 + 555 * r.range / range).toFixed(1) + ' ' + (306 - 263 * r.z / ymax).toFixed(1)).join('') };
  }), [runs, rows, range, ymax]);
  const reset = (v) => { set(v); seek(0); };
  const last = result?.last;
  const t = last ? Math.min(clock, last.t) : 0;
  let idx = 0;
  if (rows) { let hi = rows.length - 1; while (idx < hi) { const m = (idx + hi) >> 1; if (rows[m].t < t) idx = m + 1; else hi = m; } }
  const p = rows ? rows[idx] : { range: shown.range, z: shown.alt, speed: Math.hypot(shown.vz, shown.vh), thrust: 0 };
  const [t1, t2] = sw(full);
  const marks = runs.slice(1).map((q) => ({ v: q.from, color: '#c084fc' }));
  const bands = runs.filter((q) => q.phase !== 1).map((q) => [q.from, q.to, 'rgba(251,146,60,0.10)']);
  const domain = last ? [0, compare ? Math.max(last.t, stored.tf) : last.t] : [0, 1];
  const extra = (k) => (compare ? [[k, white, 'Stored', [5, 4], 1.2]] : []);
  const solveText = busy ? 'Solving…' : 'Solved in ' + Math.max(1, Math.round(full.ms)) + ' ms';

  return (
    <Shell view="landing" bar={<>
      <span className="mu sm">Scenario</span>
      {preset.map(([name, v]) => <button key={name} className={options === v ? 'on' : ''} onClick={() => reset(v)}>{name}</button>)}
      <span className="sep" />
      <button className={compare ? 'on' : ''} aria-pressed={compare} onClick={() => setCompare(!compare)}>Compare stored</button>
      <Export rows={rows ?? []} file="descent-enu" />
    </>} notes={<Notes />}>
      {last && <Player start={0} end={last.t} t={t} seek={seek} speed={4} autoplay />}
      <div className="g top">
        <div className="stack">
          <div className="view stage">
            <svg viewBox="0 0 650 370" role="img" aria-label="Powered descent in altitude and horizontal range, colored by thrust phase">
              {grid(ymax, 4).map((z) => <g key={z}><path d={'M55 ' + Y(z) + 'H610'} stroke="#ffffff22" /><text fill={grey} x="47" y={Y(z) + 4} textAnchor="end">{z}</text></g>)}
              <text x="23" y="26" fill={grey}>Altitude, m</text>
              <text x="610" y="26" textAnchor="end" fill={blue}>{p.speed.toFixed(1)} m/s</text>
              <path d={'M55 306 L610 ' + Y(range * SLOPE) + ' V306 Z'} fill="#fbbf2418" stroke={amber} strokeDasharray="4 5" />
              <path d="M0 306H650V370H0Z" fill="#1c1917" />
              <path d="M0 306H650" stroke={amber} />
              {grid(range, 5).map((r) => <text key={r} fill={grey} x={X(r)} y="327" textAnchor="middle">{+(r / 1000).toFixed(2)} km</text>)}
              {segs.map((q) => <path key={q.from} d={q.d} fill="none" stroke={tint(q.phase)} strokeWidth="2" opacity=".45" />)}
              {compare && <path d={path(stored.rows)} fill="none" stroke={white} strokeDasharray="5 4" />}
              {segs.filter((q) => q.from < p.t).map((q) => <path key={q.from} d={q.to <= p.t ? q.d : path(q.part.filter((r) => r.t <= p.t))} fill="none" stroke={tint(q.phase)} strokeWidth="3" />)}
              {segs.slice(1).map((q, i) => {
                const r = q.part[0], x = X(r.range), y = Y(r.z), left = x > 520;
                return <g key={q.from}><circle cx={x} cy={y} r="4.5" fill="#05080f" stroke={white} strokeWidth="1.8" />
                  <text x={x + (left ? -10 : 10)} y={y + (i % 2 && y < 270 ? 20 : -12)} fill={white} fontSize="12" textAnchor={left ? 'end' : 'start'}>{q.from.toFixed(1)} s</text></g>;
              })}
              <g transform={'translate(' + X(p.range) + ' ' + (Y(p.z) - 10) + ')'}>
                {last && t < last.t && <path d={'M-3 5L0 ' + (8 + 18 * p.thrust / shown.tmax) + ' L3 5Z'} fill={tint(p.phase)} />}
                <path d="M-8 -4L-4 -10H4L8 -4V4H-8Z" fill="#e9e2d2" stroke="#543a2c" />
                <path d="M-5 3L-12 10H-16 M5 3L12 10H16" fill="none" stroke="#ffc28b" strokeWidth="2" />
              </g>
              <circle cx={X(0)} cy={306} r="3" fill={blue} />
            </svg>
            <div className="hud" style={{ bottom: 8, right: 10 }}>
              <Legend items={[['Max thrust', high], ['Min thrust', low], ['4° glide slope', amber], ...(compare ? [['Stored', white]] : [])]} />
            </div>
          </div>
          {compare && <Comparison live={same ? full : ref.full} stored={stored} same={same} />}
        </div>
        <div className="pn">
          <h3>Start <span><button disabled={s === REFERENCE} onClick={() => setS(REFERENCE)}>Reference case</button></span></h3>
          {knobs.map(([k, name, min, max, step, unit, sc, digits]) => <Knob key={k} {...{ name, unit, digits }} min={min / sc} max={max / sc} step={step / sc} value={s[k] / sc} set={(v) => setS({ ...s, [k]: v * sc })} />)}
          <h3>Plan <span>{solveText}</span></h3>
          {full.ok ? <>
            <Measures rows={[['Max → min, s', t1 == null ? '—' : t1.toFixed(1)], ['Min → max, s', t2 == null ? '—' : t2.toFixed(1)], ['Touchdown, s', full.tf.toFixed(1)]]} />
            <div className="phases" aria-label="Thrust phases">
              {[[0, full.t1], [1, full.t2 - full.t1], [2, full.tf - full.t2]].filter(([, d]) => has(d)).map(([ph, d]) =>
                <div key={ph} style={{ flex: d, background: tint(ph) }}>{d / full.tf > 0.12 ? (ph === 1 ? 'MIN ' : 'MAX ') + d.toFixed(0) + ' s' : ''}</div>)}
            </div>
          </> : <p className="notice" role="status">{full.reason}{full.code === 5 ? ' Needs ' + full.fuel.toFixed(0) + ' kg of ' + SPARE + ' kg.' : ''}</p>}
          <h3>Disturbances</h3>
          <Knob name="Thrust loss" unit="%" value={options.loss} set={(loss) => reset({ ...options, loss })} min={0} max={15} />
          <Knob name={'Δv east at ' + (full.ok ? (KICK * full.tf).toFixed(0) + ' s' : '¼ tf')} unit="m/s" min={-10} max={10} value={options.wind} set={(wind) => reset({ ...options, wind })} />
          <Knob name="Altimeter bias" unit="m" min={-15} max={15} value={options.bias} set={(bias) => reset({ ...options, bias })} />
          <Toggle label="Tracking mode" value={options.feedback} set={(feedback) => reset({ ...options, feedback })} items={[[true, 'Feedback'], [false, 'Open loop']]} />
          <p className="mu sm">{options.feedback ? 'A bang-bang plan has no spare thrust, so guidance replans in flight (checked every ' + REPLAN + ' s) and PD trims the rest.' : 'The plan is flown as computed.'}</p>
          {result && <>
            <h3>Touchdown <span>{result.status} <Tag ok={result.ok} /></span></h3>
            <table><tbody>
              <tr><td>Miss</td><td>&lt; 5 m</td><td>{last.range.toFixed(2)} m</td><td><Tag ok={last.range < 5} /></td></tr>
              <tr><td>Speed</td><td>&lt; 2 m/s</td><td>{last.speed.toFixed(2)} m/s</td><td><Tag ok={last.speed < 2} /></td></tr>
              <tr><td>Glide margin</td><td>≥ 0 m</td><td>{(Math.abs(result.minimum) < 0.005 ? 0 : result.minimum).toFixed(2)} m</td><td><Tag ok={result.minimum >= -TOLERANCE} /></td></tr>
              <tr><td>Propellant</td><td>≤ {SPARE} kg</td><td>{result.fuel.toFixed(1)} kg</td><td /></tr>
              <tr><td>Replans</td><td /><td>{result.replans}{result.failed ? ', ' + result.failed + ' failed' : ''}</td><td /></tr>
            </tbody></table>
          </>}
        </div>
      </div>
      {result && <div className="g c2">
        <Trace label="Thrust, kN" data={plotRows} domain={domain} cursor={t} seek={seek} marks={marks} bands={bands} y={[0, Math.ceil(Math.max(shown.tmax, compare ? 13260 : 0) / 2000 + 0.5) * 2]}
          lines={[['hi', high, 'Max', undefined, 2], ['lo', low, 'Min', undefined, 2], ...extra('sk')]} />
        <Trace label="Glide margin, m" data={plotRows} domain={domain} cursor={t} seek={seek} marks={marks} bands={bands} limit={0} lines={[['margin', grey, 'Margin'], ...extra('sm')]} />
      </div>}
    </Shell>
  );
}
