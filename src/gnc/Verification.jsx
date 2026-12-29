import { useEffect, useRef, useState } from 'react';
import { Export, Measures, Shell, Tag, Trace } from './Instruments.jsx';
import { url } from './routes.js';
import { offsets } from './campaign.js';
import before from './baseline.json';
import supervisor from './supervisorParity.json';
import parity from './fswParity.json';
import adcs from './validation.json';
import bsk from './basilisk.json';
import orbit from './orbitValidation.json';
import od from './odValidation.json';

const references = [['C++ controller and MEKF vs Python', parity.rows], ['Attitude models vs Python', adcs], ['Plant vs Basilisk', bsk], ['Orbit raising and conjunction', orbit], ['Orbit determination and screening', od]];
const fmt = (x) => (x === 0 ? '0' : x.toExponential(1));
const link = (r) => url('faults') + '?seed=' + r.seed + '&wheel=' + r.wheel + '&offset=' + r.offset;

function Checks({ rows }) {
  return (
    <table>
      <thead><tr><th>Check</th><th>Max |error|</th><th>Tol.</th><th /></tr></thead>
      <tbody>{rows.map((q, i) => <tr key={i}><td>{q.name}</td><td>{fmt(q.err)} {q.unit}</td><td>{fmt(q.tol)}</td><td><Tag ok={q.ok} /></td></tr>)}</tbody>
    </table>
  );
}

