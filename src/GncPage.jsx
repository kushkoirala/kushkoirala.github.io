import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import data from './gncData.json';

/* Precomputed results of the attitude GNC demonstrator. */

const MODE_COLORS = ['#94a3b8', '#f59e0b', '#3b82f6'];
const WHEEL_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#a855f7'];
const NOMINAL = '#3b82f6';
const FAILURE = '#f97316';
const STEP = data.t[1] - data.t[0];
const LAST = data.t[data.t.length - 1];
const min = (s) => (s / 60).toFixed(1);
const card = 'rounded-xl border border-slate-200 dark:border-slate-700 p-3 sm:p-4';
const h3 = 'text-lg font-semibold text-slate-800 dark:text-slate-100';
const cap = 'mt-2 text-sm text-slate-600 dark:text-slate-400';

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const LEFT = 48;
const RIGHT = 10;

function Chart({ label, series, from = 0, to = data.end, yTicks, log = false, height = 200, cursor, onSeek, fault = false, bands = true, fmt = (v) => String(v), limit }) {
  const [ref, w] = useWidth();
  const top = 8, bottom = 22;
  const ph = height - top - bottom;
  const x = (t) => LEFT + ((t - from) / (to - from)) * (w - LEFT - RIGHT);
  const f = (v) => (log ? Math.log10(Math.max(v, 1e-6)) : v);
  const lo = f(yTicks[0]), hi = f(log ? 200 : yTicks[yTicks.length - 1]);
  const y = (v) => top + ph - ((Math.min(hi, Math.max(lo, f(v))) - lo) / (hi - lo)) * ph;
  const paths = useMemo(() => series.map((s) => {
    let d = '';
    data.t.forEach((t, i) => {
      if (t < from - STEP || t > to + STEP) return;
      d += (d ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(s.values[i]).toFixed(1);
    });
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [series, w, from, to]);
  const span = (to - from) / 60;
  const every = span > 40 ? (w < 500 ? 20 : 10) : (w < 500 ? 6 : 3);
  const xt = [];
  for (let m = Math.ceil(from / 60 / every) * every; m <= to / 60; m += every) xt.push(m);
  const edges = [0, ...data.nominal.switches, data.end];
  const seek = (e) => {
    if (!onSeek) return;
    const r = e.currentTarget.getBoundingClientRect();
    const t = from + ((e.clientX - r.left - LEFT) / (w - LEFT - RIGHT)) * (to - from);
    onSeek(Math.min(LAST, Math.max(0, t)));
  };
  return (
    <div ref={ref} className="w-full">
      <svg width={w} height={height} role="img" aria-label={label} onClick={seek} className={'block text-slate-500 dark:text-slate-400 ' + (onSeek ? 'cursor-pointer' : '')} fontSize="11">
        {bands && MODE_COLORS.map((c, i) => {
          const a = Math.max(from, edges[i]), b = Math.min(to, edges[i + 1]);
          return b > a ? <rect key={c} x={x(a)} y={top} width={x(b) - x(a)} height={ph} fill={c} opacity="0.09" /> : null;
        })}
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} stroke="currentColor" opacity="0.2" />
            <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" fill="currentColor">{fmt(v)}</text>
          </g>
        ))}
        {xt.map((m, k) => <text key={m} x={x(m * 60)} y={top + ph + 16} textAnchor={k === xt.length - 1 && x(m * 60) > w - 40 ? 'end' : 'middle'} fill="currentColor">{m}{k === xt.length - 1 ? ' min' : ''}</text>)}
        
        {limit && <line x1={LEFT} x2={w - RIGHT} y1={y(limit)} y2={y(limit)} stroke="currentColor" strokeDasharray="4 4" />}
        {fault && data.fault >= from && <line x1={x(data.fault)} x2={x(data.fault)} y1={top} y2={top + ph} stroke="#ef4444" strokeDasharray="5 3" />}
        <svg x={LEFT} y={0} width={w - LEFT - RIGHT} height={height} overflow="hidden">
          <g transform={'translate(' + -LEFT + ' 0)'}>
            {series.map((s, i) => <path key={s.name} d={paths[i]} fill="none" stroke={s.color} strokeWidth={s.width || 1.6} strokeDasharray={s.dash} strokeLinejoin="round" />)}
          </g>
        </svg>
        {cursor !== undefined && cursor >= from && cursor <= to && <line x1={x(cursor)} x2={x(cursor)} y1={top} y2={top + ph} stroke="currentColor" strokeWidth="1.5" />}
      </svg>
    </div>
  );
}

