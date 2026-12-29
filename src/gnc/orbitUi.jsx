import { useEffect, useRef } from 'react';
import { plot } from './charts.js';

export function Canvas({ draw, label, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, f = () => draw(cv); f();
    const ro = new ResizeObserver(f); ro.observe(cv); return () => ro.disconnect();
  });
  return <canvas ref={ref} role="img" aria-label={label} {...rest} />;
}
export const Chart = ({ spec, label, ...rest }) => <Canvas className="ch" label={label} draw={(cv) => plot(cv, spec)} {...rest} />;
export const Legend = ({ items }) => <span className="leg">{items.map(([n, c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}</span>;
export const Slider = ({ label, min, max, step, value, onChange, text, disabled }) => (
  <label className="sl">{label}<input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(+e.target.value)} /><span className="mono" style={{ whiteSpace: 'nowrap', textWrap: 'nowrap' }}>{text}</span></label>
);
export const Seg = ({ items, value, onChange }) => <div className="bar">{items.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>;