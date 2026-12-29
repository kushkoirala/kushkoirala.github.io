import { useLayoutEffect, useRef, useState } from 'react';
import './gnc.css';
import { DIAGRAMS, isSite } from './architecture.js';
import { sourceUrl, sourcesAvailable } from './source.js';
import { SourceLinks } from './Instruments.jsx';

const demo = (v) => { const [k, q] = v.split('?'); return '/academic/gnc/' + k + '/' + (q ? '?' + q : ''); };
const short = (p) => p.replace(/\/$/, '').split('/').pop() + (p.endsWith('/') ? '/' : '');

// Orthogonal wires on the grid. Each returns a list of points.
function route(d, box, size) {
  const taken = new Set(Object.values(d.at).map(([c, r]) => c + ',' + r));
  const free = (c0, r0, c1, r1) => {
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) {
      if ((c === c0 && r === r0) || (c === c1 && r === r1)) continue;
      if (taken.has(c + ',' + r)) return false;
    }
    return true;
  };
  const seen = new Set(), list = [];
  for (const [f, t, , dash] of d.edges) if (!seen.has(f + '>' + t)) { seen.add(f + '>' + t); list.push({ f, t, dash }); }
  const plans = list.map((e) => {
    const [c0, r0] = d.at[e.f], [c1, r1] = d.at[e.t];
    const hs = c1 > c0 ? ['r', 'l'] : ['l', 'r'], vs = r1 > r0 ? ['b', 't'] : ['t', 'b'];
    const id = e.f + '>' + e.t, turn = (d.turn || {})[id];
    let kind = (d.around || {})[id], s;
    if (kind) s = kind === 'top' ? ['t', 't'] : ['l', 'b'];
    else if (r0 === r1) { kind = 'h'; s = hs; }
    else if (c0 === c1) { kind = 'v'; s = vs; }
    else if (turn === 'hvh') { kind = 'hvh'; s = hs; }
    else if (turn === 'vh') { kind = 'vh'; s = [vs[0], hs[1]]; }
    else if (turn === 'hv' || (free(c0, r0, c1, r0) && free(c1, r0, c1, r1))) { kind = 'hv'; s = [hs[0], vs[1]]; }
    else if (free(c0, r0, c0, r1) && free(c0, r1, c1, r1)) { kind = 'vh'; s = [vs[0], hs[1]]; }
    else { kind = 'hvh'; s = hs; }
    return { ...e, kind, s };
  });
  // Spread the wires that share one side of a block.
  const mid = (id) => [box[id].x + box[id].w / 2, box[id].y + box[id].h / 2];
  const sides = {};
  for (const p of plans) [[p.f, p.s[0], p.t, 0], [p.t, p.s[1], p.f, 1]].forEach(([id, side, other, end]) => (sides[id + side] ||= []).push({ p, id, side, other, end }));
  for (const g of Object.values(sides)) {
    const horiz = g[0].side === 'l' || g[0].side === 'r';
    const key = (o) => mid(o.other)[horiz ? 1 : 0] + (o.p.f < o.p.t ? 0 : 0.5);
    g.sort((x, y) => key(x) - key(y));
    g.forEach((o, i) => {
      const B = box[o.id], [mx, my] = mid(o.id), off = (i - (g.length - 1) / 2) * (horiz ? 12 : 18), gap = o.end ? 2 : 0;
      (o.p.pt ||= [])[o.end] = { l: [B.x - gap, my + off], r: [B.x + B.w + gap, my + off], t: [mx + off, B.y - gap], b: [mx + off, B.y + B.h + gap] }[o.side];
    });
  }
  return plans.map((p) => {
    let [[x0, y0], [x1, y1]] = p.pt;
    const n0 = sides[p.f + p.s[0]].length, n1 = sides[p.t + p.s[1]].length;
    let pts;
    if (p.kind === 'h') { if (n0 === 1) y0 = y1; else if (n1 === 1) y1 = y0; pts = [[x0, y0], [x1, y1]]; }
    else if (p.kind === 'v') { if (n0 === 1) x0 = x1; else if (n1 === 1) x1 = x0; pts = [[x0, y0], [x1, y1]]; }
    else if (p.kind === 'hv') pts = [[x0, y0], [x1, y0], [x1, y1]];
    else if (p.kind === 'vh') pts = [[x0, y0], [x0, y1], [x1, y1]];
    else if (p.kind === 'top' || p.kind === 'bottom') {
      const y = p.kind === 'top' ? 6 : size.h - 6;
      if (p.kind === 'bottom') { const A = box[p.f], sy = A.y + A.h / 2; pts = [[A.x, sy], [5, sy], [5, y], [x1, y], [x1, y1]]; }
      else pts = [[x0, y0], [x0, y], [x1, y], [x1, y1]];
    } else { const m = x1 + (x1 > x0 ? -24 : 24); pts = [[x0, y0], [m, y0], [m, y1], [x1, y1]]; }
    return { f: p.f, t: p.t, dash: p.dash, d: 'M' + pts.map((q) => q.join(' ')).join('L') };
  });
}