function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 mb-1">
      {items.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <svg width="18" height="8" aria-hidden="true"><line x1="0" x2="18" y1="4" y2="4" stroke={s.color} strokeWidth="3" strokeDasharray={s.dash} /></svg>
          {s.name}
        </span>
      ))}
    </div>
  );
}

function Timeline({ c, cursor, fault }) {
  const [ref, w] = useWidth();
  const x = (t) => LEFT + (t / data.end) * (w - LEFT - RIGHT);
  const edges = [0, ...c.switches, data.end];
  return (
    <div ref={ref} className="w-full">
      <svg width={w} height="30" role="img" aria-label={'Mode timeline: Sun acquisition at ' + min(c.switches[0]) + ' min, nominal pointing at ' + min(c.switches[1]) + ' min'} className="block text-slate-700 dark:text-slate-200">
        {MODE_COLORS.map((col, i) => <rect key={col} x={x(edges[i])} y="6" width={x(edges[i + 1]) - x(edges[i])} height="18" fill={col} />)}
        {fault && <rect x={x(data.fault) - 1.5} y="2" width="3" height="26" fill="#ef4444" />}
        <rect x={x(cursor) - 1} y="0" width="2" height="30" fill="currentColor" />
      </svg>
    </div>
  );
}

/* Attitude view. q is scalar first, body from inertial. */
const norm = (v) => { const n = Math.hypot(...v); return v.map((a) => a / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function quatAt(q, t) {
  const p = Math.min(t / STEP, data.t.length - 1);
  const i = Math.min(Math.floor(p), data.t.length - 2), u = p - i;
  const a = q.slice(4 * i, 4 * i + 4), b = q.slice(4 * i + 4, 4 * i + 8);
  const s = a.reduce((acc, v, k) => acc + v * b[k], 0) < 0 ? -1 : 1;
  return norm(a.map((v, k) => v * (1 - u) + s * b[k] * u));
}
function dcm([w, x, y, z]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ];
}
// Camera: the Sun sits to the upper right, slightly toward the viewer.
const SUN = norm(data.sun);
const SIDE = norm(cross(SUN, [0, 0, 1]));
const EYE = norm(SUN.map((v, k) => 0.45 * v + 0.8 * SIDE[k] + 0.4 * [0, 0, 1][k]));
const CAM_X = norm(cross([0, 0, 1], EYE));
const CAM_Y = cross(EYE, CAM_X);
const proj = (v, s = 62) => [150 + s * dot(v, CAM_X), 130 - s * dot(v, CAM_Y)];

const box = (cx, cy, cz, a, b, c, color, topColor) => {
  const P = (i, j, k) => [cx + i * a, cy + j * b, cz + k * c];
  return [
    [[0, 0, 1], [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], topColor || color],
    [[0, 0, -1], [P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], color],
    [[1, 0, 0], [P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], color],
    [[-1, 0, 0], [P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1)], color],
    [[0, 1, 0], [P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], color],
    [[0, -1, 0], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], color],
  ].map(([n, pts, col]) => ({ n, pts, col, center: [cx, cy, cz] }));
};
const PARTS = [
  ...box(0, 0, 0, 0.4, 0.4, 0.55, [148, 163, 184], [245, 158, 11]),
  ...box(1.05, 0, 0.5, 0.6, 0.38, 0.02, [37, 99, 235]),
  ...box(-1.05, 0, 0.5, 0.6, 0.38, 0.02, [37, 99, 235]),
];