export default function Verification() {
  const [mode, setMode] = useState('wheel'), [rows, change] = useState([]), [checks, setChecks] = useState([]);
  const [status, setStatus] = useState('Idle'), [all, show] = useState(false);
  const worker = useRef(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function run(name) {
    worker.current?.terminate(); setMode(name); change([]); setChecks([]); setStatus('Running'); show(false);
    const w = new Worker(new URL('./verify.worker.js', import.meta.url), { type: 'module' }); worker.current = w;
    w.onerror = () => { w.terminate(); setStatus('Worker error'); };
    w.onmessage = ({ data }) => {
      if (w !== worker.current) return;
      if (data.row) change((old) => [...old, data.row]);
      else { setChecks(data.checks); setStatus('Done'); w.terminate(); }
    };
    w.postMessage(name);
  }
  const wheel = mode === 'wheel', goal = wheel ? 84 : 50, busy = status === 'Running';
  const passed = rows.filter((r) => r.ok).length, fail = rows.length - passed;
  const max = (k) => Math.max(0, ...rows.map((r) => r[k]).filter(Number.isFinite));
  const cell = (o, w) => rows.filter((r) => r.offset === o && r.wheel === w).sort((a, b) => a.ok - b.ok || b.peak - a.peak)[0];
  const shown = rows.filter((r) => all || !r.ok);
  return (
    <Shell view="verification" bar={<>
      <button className="pri" disabled={busy} onClick={() => run('wheel')}>Run 84 wheel failures</button>
      <button disabled={busy} onClick={() => run('mc')}>Run 50 commissioning runs</button>
      {busy && <button onClick={() => { worker.current?.terminate(); worker.current = null; setStatus('Stopped'); }}>Stop</button>}
      <Export file={'campaign-' + mode} rows={rows} />
      <span className="mono mu" aria-live="polite">{status} · {rows.length}/{goal}</span>
    </>} notes={<>
      <h4>Wheel failures</h4>
      <ul>
        <li>4 wheels × 7 offsets × 3 seeds.</li>
        <li>Pass: correct wheel isolated within 30 s, no false isolation, settled within 400 s, error ≤ 0.1° after settling, no saturation, ends in NOMINAL.</li>
        <li>Offsets below about 220 s fall inside the slew, before settling.</li>
        <li>Previous detector: {before.grid.pass}/84, worst {before.grid.maxPeak.toFixed(2)}°, latency up to {before.grid.maxDet} s.</li>
      </ul>
      <h4>Commissioning</h4>
      <ul>
        <li>50 runs of 5400 s: tip-off 1–4°/s, random attitude, ±15 % inertia, 0.5–2× noise. Target 95 %.</li>
      </ul>
      <h4>Stored results</h4>
      <ul>
        <li>Native vs WebAssembly: identical inputs to both builds of the supervisor.</li>
        <li>The Python SIL harness gives the allocator the failure directly; detection is tested only in the browser campaigns.</li>
        <li>The 1 m limit on 48 h J2 propagation was set after measuring 0.38 m.</li>
        <li>Batch OD omits in-arc process noise and understates uncertainty.</li>
      </ul>
    </>}>
      <div className="meter"><i style={{ left: 0, width: (100 * rows.length) / goal + '%', background: '#0ea5e9' }} /></div>
      <div className="pn">
        <h3>{wheel ? 'Wheel failures' : 'Commissioning'} <span>{wheel ? '4 wheels × 7 offsets × 3 seeds' : 'target ≥ 95 %'}</span></h3>
        <Measures cols={4} rows={[
          ['Passed', rows.length ? passed + '/' + rows.length : '—', rows.length ? (fail ? '' : 'l-good') : ''],
          ['Failed', rows.length ? String(fail) : '—', fail ? 'l-bad' : ''],
          [wheel ? 'Max latency' : 'Max detumble', rows.length ? max(wheel ? 'detected' : 'tDet').toFixed(wheel ? 2 : 0) + ' s' : '—'],
          ['Worst error', rows.length ? max(wheel ? 'peak' : 'worst').toFixed(3) + '°' : '—'],
        ]} />
      </div>
      <div className="g c2">
        {wheel ? (
          <div className="pn">
            <h3>Worst peak error, ° <span>click to replay</span></h3>
            <div className="cells" style={{ gridTemplateColumns: '40px repeat(7, minmax(0, 1fr))' }}>
              <span>offset</span>{offsets.map((o) => <span key={o} style={{ textAlign: 'center' }}>{o} s</span>)}
              {[1, 2, 3, 4].map((w) => [
                <span key={w}>RW{w}</span>,
                ...offsets.map((o) => { const c = cell(o, w); return <button key={w + '-' + o} disabled={!c} className={c ? (c.ok ? 'ok' : 'no') : ''} title={c ? 'Seed ' + c.seed : ''} onClick={() => { location.href = link(c); }}>{c ? c.peak.toFixed(3) : '·'}</button>; }),
              ])}
            </div>
            <p className="sm mu">Previous detector: {before.grid.pass}/84 passed, worst {before.grid.maxPeak.toFixed(2)}°.</p>
          </div>
        ) : rows.length > 0 && (
          <Trace label="Worst error per run, °" limit={0.1} domain={[1, 50]} data={rows.map((r) => ({ t: r.case, e: Math.min(r.worst, 1) }))} lines={[['e', '#38bdf8', 'Error']]} />
        )}
        <div className="pn">
          <h3>{all ? 'All runs' : 'Failures'} <span><button onClick={() => show(!all)}>{all ? 'Failures only' : 'Show all'}</button></span></h3>
          {!shown.length ? <p className="mu">{rows.length ? 'No failures.' : 'Start a campaign.'}</p> : (
            <div className="scroll"><table>
              <thead><tr>{(wheel ? ['Seed', 'Wheel', 'Offset', 'Latency', 'Peak', ''] : ['Run', 'Tip-off', 'Noise', 'Detumble', 'Worst', '']).map((t) => <th key={t}>{t}</th>)}</tr></thead>
              <tbody>{shown.map((r, i) => (
                <tr key={i}>{wheel ? <><td>{r.seed}</td><td>RW{r.wheel}</td><td>{r.offset} s</td><td>{r.detected ?? '—'} s</td><td>{r.peak.toFixed(3)}°</td><td><a href={link(r)}>Replay</a></td></>
                  : <><td>{r.case}</td><td>{r.tip.toFixed(2)}°/s</td><td>{r.noise.toFixed(2)}×</td><td>{r.tDet.toFixed(0)} s</td><td>{r.worst.toFixed(3)}°</td><td><Tag ok={r.ok} /></td></>}</tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </div>
      {!!checks.length && <div className="pn"><h3>Model checks <span>computed now</span></h3><Checks rows={checks} /></div>}
      <div className="pn">
        <h3>Stored validation</h3>
        <Checks rows={[{ name: 'Supervisor, native vs WebAssembly, ' + supervisor.frames.toLocaleString('en-US') + ' frames', err: supervisor.maxError, tol: supervisor.limit, unit: '', ok: supervisor.maxError <= supervisor.limit }]} />
        {references.map(([title, items]) => (
          <details key={title}><summary>{title} <span className="mu mono sm">{items.filter((q) => q.ok).length}/{items.length}</span></summary><Checks rows={items} /></details>
        ))}
      </div>
    </Shell>
  );
}
