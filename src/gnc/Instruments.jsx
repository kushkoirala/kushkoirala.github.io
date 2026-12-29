import { useEffect, useRef, useState } from 'react';
import './gnc.css';
import { Chart, Legend } from './orbitUi.jsx';
import { nice } from './charts.js';
import { SOURCES, sourceUrl, sourcesAvailable } from './source.js';

export const Tag = ({ ok, children }) => <span className={'tag ' + (ok ? 'pass' : 'fail')}>{children ?? (ok ? 'PASS' : 'FAIL')}</span>;

export function Knob({ name, unit = '', value, set, min, max, step = 1, digits = 0 }) {
  return (
    <label className="sl">{name}
      <input aria-label={name} type="range" {...{ min, max, step, value }} onChange={(e) => set(Number(e.target.value))} />
      <span className="mono">{value.toFixed(digits)}{unit && (unit === '°' || unit === '%' || unit === '×' ? unit : ' ' + unit)}</span>
    </label>
  );
}

export function Toggle({ items, value, set, label }) {
  return (
    <div className="bar" role="group" aria-label={label}>
      {items.map(([key, name]) => <button key={String(key)} className={value === key ? 'on' : ''} aria-pressed={value === key} onClick={() => set(key)}>{name}</button>)}
    </div>
  );
}

export function Measures({ rows, cols }) {
  return (
    <div className="kpis" style={cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined}>
      {rows.map(([key, val, cls]) => <div key={key}><small>{key}</small><b className={cls}>{val}</b></div>)}
    </div>
  );
}

export function Export({ rows, file }) {
  function save() {
    const data = typeof rows === 'function' ? rows() : rows;
    const keys = Object.keys(data[0]);
    const lines = [keys.join(','), ...data.map((r) => keys.map((k) => (r[k] == null ? '' : '"' + String(r[k]).replaceAll('"', '""') + '"')).join(','))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = file + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  return <button disabled={Array.isArray(rows) && !rows.length} onClick={save}>Export CSV</button>;
}

function Drawer({ onClose, children }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Design notes">
        <div className="bar" style={{ justifyContent: 'space-between' }}><strong style={{ fontSize: 16 }}>Design notes</strong><button onClick={onClose} autoFocus>Close</button></div>
        {children}
      </aside>
    </>
  );
}

/** Page frame shared by the replay and analysis views: toolbar, content, source links. */
export function Shell({ view, bar, notes, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="gnc rp">
      <div className="bar">{bar}<span style={{ flex: 1 }} /><button onClick={() => setOpen(true)}>Design notes</button></div>
      {open && <Drawer onClose={() => setOpen(false)}>{notes}</Drawer>}
      {children}
      <SourceLinks view={view} />
    </div>
  );
}

export function SourceLinks({ view }) {
  if (!sourcesAvailable(import.meta.env.DEV)) return null;
  const { links, note } = SOURCES[view];
  return (
    <nav className="bar sm src" aria-label="Source code">
      <a href={sourceUrl()} target="_blank" rel="noreferrer"><b>Source</b></a>
      {links.map((l) => <a key={l.path} href={sourceUrl(l.path, l.site)} target="_blank" rel="noreferrer" title={l.path}><i className="cpp">{l.lang}</i> {l.label}</a>)}
      {note && <span className="mu">{note}</span>}
    </nav>
  );
}

export function Player({ start, end, t, seek, speed = 1, speeds = [0.5, 1, 2, 4, 16], autoplay = false, guidedRate = null }) {
  const [paused, pause] = useState(!autoplay || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [factor, set] = useState(guidedRate ? 0 : speed), ref = useRef(t);
  useEffect(() => { ref.current = t; }, [t]);
  useEffect(() => {
    if (paused) return undefined;
    let prev = performance.now(), id;
    const tick = (n) => {
      if (n - prev >= 33) {
        const next = Math.min(end, ref.current + Math.min(0.15, (n - prev) * 0.001) * (factor || guidedRate(ref.current)));
        prev = n; ref.current = next; seek(next);
        if (next >= end) { pause(true); return; }
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [paused, factor, seek, end, guidedRate]);
  return (
    <div className="bar">
      <button className="pri" onClick={() => { if (t >= end) seek(start); pause(!paused); }}>{paused ? 'Start' : 'Pause'}</button>
      <button onClick={() => { seek(start); pause(false); }}>Reset</button>
      <span className="sep" />
      <span className="mu sm">Warp</span>
      {guidedRate && <button className={factor === 0 ? 'on' : ''} onClick={() => set(0)}>Auto</button>}
      {speeds.map((v) => <button key={v} className={factor === v ? 'on' : ''} onClick={() => set(v)}>{v}×</button>)}
      <input className="scrub" type="range" aria-label="Replay time" min={start} max={end} step=".01" value={t} onChange={(e) => { pause(true); seek(+e.target.value); }} />
      <span className="mono" style={{ minWidth: 84, textAlign: 'right' }}>T+{t.toFixed(end - start > 100 ? 1 : 2)} s</span>
    </div>
  );
}

const ticks = (lo, hi, n) => {
  const s = nice((hi - lo) / n), out = [];
  for (let i = Math.ceil(lo / s - 1e-9); i * s <= hi + s * 1e-6; i++) out.push(+(i * s).toPrecision(6));
  return out;
};

/** Chart panel on the shared canvas plotter. Click to seek. */
export function Trace({ label, data, lines, domain, cursor, seek, limit, logx = false, y, marks = [], bands = [] }) {
  const [lo, hi] = domain ?? [data[0].t, data.at(-1).t];
  let yr = y;
  if (!yr) {
    let a = 0, b = limit ?? 0;
    for (const row of data) for (const [k] of lines) { const v = row[k]; if (Number.isFinite(v)) { if (v < a) a = v; if (v > b) b = v; } }
    if (a === b) b = a + 1;
    const s = nice((b - a) / 5);
    yr = [Math.floor(a / s + 0.02) * s, Math.ceil(b / s - 0.02) * s];
  }
  const x = data.map((r) => r.t);
  const spec = {
    x: [lo, hi], y: yr, logx, yt: ticks(yr[0], yr[1], 5), xt: logx ? [0.05, 0.1, 0.2, 0.5, 1, 2] : ticks(lo, hi, 6),
    hl: limit != null ? [{ v: limit, color: '#fbbf24' }] : [], vl: [...marks, ...(cursor != null ? [{ v: cursor, color: '#e2e8f0' }] : [])],
    bands: bands.map(([a, b, color]) => ({ x: [a, b], lo: [yr[0], yr[0]], hi: [yr[1], yr[1]], color })),
    series: lines.map(([k, color, , dash, width]) => {
      const d = data.some((r) => r[k] === undefined) ? data.filter((r) => r[k] !== undefined) : data;
      return { x: d === data ? x : d.map((r) => r.t), y: d.map((r) => r[k]), color, dash, width };
    }),
  };
  const click = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(lo + (hi - lo) * Math.max(0, Math.min(1, (e.clientX - r.left - 44) / (r.width - 54))));
  };
  return (
    <div className="pn">
      <h3>{label} <Legend items={lines.map(([, c, n]) => [n, c])} /></h3>
      <Chart spec={spec} label={label} onClick={seek ? click : undefined} style={seek ? { cursor: 'crosshair' } : undefined} />
    </div>
  );
}