function Craft({ q }) {
  const C = dcm(q);
  const toI = (v) => [0, 1, 2].map((k) => C[0][k] * v[0] + C[1][k] * v[1] + C[2][k] * v[2]);
  const faces = PARTS.map((p) => ({ ...p, ni: toI(p.n), depth: dot(toI(p.center), EYE) }))
    .filter((p) => dot(p.ni, EYE) > 0)
    .sort((a, b) => a.depth - b.depth);
  const sunEnd = proj(SUN, 125), sunStart = proj(SUN, 100);
  const zEnd = proj(toI([0, 0, 1.5]));
  return (
    <svg viewBox="0 0 300 260" className="w-full max-w-[340px] mx-auto block rounded-lg bg-slate-950" role="img" aria-label="Attitude of the satellite relative to the Sun">
      <line x1={sunStart[0]} y1={sunStart[1]} x2={150} y2={130} stroke="#fbbf24" strokeOpacity="0.35" strokeDasharray="4 4" />
      <circle cx={sunEnd[0]} cy={sunEnd[1]} r="9" fill="#fbbf24" />
      <text x={sunEnd[0]} y={sunEnd[1] + 24} textAnchor="middle" fontSize="12" fill="#fcd34d">Sun</text>
      {faces.map((p, i) => {
        const l = 0.45 + 0.55 * Math.max(0, dot(p.ni, SUN));
        return <polygon key={i} points={p.pts.map((v) => proj(toI(v)).join(',')).join(' ')} fill={'rgb(' + p.col.map((c) => Math.round(c * l)).join(',') + ')'} stroke="#0f172a" strokeWidth="0.6" />;
      })}
      <line x1="150" y1="130" x2={zEnd[0]} y2={zEnd[1]} stroke="#fb923c" strokeWidth="2" />
      <circle cx={zEnd[0]} cy={zEnd[1]} r="3" fill="#fb923c" />
    </svg>
  );
}

function Toggle({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 overflow-hidden text-sm">
      {options.map(([k, text]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={'px-3 py-1.5 transition ' + (value === k ? 'bg-primary-600 text-white font-medium' : 'hover:bg-slate-100 dark:hover:bg-slate-800')}>{text}</button>
      ))}
    </div>
  );
}

const fmtDeg = (v) => (v >= 10 ? v.toFixed(0) : v >= 0.1 ? v.toFixed(1) : v.toFixed(3)) + '°';
const fmtRpm = (v) => String(v / 1000);
const fmtLog = (v) => (v >= 0.01 ? String(v) : v.toExponential(0).replace('e-', 'e−'));
const ERR_TICKS = [0.0001, 0.001, 0.01, 0.1, 1, 10, 100];
const RPM_TICKS = [-20000, -10000, 0, 10000, 20000];
const wheelSeries = (c, failed) => c.rpm.map((values, i) => ({
  name: 'Wheel ' + (i + 1) + (failed && i === 1 ? ' (failed)' : ''), values, color: WHEEL_COLORS[i], dash: failed && i === 1 ? '5 3' : undefined, width: failed && i === 1 ? 2.2 : 1.6,
}));
const WHEELS = { nominal: wheelSeries(data.nominal, false), failure: wheelSeries(data.failure, true) };
const RATE = { nominal: [{ name: 'Body rate', values: data.nominal.rate, color: NOMINAL }], failure: [{ name: 'Body rate', values: data.failure.rate, color: NOMINAL }] };
const errSeries = (c) => [
  { name: 'Attitude error', values: c.err, color: NOMINAL },
  { name: 'Sun angle', values: c.sunErr, color: '#f59e0b' },
];
const ERR = { nominal: errSeries(data.nominal), failure: errSeries(data.failure) };
const CMP = [
  { name: 'Nominal', values: data.nominal.err, color: NOMINAL, width: 2.4 },
  { name: 'Wheel failure', values: data.failure.err, color: FAILURE, dash: '6 4', width: 2 },
];
const CMP_FROM = 2900;

