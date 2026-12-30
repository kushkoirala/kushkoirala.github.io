import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Plus, Minus, Maximize, Minimize } from 'lucide-react';
import '../gnc/gnc.css';
import './orbital.css';
import { lazy, Suspense } from 'react';

const Structural = lazy(() => import('./Structural.jsx'));

const fromPreset = ([, p], design) => ({ analyzed: Boolean(p.analyzed), hidden: p.hide, explode: p.explode ?? 0, cut: p.cut ?? 0, url: p.model || design?.model, view: p.view, zoom: p.zoom, focus: p.focus });
const same = (a, b) => Boolean(a.analyzed) === Boolean(b.analyzed) && a.focus === b.focus && a.explode === b.explode && a.cut === b.cut && a.url === b.url && a.hidden.length === b.hidden.length && a.hidden.every((k) => b.hidden.includes(k));

function Viewer({ design }) {
  const host = useRef(null), api = useRef(null);
  const initial = fromPreset(design.presets[0], design);
  const [state, set] = useState(initial);
  const [status, setStatus] = useState('wait');
  const [progress, setProgress] = useState(0);
  const [full, setFull] = useState(false);
  const [pmiOn, setPmiOn] = useState(false);
  const [pmi, setPmi] = useState(null);
  const frame = useRef(null);
  const latest = useRef(state);

  useEffect(() => {
    let gone = false;
    const el = host.current;
    const start = () => import('./viewer.js').then(({ createViewer }) => {
      if (gone) return;
      api.current = createViewer(el, {
        url: design.model, view: design.view, analyzedParts: design.analyzedParts, pmiUrl: design.pmi,
        onPmi: setPmi, onProgress: setProgress, onLoad: () => setStatus('ready'), onError: () => setStatus('error'),
      });
      api.current.set(latest.current);
    }).catch(() => { if (!gone) setStatus('error'); });
    // Fetch the viewer and model only once the frame is near the viewport.
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '200px' });
    io.observe(el);
    return () => { gone = true; io.disconnect(); api.current?.dispose(); api.current = null; };
  }, [design]);

  const change = (next) => {
    const merged = design.pmi ? { ...next, pmi: Boolean(latest.current.pmi) } : next;
    latest.current = merged; set(merged); api.current?.set(merged);
  };
  const togglePmi = () => {
    const on = !pmiOn;
    setPmiOn(on);
    const merged = { ...latest.current, pmi: on };
    latest.current = merged; set(merged); api.current?.set(merged);
  };
  useEffect(() => {
    const onFs = () => setFull(Boolean(document.fullscreenElement) || frame.current?.classList.contains('oc-full'));
    document.addEventListener('fullscreenchange', onFs);
    const onKey = (e) => { if (e.key === 'Escape' && frame.current?.classList.contains('oc-full')) { frame.current.classList.remove('oc-full'); setFull(false); } };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onKey); };
  }, []);
  const toggleFull = async () => {
    const el = frame.current;
    if (!el) return;
    const active = document.fullscreenElement === el || el.classList.contains('oc-full');
    if (active) {
      el.classList.remove('oc-full');
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      setFull(false);
      return;
    }
    if (el.requestFullscreen) {
      try { await el.requestFullscreen(); setFull(true); return; } catch { /* iOS Safari */ }
    }
    el.classList.add('oc-full');
    setFull(true);
  };
  const toggle = (k) => change({ ...state, hidden: state.hidden.includes(k) ? state.hidden.filter((x) => x !== k) : [...state.hidden, k] });
  const off = status !== 'ready';

  return (
    <div className="gnc oc" ref={frame}>
      <div className="bar" role="group" aria-label="Views">
        {design.presets.map((p) => {
          const on = same(state, fromPreset(p, design));
          return <button key={p[0]} type="button" disabled={off} className={on ? 'on' : ''} aria-pressed={on} onClick={() => change(fromPreset(p, design))}>{p[0]}</button>;
        })}
        {design.pmi && <button type="button" disabled={off} className={pmiOn ? 'on' : ''} aria-pressed={pmiOn} onClick={togglePmi}>PMI</button>}
        <span style={{ flex: 1 }} />
        <button type="button" disabled={off} aria-label="Zoom in" onClick={() => api.current.zoom(0.8)}><Plus size={14} /></button>
        <button type="button" disabled={off} aria-label="Zoom out" onClick={() => api.current.zoom(1.25)}><Minus size={14} /></button>
        <button type="button" disabled={off} onClick={() => { change(initial); api.current.reset(); }}><RotateCcw size={13} /> Reset</button>
        <button type="button" aria-label={full ? 'Exit full screen' : 'Full screen'} aria-pressed={full} onClick={toggleFull}>{full ? <Minimize size={14} /> : <Maximize size={14} />}{full ? 'Exit full screen' : 'Full screen'}</button>
      </div>
      <div className="oc-main">
        <div className="view oc-view" data-status={status}>
          <div ref={host} className="cv" role="img" aria-label={'Interactive 3D model of ' + design.label} />
          {off && <div className="oc-msg" role="status">{status === 'error' ? 'The 3D model could not be loaded in this browser.' : 'Loading model' + (progress ? ' ' + Math.round(progress * 100) + '%' : '…')}</div>}
          {!off && state.focus && <div className="hud oc-caption">{state.focus.caption}</div>}
          {!off && <div className="hud oc-hint">Drag to rotate · Scroll or pinch to zoom</div>}
        </div>
        <div className="pn">
          <h3>Subsystems <span><button type="button" className="oc-mini" disabled={off} onClick={() => change({ ...state, hidden: [], focus: undefined })}>Show all</button></span></h3>
          <div className="oc-list">
            {design.subsystems.map(([k, name, color]) => (
              <label key={k}><input type="checkbox" disabled={off} checked={!state.hidden.includes(k)} onChange={() => toggle(k)} />{color && <i style={{ background: color }} />}{name}</label>
            ))}
          </div>
          {design.legend && (!design.cadColors || state.focus) && (
            <>
              <h3>Coolant</h3>
              <ul className="oc-legend">
                {design.legend.map(([name, color]) => <li key={name}><i style={{ background: color }} />{name}</li>)}
                {state.focus && !design.cadColors && <><li><i style={{ background: '#e5aa46' }} />Dry thermal interface</li><li><i style={{ background: '#4aa58a' }} />Compute boards</li></>}
              </ul>
            </>
          )}
          <h3>Inspect</h3>
          <div className="oc-sliders">
          <label className="sl">Explode<input type="range" min="0" max="1" step="0.01" disabled={off} value={state.explode} onChange={(e) => change({ ...state, explode: +e.target.value })} /><span className="mono">{Math.round(state.explode * 100)}%</span></label>
          <label className="sl">Cutaway<input type="range" min="0" max="0.95" step="0.01" disabled={off} value={state.cut} onChange={(e) => change({ ...state, cut: +e.target.value })} /><span className="mono">{state.cut ? Math.round(state.cut * 100) + '%' : 'Off'}</span></label>
          </div>
        </div>
      </div>
      {design.pmi && pmiOn && pmi && (
        <div className="oc-pmi-panel">
          <p className="oc-pmi-count">
            {state.explode > 0.02
              ? 'PMI labels are hidden while the model is exploded.'
              : pmi.labels.length + ' labels on the model: ' + (pmi.counts?.shown_by_kind?.dimension || 0) + ' dimensions, ' + (pmi.counts?.shown_by_kind?.gdt || 0) + ' GD&T, ' + (pmi.counts?.shown_by_kind?.datum || 0) + ' datums.'}
          </p>
          {pmi.general?.length > 0 && (
            <details>
              <summary>Notes ({pmi.general.length})</summary>
              <div className="oc-pmi-groups">
                {[['joints', 'Joints'], ['notes', 'Notes']].map(([key, title]) => {
                  const items = pmi.general.filter((g) => (g.group || 'notes') === key);
                  return items.length > 0 && (
                    <section key={key}>
                      <h4>{title} ({items.length})</h4>
                      <ul>{items.map((g) => {
                        const m = g.text.match(/^((?:Open|Bonded|Brazed|Welded|Permanent|Keyed|Bolted|Vacuum brazed)[^.:]{0,40}[.:])\s+(.+)$/);
                        return <li key={g.text}>{m ? <><strong>{m[1]}</strong> {m[2]}</> : g.text}</li>;
                      })}</ul>
                    </section>
                  );
                })}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

export default function Design({ design }) {
  return (
    <>
      {design.wip && <p className="oc-wip" role="note">{design.wip}</p>}
      <p className="text-base leading-relaxed mb-5 max-w-4xl">{design.intro}</p>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] items-start">
        <div className="min-w-0 print:hidden"><Viewer design={design} /></div>
        <img src={design.img} alt={design.label} className="hidden print:block w-full" />
        <div>
          <dl className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-1 text-sm">
            {design.facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 border-b border-slate-200 dark:border-slate-700 py-2">
                <dt className="font-semibold text-slate-800 dark:text-slate-100">{k}</dt>
                <dd className="text-slate-600 dark:text-slate-300">{v}</dd>
              </div>
            ))}
          </dl>
          {design.saved && <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{design.saved}</p>}
          <p className={(design.saved ? 'mt-2' : 'mt-4') + ' text-sm text-slate-500 dark:text-slate-400'}>{design.note}</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Built in a personal experimental tool.</p>
        </div>
      </div>
      {design.fea && (
        <Suspense fallback={null}>
          <Structural fea={design.fea} />
        </Suspense>
      )}
    </>
  );
}
