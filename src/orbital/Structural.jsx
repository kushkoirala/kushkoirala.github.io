import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Plus, Minus } from 'lucide-react';

const fmt = (v, d = 1) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

function ColorBar({ max, unit, label }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const d = max >= 100 ? 0 : max >= 1 ? 2 : 4;
  return (
    <div className="fea-bar" aria-label={label + ' color scale, 0 to ' + fmt(max, d) + ' ' + unit}>
      <div className="fea-bar-title">{label} ({unit})</div>
      <div className="fea-bar-body">
        <div className="fea-bar-ramp" />
        <div className="fea-bar-ticks">{ticks.slice().reverse().map((t, i) => <span key={i}>{fmt(t, d)}</span>)}</div>
      </div>
    </div>
  );
}

function ResultViewer({ study }) {
  const host = useRef(null), api = useRef(null);
  const [status, setStatus] = useState('wait');
  const [field, setField] = useState('vm');
  const [scale, setScale] = useState(study.scale);
  const [edges, setEdges] = useState(false);
  const [range, setRange] = useState(null);

  useEffect(() => {
    let gone = false;
    const el = host.current;
    const start = () => Promise.all([import('./feaViewer.js')]).then(async ([{ createFeaViewer, loadResult }]) => {
      const data = await loadResult(study.url);
      if (gone) return;
      api.current = createFeaViewer(el, data);
      api.current.set({ field, scale, edges });
      setRange({ vm: data.h.vmMax, um: data.h.uMax });
      setStatus('ready');
    }).catch(() => { if (!gone) setStatus('error'); });
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '200px' });
    io.observe(el);
    return () => { gone = true; io.disconnect(); api.current?.dispose(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [study]);

  useEffect(() => { api.current?.set({ field, scale, edges }); }, [field, scale, edges]);
  const off = status !== 'ready';
  const maxScale = study.maxScale;

  return (
    <div className="gnc fea">
      <div className="bar" role="group" aria-label={study.name + ' result display'}>
        <button type="button" disabled={off} className={field === 'vm' ? 'on' : ''} aria-pressed={field === 'vm'} onClick={() => setField('vm')}>von Mises</button>
        <button type="button" disabled={off} className={field === 'um' ? 'on' : ''} aria-pressed={field === 'um'} onClick={() => setField('um')}>Displacement</button>
        <button type="button" disabled={off} className={edges ? 'on' : ''} aria-pressed={edges} onClick={() => setEdges(!edges)}>Mesh</button>
        <span style={{ flex: 1 }} />
        <button type="button" disabled={off} aria-label="Zoom in" onClick={() => api.current.zoom(0.8)}><Plus size={14} /></button>
        <button type="button" disabled={off} aria-label="Zoom out" onClick={() => api.current.zoom(1.25)}><Minus size={14} /></button>
        <button type="button" disabled={off} onClick={() => { setScale(study.scale); api.current.reset(); }}><RotateCcw size={13} /> Reset</button>
      </div>
      <div className="view fea-view" data-status={status}>
        <div ref={host} className="cv" role="img" aria-label={'Finite element result for the ' + study.name} />
        {off && <div className="oc-msg" role="status">{status === 'error' ? 'The result could not be loaded in this browser.' : 'Loading result…'}</div>}
        {!off && range && <ColorBar max={field === 'vm' ? range.vm : range.um} unit={field === 'vm' ? 'MPa' : 'mm'} label={field === 'vm' ? 'von Mises stress' : 'Displacement'} />}
        {!off && <div className="hud fea-scale-note">Deformation ×{fmt(scale, scale < 10 ? 1 : 0)}</div>}
        {!off && <div className="hud oc-hint">Drag to rotate · Scroll or pinch to zoom</div>}
      </div>
      <label className="sl fea-slider">Deformation
        <input type="range" min="0" max={maxScale} step={maxScale / 200} disabled={off} value={scale} onChange={(e) => setScale(+e.target.value)} aria-label={study.name + ' deformation scale'} />
        <span className="mono">×{fmt(scale, scale < 10 ? 1 : 0)}</span>
      </label>
    </div>
  );
}

export default function Structural({ fea }) {
  const [active, setActive] = useState(0);
  const study = fea.studies[active];
  return (
    <section className="fea-section" aria-labelledby="fea-title">
      <h2 id="fea-title" className="text-xl font-semibold mt-10 mb-2 text-slate-900 dark:text-slate-100">Structural analysis</h2>
      <p className="text-base leading-relaxed mb-4 max-w-4xl">{fea.intro}</p>
      <div className="fea-tabs" role="tablist" aria-label="Analysis cases">
        {fea.studies.map((s, i) => (
          <button key={s.id} type="button" role="tab" aria-selected={i === active} className={i === active ? 'on' : ''} onClick={() => setActive(i)}>{s.name}</button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="min-w-0 print:hidden"><ResultViewer key={study.id} study={study} /></div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">{study.name}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">{study.text}</p>
          <table className="fea-table text-sm">
            <tbody>
              {study.rows.map(([k, v]) => (
                <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{fea.note}</p>
    </section>
  );
}
