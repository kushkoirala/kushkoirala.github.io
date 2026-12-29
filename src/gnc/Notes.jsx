import { useEffect } from 'react';
import val from './validation.json';
import bsk from './basilisk.json';
import parity from './fswParity.json';

const fmt = (x) => (x === 0 ? '0' : x.toExponential(1));
function VTable({ rows }) {
  return (
    <table>
      <thead><tr><th>Case</th><th>Max |error|</th><th>Tol.</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td style={{ whiteSpace: 'nowrap' }}>{fmt(r.err)} {r.unit}</td><td>{fmt(r.tol)}</td></tr>)}</tbody>
    </table>
  );
}

export default function Notes({ onClose }) {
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

        <h4>C++ flight software</h4>
        <ul>
          <li>MEKF, PID, guidance, allocation, B-dot, Sun acquisition, modes and FDIR are C++17 compiled to WebAssembly. Plant, sensors and scoring are JavaScript. The comparison below covers the controller and MEKF.</li>
          <li>Fixed step and fixed-size state, no heap allocation, exceptions or RTTI. Invalid inputs are rejected with a status code.</li>
        </ul>
        <VTable rows={parity.rows} />
        <p className="sm mu">Against the Python reference. Open-loop rows: this WebAssembly build. SIL rows: the native build called each cycle by the Python simulation, 4000 s nominal and wheel-failure runs.</p>

        <h4>Architecture</h4>
        <ul>
          <li>Flight software receives one measurement packet per frame (gyro, star tracker, Sun sensor, magnetometer, tachometers, ephemeris) and returns wheel torques and dipole. It has no reference to truth.</li>
          <li>Pointing error, estimation error, NEES and detection latency are computed by the evaluator outside the loop.</li>
          <li>Quaternion scalar first, passive, body from inertial. q_err = conj(q_c) ⊗ q.</li>
        </ul>

        <h4>Plant</h4>
        <pre>{'M ω̇ = τ − A u − ω × (J ω + A h)\nM = J − Σ Js aᵢ aᵢᵀ,  ḣᵢ = uᵢ − Js aᵢ·ω̇\nq̇ = ½ q ⊗ [0, ω]      RK4, 0.25 s'}</pre>
        <ul>
          <li>J = diag(1.2, 1.5, 1.8) kg·m² with small products of inertia.</li>
          <li>4 wheels in a pyramid, 35.3° elevation: 0.1 N·m·s (≈5970 rpm), 5 mN·m, 10 µN·m Coulomb friction.</li>
          <li>3 magnetorquers, 5 A·m². Gravity gradient plus a constant 4 µN·m residual disturbance.</li>
        </ul>

        <h4>Estimation: 6-state MEKF</h4>
        <pre>{'δx = [δθ, δb],  δθ̇ = −ω×δθ − δb − ηv,  δḃ = ηu\nω̃ = ω + b + ηv,  ḃ = ηu\nNIS = νᵀ S⁻¹ ν,  NEES = δθᵀ P⁻¹ δθ   (E = 3)'}</pre>
        <ul>
          <li>Gyro ARW 5e-6 rad/s^½, RRW 2e-7 rad/s^(3/2), turn-on bias 5e-5 rad/s (1σ).</li>
          <li>Two star tracker heads, 1e-4 rad (21″) 1σ per axis at 1 Hz. Exclusion 35° from Sun, 15° from Earth limb, 1.5°/s.</li>
          <li>Covariance in U-D factored form (Thornton time update, Bierman measurement update).</li>
          <li>NIS averaged over the last 100 updates, tested against the 99 % χ² interval.</li>
        </ul>

        <h4>Guidance, control, allocation</h4>
        <pre>{'τ = −Kp e − Kd (ω − ωc) − ∫Ki e dt + ωc × (J ωc + h)\nKp = J ωn²,  Kd = 2ζ J ωn,  Ki = Kp / Ti (60 s)\n|e| ≤ ωmax Kd/Kp  → slew ≤ 1°/s, integrator frozen\nu = −A⁺ τ, scaled to keep direction\nm = −k Ḃ (detumble),  m = k (h × B)/|B|² (unloading)'}</pre>
        <ul>
          <li>Sun: +Z (array) to Sun. Nadir: −Z (payload) to Earth, +X along track. Inertial: hold the current estimate.</li>
          <li>Margins from the discrete single-axis loop L(z) = C(z) G(z) z⁻¹ with a ZOH double integrator and one 0.25 s frame of delay. Gain margin is the lesser of the upper and lower margins.</li>
        </ul>

        <h4>FDIR and modes</h4>
        <pre>{'r = u_cmd − Δh/Δt\nfast: |r| > 0.2 mN·m, same sign, 2 consecutive frames\nslow: LPF(r, τ = 4 s) > 0.15 mN·m for 3 s'}</pre>
        <ul>
          <li>With four healthy wheels, a ±0.4 mN·m null-space square wave (zero net body torque) keeps a dead motor observable at rest. With three wheels there is no null space, so a second failure is seen only once that wheel is commanded.</li>
          <li>The fast test must also hold with one extra frame of latency. After a fast isolation in NOMINAL, the measured impulse deficit is repaid at up to 0.5 mN·m per axis.</li>
          <li>DETUMBLE → SUN ACQ below 0.35°/s for 10 s; back above 2°/s. SUN ACQ → NOMINAL within 2° for 20 s with a tracker fix.</li>
          <li>One wheel out: reallocate. Two out: SAFE, magnetic damping. No fix for 120 s: SAFE, Sun hold on Sun sensor and gyro. Exit from SAFE needs a ground command.</li>
        </ul>

        <h4>Monte Carlo</h4>
        <ul>
          <li>50 seeded runs of 5400 s with the current gains. Uniform dispersions: tip-off 1–4°/s in a random direction, random attitude, ±15 % inertia per axis, 0.5–2× sensor noise. Flight software keeps nominal values.</li>
          <li>Success: detumble ≤ 3600 s, pointing ≤ 0.1° from 600 s after entering NOMINAL, no wheel saturation, no false isolation.</li>
          <li>Mean NEES above 3 is expected here because the filter is not retuned for dispersed noise. With matched noise it is 3.0.</li>
        </ul>

        <h4>Validation against attitudekit (Python reference)</h4>
        <VTable rows={val} />
        <p className="sm mu">The slew cap, command delay, mode logic and FDIR are outside this comparison.</p>

        <h4>Validation against Basilisk 2.12.2</h4>
        <VTable rows={bsk} />
        <p className="sm mu">Browser plant at 0.05 s against frozen Basilisk reference cases, using their pre-agreed tolerances. The gravity-gradient reference torque is the closed form at Basilisk's recorded states.</p>

        <h4>Assumptions and limits</h4>
        <ul>
          <li>Rigid body. No flexible modes, slosh, wheel imbalance or gyro scale-factor and misalignment errors.</li>
          <li>Circular 550 km orbit, cylindrical shadow, tilted-dipole field, fixed Sun, perfect ephemeris.</li>
          <li>Isotropic star tracker noise and zero measurement latency. Full-sky Sun sensing.</li>
          <li>Margins are linear and SISO; they exclude saturation, coupling and estimator dynamics.</li>
          <li>Settling time is measured from a mode entry, target change or injected disturbance until the error stays within 0.1° for 10 s.</li>
        </ul>
      </aside>
    </>
  );
}
