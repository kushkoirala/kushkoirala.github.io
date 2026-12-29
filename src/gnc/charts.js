export const AXC = ['#f87171', '#4ade80', '#60a5fa'];
export const WHC = ['#38bdf8', '#fbbf24', '#c084fc', '#fb7185'];

/** Minimal canvas plot. series: {x, y, color, width, dash, alpha}; bands: {x, lo, hi, color}. */
export function plot(cv, o) {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const L = 44, R = 10, T = 8, B = 20;
  const fx = (v) => (o.logx ? Math.log10(v) : v), fy = (v) => (o.logy ? Math.log10(Math.max(v, 1e-9)) : v);
  const x0 = fx(o.x[0]), x1 = fx(o.x[1]), y0 = fy(o.y[0]), y1 = fy(o.y[1]);
  const X = (v) => L + ((fx(v) - x0) / (x1 - x0)) * (w - L - R), Y = (v) => h - B - ((fy(v) - y0) / (y1 - y0)) * (h - T - B);
  g.font = '10px ui-monospace, monospace'; g.lineWidth = 1;
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const t of o.yt) {
    g.strokeStyle = 'rgba(148,163,184,0.15)'; g.beginPath(); g.moveTo(L, Y(t)); g.lineTo(w - R, Y(t)); g.stroke();
    g.fillStyle = '#94a3b8'; g.fillText(o.yfmt ? o.yfmt(t) : String(+t.toPrecision(3)), L - 5, Y(t));
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const t of o.xt) {
    g.strokeStyle = 'rgba(148,163,184,0.1)'; g.beginPath(); g.moveTo(X(t), T); g.lineTo(X(t), h - B); g.stroke();
    g.fillStyle = '#94a3b8'; g.fillText(o.xfmt ? o.xfmt(t) : String(t), Math.min(Math.max(X(t), L + 10), w - 18), h - B + 5);
  }
  g.save(); g.beginPath(); g.rect(L, T, w - L - R, h - T - B); g.clip();
  for (const b of o.bands || []) {
    g.fillStyle = b.color; g.beginPath();
    b.x.forEach((x, i) => g.lineTo(X(x), Y(b.hi[i])));
    for (let i = b.x.length - 1; i >= 0; i--) g.lineTo(X(b.x[i]), Y(b.lo[i]));
    g.fill();
  }
  for (const l of o.hl || []) { g.setLineDash([4, 4]); g.strokeStyle = l.color || '#94a3b8'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(l.v)); g.lineTo(w - R, Y(l.v)); g.stroke(); }
  for (const l of o.vl || []) { g.setLineDash([4, 4]); g.strokeStyle = l.color || '#94a3b8'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(l.v), T); g.lineTo(X(l.v), h - B); g.stroke(); }
  for (const s of o.series) {
    g.globalAlpha = s.alpha ?? 1; g.strokeStyle = s.color; g.lineWidth = s.width ?? 1.5; g.setLineDash(s.dash || []);
    g.beginPath(); let pen = false;
    for (let i = 0; i < s.x.length; i++) {
      const v = s.y[i];
      if (v === null || v === undefined || !Number.isFinite(v)) { pen = false; continue; }
      if (pen) g.lineTo(X(s.x[i]), Y(v)); else g.moveTo(X(s.x[i]), Y(v));
      pen = true;
    }
    g.stroke();
  }
  g.restore(); g.setLineDash([]); g.globalAlpha = 1;
}
export function nice(m) { const p = 10 ** Math.floor(Math.log10(m)), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
export const sym = (m) => [-m, -m / 2, 0, m / 2, m];
