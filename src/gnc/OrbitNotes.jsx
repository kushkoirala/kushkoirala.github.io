import { useEffect } from 'react';
import val0 from './orbitValidation.json';
import val1 from './odValidation.json';
const val = [...val0, ...val1];

const fmt = (x) => (x === 0 ? '0' : x.toExponential(1));
const GROUPS = [['published', 'Published cases'], ['library', 'Orekit 13.1.9 (fixture)'], ['closed form', 'Closed forms'], ['reference', 'Python reference (attitudekit.flightdyn)'], ['covariance', 'Covariance propagation'], ['consistency', 'OD consistency against truth'], ['screening', 'Screening']];

export default function OrbitNotes({ onClose }) {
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

        <h4>Ground vs onboard</h4>
        <ul>
          <li>All four tabs are ground flight-dynamics analysis: raise planning, orbit determination, screening, collision probability and avoidance design. None of it is in the C++ flight software.</li>
          <li>The noon-centred thrust arc, sized by power share and closed in eclipse, stands in for a thrust schedule.</li>
          <li>Burn execution (slew, thruster firing, attitude hold) is not modelled. Thrust is ideal and along the commanded axis.</li>
        </ul>

        <h4>Spacecraft and mission</h4>
        <ul>
          <li>Same generic 20 kg spacecraft, 97.6° orbit, 550 km operational. Electric thruster 0.5–10 mN, Isp 1200 s. Cd·A 0.33 m².</li>
          <li>Synthetic secondaries, 5 m combined hard-body radius. The three preset encounters keep fixed 1σ (R/T/N), e.g. primary 20/150/15 m, secondary 45/400/35 m.</li>
        </ul>

        <h4>Orbit raising</h4>
        <ul>
          <li>RK4 at 10 s: point mass + J2, drag in a co-rotating atmosphere, mass flow. Each step gets the share of thrust spent inside the arc. Altitude and target use the energy-mean semi-major axis minus Earth radius.</li>
          <li>Atmosphere: Bates–Walker diffusive equilibrium of O, N₂, O₂, He; solar activity sets exospheric temperature (700/1050/1450 K). Generic, not fitted. No diurnal or storm terms.</li>
          <li>Sun: Vallado alg. 29 in the equator of date, cylindrical shadow. Start month sets β, since the node is fixed at 55°.</li>
          <li>Plan: Edelbaum Δv, rocket equation, closed-form eclipse fraction.</li>
        </ul>

        <h4>Orbit determination</h4>
        <ul>
          <li>Simulated GNSS position fixes with white noise. A priori 1 km and 1 m/s per axis. Fixes beyond 5σ are rejected.</li>
          <li>Batch: Gauss–Newton least squares with the a priori. Filter: linear Kalman filter about the batch solution, scalar updates.</li>
          <li>Process noise is white acceleration, equal on all axes, applied to truth and to the model. Batch omits it inside the arc.</li>
          <li>Prediction: P = ΦPΦᵀ + Q with a J2 state transition. NEES is 6-state; NIS is 3-state.</li>
        </ul>

        <h4>Screening</h4>
        <ul>
          <li>1000 synthetic objects on Keplerian orbits with J2 secular drift. The primary is the OD prediction under numerical J2. Twelve objects are seeded near the true path.</li>
          <li>Stages: perigee/apogee, a lower bound on orbit-path distance, a 60 s walk for range-rate reversals within reach, then TCA by root search.</li>
          <li>Secondary 1σ is assumed: (15, 100, 12) m plus (15, 300, 10) m per day of prediction, scaled per object.</li>
          <li>In avoidance, a screened event assumes tracking continues until one lead before TCA: the same end-of-arc covariance, in RTN axes, is carried over the lead. The mean state does not change.</li>
        </ul>

        <h4>Conjunction</h4>
        <ul>
          <li>TCA by Newton on range rate over a short two-body arc. 2D Pc: Foster integral over the hard-body circle (Gauss–Chebyshev × erfc) with the combined covariance projected on the encounter plane.</li>
          <li>Flags: short-encounter validity, dilution, and the maximum Pc over a covariance scale.</li>
          <li>Burn: finite, 2 mN, fixed in RTN, starting one lead time before TCA, at most half the lead. The after-burn column is a full J2 propagation.</li>
          <li>Curves and the search scale a propagated 2 cm/s response per axis. The recommendation, the smallest Δv giving Pc ≤ 1e-5, is confirmed on the full propagation.</li>
          <li>RTN covariances at TCA are held after the burn. The secondary is unchanged.</li>
        </ul>

        <h4>Validation</h4>
        {GROUPS.map(([g, label]) => (
          <div key={g}>
            <p className="sm mu" style={{ margin: '4px 0' }}>{label}</p>
            <table>
              <thead><tr><th>Check</th><th>Max |error|</th><th>Tol.</th></tr></thead>
              <tbody>{val.filter((r) => r.group === g).map((r) => <tr key={r.name}><td>{r.name}{val1.includes(r) && r.note ? ' (' + r.note + ')' : ''}</td><td style={{ whiteSpace: 'nowrap' }}>{fmt(r.err)} {r.unit}</td><td>{fmt(r.tol)}</td></tr>)}</tbody>
            </table>
          </div>
        ))}
        <p className="sm mu">Published and Orekit cases are external inputs to the validation scripts. Orekit case: 10 t, 1.25 N, two-body. The reference is the Python flight-dynamics code with a DOP853 integrator.</p>

        <h4>Limits</h4>
        <ul>
          <li>No SRP, third bodies or zonals above J2. No drag in the conjunction propagation.</li>
          <li>Power is modelled only as the share of the sunlit arc. Thrusting on one side of the orbit builds some eccentricity.</li>
          <li>OD truth and estimator share the force model and noise level, and no drag or other parameters are estimated. Real covariances are less consistent.</li>
          <li>Catalogue motion and primary motion use different J2 models. Re-screening after a burn gives miss distances only.</li>
        </ul>
      </aside>
    </>
  );
}