export default function Architecture() {
  const [key, setKey] = useState(() => (DIAGRAMS.some((d) => d.key === location.hash.slice(1)) ? location.hash.slice(1) : 'context'));
  const [sel, setSel] = useState(null);
  const [paths, setPaths] = useState([]);
  const [frames, setFrames] = useState([]);
  const host = useRef(null);
  const d = DIAGRAMS.find((x) => x.key === key);
  const names = Object.fromEntries(d.zones.flatMap((z) => z.blocks).map((b) => [b.id, b.name]));
  const live = sourcesAvailable(import.meta.env.DEV);

  useLayoutEffect(() => {
    const el = host.current;
    const measure = () => {
      const o = el.getBoundingClientRect(), box = {};
      for (const n of el.querySelectorAll('[data-id]')) { const r = n.getBoundingClientRect(); box[n.dataset.id] = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
      setPaths(route(d, box, { w: o.width, h: o.height }));
      setFrames(d.zones.map((z) => {
        const bs = z.blocks.map((b) => box[b.id]);
        const x = Math.min(...bs.map((q) => q.x)) - 10, y = Math.min(...bs.map((q) => q.y)) - 26;
        return { name: z.name, fsw: z.fsw, style: { left: x, top: y, width: Math.max(...bs.map((q) => q.x + q.w)) + 10 - x, height: Math.max(...bs.map((q) => q.y + q.h)) + 10 - y } };
      }));
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [d]);

  const on = (f, t) => !sel || f === sel || t === sel;
  const near = new Set(sel ? [sel, ...d.edges.flatMap(([f, t]) => (f === sel || t === sel ? [f, t] : []))] : []);
  return (
    <div className="gnc rp">
      <div className="bar">
        {DIAGRAMS.map((x) => <button key={x.key} className={key === x.key ? 'on' : ''} onClick={() => { setKey(x.key); setSel(null); setPaths([]); setFrames([]); }}>{x.title}</button>)}
        <span className="sm mu" style={{ marginLeft: 'auto' }}>Click a block to trace it</span>
      </div>
      {d.note && <p className="sm mu">{d.note}</p>}
      <div className={'dg' + (d.around ? ' wide' : '')} ref={host} style={{ '--n': 1 + Math.max(...Object.values(d.at).map((q) => q[0])) }}>
        {frames.map((z) => <div key={z.name} className={'zone frame' + (z.fsw ? ' fsw' : '')} style={z.style}><p>{z.name}</p></div>)}
        <svg className="wires" aria-hidden="true">
          <defs>{[['w0', '#64748b'], ['w1', '#38bdf8']].map(([id, c]) => <marker key={id} id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill={c} /></marker>)}</defs>
          {paths.map((p, i) => { const hot = sel && on(p.f, p.t); return <path key={i} d={p.d} fill="none" stroke={hot ? '#38bdf8' : '#64748b'} strokeWidth={hot ? 1.8 : 1.1} strokeDasharray={p.dash ? '4 4' : undefined} opacity={on(p.f, p.t) ? 1 : 0.15} markerEnd={hot ? 'url(#w1)' : 'url(#w0)'} />; })}
        </svg>
        {d.zones.map((z) => (
          <div key={z.name} className={'zone group' + (z.fsw ? ' fsw' : '')}>
            <p>{z.name}</p>
            <div className="dgb">
              {z.blocks.map((b) => (
                <div key={b.id} data-id={b.id} style={{ '--c': d.at[b.id][0] + 1, '--r': d.at[b.id][1] + 1 }} className={'blk' + (sel === b.id ? ' sel' : '') + (sel && !near.has(b.id) ? ' off' : '')} onClick={() => setSel(sel === b.id ? null : b.id)}>
                  <b><button className="pick" aria-pressed={sel === b.id}>{b.name}</button>{b.rate && <em>{b.rate}</em>}</b>
                  <div>{b.text}</div>
                  <div className="lk" onClick={(e) => e.stopPropagation()}>
                    <a href={demo(b.view)}>Demo →</a>
                    {b.src.map(([lang, path]) => (live
                      ? <a key={path} href={sourceUrl(path, isSite(path))} target="_blank" rel="noreferrer" title={path}><i className="cpp">{lang}</i>{short(path)}</a>
                      : <span key={path}><i className="cpp">{lang}</i>{short(path)}</span>))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="pn">
        <h3>{key === 'modes' ? 'Transitions' : 'Connections'} {key !== 'modes' && <span>dashed: indirect or check</span>}</h3>
        <table><tbody>{d.edges.filter(([f, t]) => on(f, t)).map(([f, t, l, dash], i) => (
          <tr key={i}><td style={{ width: '28%' }}>{names[f]}</td><td style={{ width: 30 }}>{dash ? '⇢' : '→'}</td><td style={{ width: '28%', fontFamily: 'inherit' }}>{names[t]}</td><td className="mu">{l}</td></tr>
        ))}</tbody></table>
      </div>
      <SourceLinks view="architecture" />
    </div>
  );
}
