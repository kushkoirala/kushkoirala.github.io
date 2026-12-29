import { useMemo, useState } from 'react';
import { flex } from './experiments.js';
import { Knob, Measures, Player, Trace, Export, Shell } from './Instruments.jsx';
import Descent from './Descent.jsx';

const blue = '#38bdf8', grey = '#94a3b8';
export default function Mechanics({ landingMode }) {
  return landingMode ? <Descent /> : <Flexible />;
}
const sec = (v) => (v == null ? '> 30 s' : v.toFixed(1) + ' s');

const settings = { freq: 0.72, r: 0.55, damping: 0.008, bw: 0.16, notch: 1, angle: 5 };
const flexPresets = [['Default', settings], ['Detuned notch', { ...settings, notch: 0.7 }], ['Fast loop', { ...settings, bw: 0.3 }]];
function Flexible() {
  const [options, set] = useState(settings), [t, seek] = useState(0);
  const out = useMemo(() => flex(options), [options]);
  const data = useMemo(() => out.raw.trace.map((p, i) => ({ ...p, yn: out.filtered.trace[i].a, qn: out.filtered.trace[i].q })), [out]);
  const resp = useMemo(() => out.response.map((p) => ({ ...p, t: 10 ** p.t })), [out]);
  const sample = data[Math.min(data.length - 1, Math.round(t * 20))];
  const scale = 58 / Math.max(0.1, out.raw.max, out.filtered.max);
  return (
    <Shell view="flex" bar={<>
      <span className="mu sm">Scenario</span>
      {flexPresets.map(([n, v]) => <button key={n} className={options === v ? 'on' : ''} onClick={() => { set(v); seek(0); }}>{n}</button>)}
      <Export file="flex-comparison" rows={data} />
    </>} notes={<>
      <h4>Model</h4>
      <pre>{'[1 r; r 1] [θ̈; q̈] = [u; −ω²q − 2ζω q̇]\nf_free = f / √(1 − r²)\nu = ωn² (θc − θ) − 1.5 ωn θ̇\nnotch H(s) = (s² + 2·0.012 ωc s + ωc²) / (s² + 2·0.22 ωc s + ωc²)'}</pre>
      <ul>
        <li>One rigid axis and one normalized appendage mode. RK4 at 10 ms.</li>
        <li>Settling: within 2 % of the command through 30 s.</li>
        <li>The frequency plot is the open-loop torque-to-angle gain relative to a rigid body.</li>
      </ul>
      <h4>Limits</h4>
      <ul>
        <li>Linear and continuous. No actuator limits, sampling delay or other modes.</li>
        <li>Separate from the C++ controller.</li>
      </ul>
    </>}>
      <Player start={0} end={30} t={t} seek={seek} speed={1} autoplay />
      <div className="g top">
        <div className="view stage">
          <svg viewBox="0 0 650 340" role="img" aria-label="One elastic mode with and without a notch filter at the replay time">
            <defs><pattern id="cell" width="19" height="14" patternUnits="userSpaceOnUse"><rect width="19" height="14" fill="#18476a" stroke="#5493b7" strokeWidth=".7"/></pattern></defs>
            {[['No notch',sample.a,sample.q,grey],['With notch',sample.yn,sample.qn,blue]].map(([key,a,q,color],i)=>
              <g key={key} transform={'translate(325 '+(90+155*i)+')'}>
                <text x="-295" y="-55" fill={color}>{key}</text>
                <text x="295" y="-55" textAnchor="end" fill={color}>{q.toFixed(4)}°</text>
                <path d="M-263 0 H263" stroke="#7c95ac" strokeDasharray="3 5"/>
                <g transform={'rotate('+(-a)+')'}>
                  {[-1,1].map(sign=><g key={sign} transform={'scale('+sign+' 1)'}>
                    <rect x="26" y="-5" width="30" height="10" rx="3" fill="#b6c8d4"/>
                    {Array.from({length:12},(_,j)=>{
                      const k=-sign*q*scale/144;
                      return <g key={j} transform={'translate('+(50+j*18)+' '+(k*j*j)+') rotate('+(Math.atan2(k*(2*j+1),18)*180/Math.PI)+')'}>
                        <rect width="19" height="42" y="-21" fill="url(#cell)" stroke={color} strokeWidth=".8"/>
                      </g>;
                    })}
                  </g>)}
                  <rect x="-34" y="-32" width="68" height="64" rx="4" fill="#d0a365" stroke="#ffe0ac"/>
                  <rect x="-25" y="-24" width="50" height="48" fill="#273949" stroke="#96aebe"/>
                  <path d="M0 -19 V19 M-19 0 H19" stroke={color}/>
                  <circle r="10" fill="#0e1a27" stroke={color}/>
                </g>
              </g>)}
          </svg>
          <div className="hud" style={{ bottom: 10, left: 10 }}>Deflection exaggerated · Same scale for both</div>
        </div>
        <div className="pn">
          <h3>Modes</h3>
          <Measures cols={2} rows={[['Free mode', out.free.toFixed(3) + ' Hz'], ['Notch', out.center.toFixed(3) + ' Hz']]} />
          <h3>Structure and control</h3>
          {[
            ['freq', 'Fixed-base mode', 0.3, 1.5, 0.01, 'Hz', 2], ['r', 'Coupling r', 0, 0.8, 0.05, '', 2],
            ['damping', 'Modal damping', 0.002, 0.08, 0.002, '', 3], ['bw', 'Loop ωn / 2π', 0.05, 0.32, 0.01, 'Hz', 2],
            ['notch', 'Notch / free', 0.65, 1.35, 0.01, '×', 2], ['angle', 'Slew', 1, 10, 1, '°', 0],
          ].map(([key, name, min, max, step, unit, digits]) => <Knob key={key} {...{ name, min, max, step, unit, digits }} value={options[key]} set={(v) => set({ ...options, [key]: v })} />)}
          <h3>Response</h3>
          <table>
            <thead><tr><th /><th>No notch</th><th>Notch</th></tr></thead>
            <tbody>
              <tr><td>Peak bending</td><td>{out.raw.max.toFixed(4)}°</td><td>{out.filtered.max.toFixed(4)}°</td></tr>
              <tr><td>Peak, last 10 s</td><td>{out.raw.tail.toExponential(1)}°</td><td>{out.filtered.tail.toExponential(1)}°</td></tr>
              <tr><td>Settling</td><td>{sec(out.raw.settling)}</td><td>{sec(out.filtered.settling)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="g c3">
        <Trace label="Bus angle, °" data={data} cursor={t} seek={seek} limit={options.angle} lines={[['a', grey, 'No notch'], ['yn', blue, 'Notch']]} />
        <Trace label="Bending, °" data={data} cursor={t} seek={seek} lines={[['q', grey, 'No notch'], ['qn', blue, 'Notch']]} />
        <Trace label="Gain vs rigid body, dB" data={resp} logx cursor={out.free} lines={[['raw', grey, 'Plant'], ['filtered', blue, 'Notch']]} />
      </div>
    </Shell>
  );
}