export default function GncPage() {
  const [which, setWhich] = useState('failure');
  const [t, setT] = useState(2750);
  const [playing, setPlaying] = useState(false);
  const clock = useRef(2750);
  const c = data[which];
  const failed = which === 'failure';

  useEffect(() => {
    if (!playing) return undefined;
    let id, prev = performance.now();
    const tick = (now) => {
      const dt = (now - prev) / 1000;
      prev = now;
      clock.current = Math.min(LAST, clock.current + dt * 120);
      setT(clock.current);
      if (clock.current >= LAST) setPlaying(false);
      else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing]);
  const seekTo = (v) => { clock.current = v; setT(v); };

  const i = Math.min(data.t.length - 1, Math.round(t / STEP));
  const mode = t < c.switches[0] ? 0 : t < c.switches[1] ? 1 : 2;
  const lost = failed && t >= data.fault;
  const n = data.nominal, fl = data.failure;
  const rows = [
    ['Working wheels', n.wheels, fl.wheels],
    ['Settled below 0.057°', n.settled.toLocaleString('en-US') + ' s', fl.settled.toLocaleString('en-US') + ' s'],
    ['Error, RMS over last 100 s', n.rms + '°', fl.rms + '°'],
    ['Mean wheel speed at end', n.endRpm.toLocaleString('en-US') + ' rpm', fl.endRpm.toLocaleString('en-US') + ' rpm'],
  ];
  const readouts = [
    ['Time', min(t) + ' min'],
    ['Body rate', c.rate[i].toFixed(2) + ' °/s'],
    ['Sun angle', fmtDeg(c.sunErr[i])],
    ['Attitude error', fmtDeg(c.err[i])],
    ['Wheels', (lost ? 3 : 4) + ' of 4'],
  ];

  return (
    <>
      <ul className="list-disc pl-5 space-y-1.5 text-base leading-relaxed mb-4">
        <li>A generic 20 kg satellite at 700 km is released tumbling at 3.3 °/s.</li>
        <li>Magnetorquers damp the tumble, reaction wheels find the Sun, then a gyro and star tracker filter holds Sun-pointing yaw steering.</li>
        <li>Modes switch on onboard signals only. In a second run one of four wheels fails during the slew.</li>
      </ul>
      <p className="text-base leading-relaxed mb-3"><strong>Tools:</strong> Python, NumPy, SciPy</p>
      <p className="text-base leading-relaxed mb-8"><strong>Key result:</strong> Pointing settles below 0.057° at {min(n.settled)} min, and only {fl.settled - n.settled} s later with one wheel failed.</p>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className={h3}>Attitude replay</h3>
        <Toggle label="Run" value={which} onChange={setWhich} options={[['nominal', 'Nominal'], ['failure', 'Wheel failure']]} />
      </div>
      <div className={card + ' mb-8'}>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-center">
          <Craft q={quatAt(c.q, t)} />
          <div>
            <p className="mb-3 inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
              <span className="h-3 w-3 rounded-sm" style={{ background: MODE_COLORS[mode] }} />{data.modes[mode]}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm tabular-nums">
              {readouts.map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
            </dl>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { if (!playing) seekTo(t >= LAST ? 0 : t); setPlaying(!playing); }}
            className="rounded-lg bg-primary-600 p-2 text-white hover:bg-primary-700">{playing ? <Pause size={16} /> : <Play size={16} />}</button>
          <input type="range" min="0" max={LAST} step="1" value={Math.round(t)} onChange={(e) => seekTo(Number(e.target.value))} aria-label="Replay time" className="w-full accent-blue-600" />
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {[['Release', 0], ['Sun acquisition', c.switches[0]], ['Nominal', c.switches[1]], ...(failed ? [['Wheel fails', data.fault]] : [])].map(([k, v]) => (
            <button key={k} type="button" onClick={() => seekTo(v)} className="rounded-md border border-slate-300 dark:border-slate-600 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800">{k}</button>
          ))}
        </div>
        <p className={cap}>Recorded attitude at 120× speed. The orange axis should face the Sun. Shape is illustrative.</p>
      </div>

      <div className={card + ' mb-8'}>
        <h3 className={h3 + ' mb-2'}>Mode timeline</h3>
        <Legend items={[...data.modes.map((m, k) => ({ name: m + (k ? ' (' + min(c.switches[k - 1]) + ' min)' : ''), color: MODE_COLORS[k] })), ...(failed ? [{ name: 'Wheel fails (' + min(data.fault) + ' min)', color: '#ef4444', dash: '5 3' }] : [])]} />
        <Timeline c={c} cursor={t} fault={failed} />
        <h3 className={h3 + ' mt-5 mb-2'}>Body rate <span className="text-sm font-normal text-slate-500">°/s</span></h3>
        <Chart label="Body rate over time" series={RATE[which]} yTicks={[0, 1, 2, 3, 4]} cursor={t} onSeek={seekTo} fault={failed} />
        <p className={cap + ' mb-5'}>The spike is the slew to the commanded yaw on entering nominal pointing.</p>
        <h3 className={h3 + ' mb-2'}>Pointing error <span className="text-sm font-normal text-slate-500">degrees, log scale</span></h3>
        <Legend items={ERR[which]} />
        <Chart label="Pointing error over time" series={ERR[which]} yTicks={ERR_TICKS} log fmt={fmtLog} height={230} cursor={t} onSeek={seekTo} fault={failed} />
        <h3 className={h3 + ' mt-5 mb-2'}>Wheel speeds <span className="text-sm font-normal text-slate-500">thousand rpm</span></h3>
        <Legend items={WHEELS[which]} />
        <Chart label="Reaction wheel speeds over time" series={WHEELS[which]} yTicks={RPM_TICKS} fmt={fmtRpm} cursor={t} onSeek={seekTo} fault={failed} />
        <p className={cap}>Click a chart to move the replay.</p>
      </div>

      <h3 className={h3 + ' mb-3'}>Nominal vs wheel failure</h3>
      <div className="overflow-x-auto mb-4">
        <table className="w-full text-sm tabular-nums">
          <thead><tr className="border-b border-slate-300 dark:border-slate-600 text-left"><th className="py-2 pr-3 font-medium" /><th className="py-2 pr-3 font-semibold">Nominal</th><th className="py-2 font-semibold">Wheel failure</th></tr></thead>
          <tbody>{rows.map(([k, a, b]) => <tr key={k} className="border-b border-slate-200 dark:border-slate-700"><td className="py-2 pr-3">{k}</td><td className="py-2 pr-3">{a}</td><td className="py-2">{b}</td></tr>)}</tbody>
        </table>
      </div>
      <div className={card + ' mb-6'}>
        <p className="font-medium mb-1">Attitude error <span className="text-sm font-normal text-slate-500">degrees, log scale</span></p>
        <Legend items={[...CMP, { name: '0.057° (1 mrad)', color: '#94a3b8', dash: '4 4' }]} />
        <Chart label="Attitude error, nominal versus wheel failure" series={CMP} from={CMP_FROM} yTicks={ERR_TICKS} log fmt={fmtLog} height={230} fault bands={false} limit={0.0573} />
        <p className="font-medium mt-5 mb-1">Wheel speeds <span className="text-sm font-normal text-slate-500">thousand rpm</span></p>
        <Legend items={WHEELS.failure.map((s, k) => (k === 1 ? { ...s, name: 'Wheel 2 (dashed once failed)' } : s))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <p className="text-sm text-center text-slate-500 dark:text-slate-400">Nominal</p>
            <Chart label="Wheel speeds, nominal run" series={WHEELS.nominal} from={CMP_FROM} yTicks={RPM_TICKS} fmt={fmtRpm} height={180} bands={false} />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-center text-slate-500 dark:text-slate-400">Wheel failure</p>
            <Chart label="Wheel speeds, wheel failure run" series={WHEELS.failure} from={CMP_FROM} yTicks={RPM_TICKS} fmt={fmtRpm} height={180} fault bands={false} />
          </div>
        </div>
        <p className={cap}>The other three wheels take over at once. The failed wheel coasts down on friction, and the rest hold balancing momentum.</p>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">Simulation only. The allocator is told of the failure at once; detection is not modeled. Dynamics checked against Basilisk reference cases.</p>
    </>
  );
}
