import { useMemo, useState } from 'react';
import { flex, landing } from './experiments.js';
import { Knob, Measures, Player, Trace, Export, Toggle, Shell, Tag } from './Instruments.jsx';

const blue = '#38bdf8', amber = '#fbbf24', grey = '#94a3b8';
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

const base = { loss: 0, wind: 0, bias: 0, feedback: true };
const preset = [['Nominal', base], ['Lateral Δv', { ...base, wind: 5 }], ['Thrust loss', { ...base, loss: 5 }], ['Altimeter bias', { ...base, bias: -6 }]];
function Descent() {
  const [options, set] = useState(base);
  const [clock, seek] = useState(0);
  const result = useMemo(() => landing(options), [options]);
  const reference = useMemo(() => landing().rows, []);
  const { last, rows } = result;
  const plotRows = useMemo(() => rows.map((r) => ({ t: r.t, margin: r.margin, kn: r.thrust / 1000 })), [rows]);
  const t = Math.min(clock, last.t);
  const p = rows[Math.min(rows.length - 1, Math.round(t / rows[1].t))];
  const range = Math.max(3150, ...rows.map((s) => s.range));
  const ymax = Math.max(1650, ...rows.map((s) => s.z));
  const X = (x) => 55 + 555 * x / range, Y = (y) => 306 - 263 * y / ymax;
  const path = (x, y, a) => a.map((q, j) => (j ? 'L' : 'M') + X(q[x]).toFixed(2) + ' ' + Y(q[y]).toFixed(2)).join('');
  const reset = (v) => { set(v); seek(0); };
  return (
    <Shell view="landing" bar={<>
      <span className="mu sm">Scenario</span>
      {preset.map(([name, v]) => <button key={name} className={options === v ? 'on' : ''} onClick={() => reset(v)}>{name}</button>)}
      <Export rows={rows} file="descent-enu" />
    </>} notes={<>
      <h4>Model</h4>
      <pre>{'ṁ = −α |T|,  α = 4.53e-4 s/m,  g = 3.7114 m/s²\nT = T_ref + m (0.15 (r_ref − r) + 0.75 (v_ref − v))'}</pre>
      <ul>
        <li>Minimum-fuel descent from 1500 m at 1905 kg. The 240 thrust segments come from an offline optimizer that is not included here.</li>
        <li>Each segment is integrated exactly with constant thrust and falling mass. Commanded thrust is held within 5.0–13.3 kN.</li>
        <li>Pass: contact within 5 m, below 2 m/s, and above the 4° glide slope (1 mm tolerance).</li>
      </ul>
      <h4>Limits</h4>
      <ul>
        <li>Point mass with a fixed schedule; no re-planning.</li>
        <li>No attitude, thrust pointing limit, terrain or contact dynamics. See the <a href="/academic/mars-lander/">Mars lander</a> and <a href="/academic/mars-lander/pioneer/">Pioneer</a> pages.</li>
      </ul>
    </>}>
      <Player start={0} end={last.t} t={t} seek={seek} speed={4} autoplay />
      <div className="g top">
        <div className="view stage">
          <svg viewBox="0 0 650 370" role="img" aria-label="Powered descent in altitude and horizontal range">
            
            {[0,500,1000,1500].map(z=><g key={z}><path d={'M55 '+Y(z)+'H610'} stroke="#ffffff22"/><text fill={grey} x="47" y={Y(z)+4} textAnchor="end">{z}</text></g>)}
            <text x="23" y="26" fill={grey}>Altitude, m</text>
            <text x="610" y="26" textAnchor="end" fill={blue}>{p.speed.toFixed(1)} m/s</text>
            <path d={'M55 306 L610 '+Y(range*Math.tan(4*Math.PI/180))+' V306 Z'} fill="#fbbf2418" stroke="#fbbf24" strokeDasharray="4 5"/>
            <path d="M0 306H650V370H0Z" fill="#1c1917"/>
            <path d="M0 306H650" stroke={amber}/>
            {[0,1,2,3].map(i=><text key={i} fill={grey} x={X(1000*i)} y="327" textAnchor="middle">{i} km</text>)}
            <path d={path('refRange','refZ',reference)} fill="none" stroke="#d5d6eb" strokeDasharray="5 4"/>
            <path d={path('range','z',rows.filter(s=>s.t<=p.t))} fill="none" stroke={blue} strokeWidth="2.5"/>
            <g transform={'translate('+X(p.range)+' '+(Y(p.z)-10)+')'}>
              {t<last.t&&<path d={'M-3 5L0 '+(10+p.thrust/900)+' L3 5Z'} fill={amber}/>}
              <path d="M-8 -4L-4 -10H4L8 -4V4H-8Z" fill="#e9e2d2" stroke="#543a2c"/>
              <path d="M-5 3L-12 10H-16 M5 3L12 10H16" fill="none" stroke="#ffc28b" strokeWidth="2"/>
            </g>
            <circle cx={X(0)} cy={306} r="3" fill={blue}/>
          </svg>
          <div className="hud" style={{ bottom: 8, right: 10 }}>Dashed: reference · Amber: 4° glide slope</div>
        </div>
        <div className="pn">
          <h3>State <span>{result.status}</span></h3>
          <Measures rows={[['Alt, m', p.z.toFixed(0)], ['Vz, m/s', p.vz.toFixed(1)], ['Thrust, kN', (p.thrust / 1000).toFixed(1)]]} />
          <h3>Disturbances</h3>
          <Knob name="Thrust loss" unit="%" value={options.loss} set={(loss) => reset({ ...options, loss })} min={0} max={15} />
          <Knob name="Δv east at 30 s" unit="m/s" min={-10} max={10} value={options.wind} set={(wind) => reset({ ...options, wind })} />
          <Knob name="Altimeter bias" unit="m" min={-15} max={15} value={options.bias} set={(bias) => reset({ ...options, bias })} />
          <Toggle label="Tracking mode" value={options.feedback} set={(feedback) => reset({ ...options, feedback })} items={[[true, 'Feedback'], [false, 'Open loop']]} />
          <h3>Touchdown <span><Tag ok={result.ok} /></span></h3>
          <table><tbody>
            <tr><td>Miss</td><td>&lt; 5 m</td><td>{last.range.toFixed(2)} m</td><td><Tag ok={last.range < 5} /></td></tr>
            <tr><td>Speed</td><td>&lt; 2 m/s</td><td>{last.speed.toFixed(2)} m/s</td><td><Tag ok={last.speed < 2} /></td></tr>
            <tr><td>Glide margin</td><td>≥ 0 m</td><td>{result.minimum.toFixed(3)} m</td><td><Tag ok={result.minimum >= -0.001} /></td></tr>
            <tr><td>Propellant</td><td /><td>{result.fuel.toFixed(1)} kg</td><td /></tr>
          </tbody></table>
        </div>
      </div>
      <div className="g c2">
        <Trace label="Glide margin, m" data={plotRows} cursor={t} seek={seek} limit={0} lines={[['margin', blue, 'Margin']]} />
        <Trace label="Thrust, kN" data={plotRows} cursor={t} seek={seek} lines={[['kn', blue, '|T|']]} />
      </div>
    </Shell>
  );
}
