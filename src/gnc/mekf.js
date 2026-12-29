// Six-state multiplicative EKF (attitude error + gyro bias), same model as attitudekit's filter,
// with a dense covariance instead of U-D factors. Tracker axes = body axes, no latency.
import { qmul, qnorm, qerr, qfromrot } from './math.js';

export function makeMekf({ sv, su, st, s0, b0, dt }) {
  const P = new Float64Array(36);
  for (let i = 0; i < 6; i++) P[7 * i] = i < 3 ? s0 * s0 : b0 * b0;
  return { dt, sv2: sv * sv, su2: su * su, R: st.map((s) => s * s), P, tmp: new Float64Array(36), F: new Float64Array(18),
    q: [1, 0, 0, 0], b: [0, 0, 0], w: [0, 0, 0], aligned: false, nis: NaN };
}

export function mekfStep(f, gyro, meas) {
  const { dt, P, tmp, F } = f;
  const w = [gyro[0] - f.b[0], gyro[1] - f.b[1], gyro[2] - f.b[2]];
  const p = [w[0] * dt, w[1] * dt, w[2] * dt];
  f.q = qmul(f.q, qfromrot(p));
  const t2 = p[0] ** 2 + p[1] ** 2 + p[2] ** 2, t = Math.sqrt(t2);
  let a, b, c;
  if (t2 < 1e-8) { a = 1 - t2 / 6; b = 0.5 - t2 / 24; c = 1 / 6 - t2 / 120; }
  else { const s = Math.sin(t); a = s / t; b = (1 - Math.cos(t)) / t2; c = (t - s) / (t2 * t); }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    F[6 * i + j] = b * p[i] * p[j] + (i === j ? 1 - b * t2 : 0);
    F[6 * i + 3 + j] = c * p[i] * p[j] + (i === j ? 1 - c * t2 : 0);
  }
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3, j = (k + 2) % 3;
    F[6 * i + j] += a * p[k]; F[6 * j + i] -= a * p[k];
    F[6 * i + 3 + j] += b * p[k]; F[6 * j + 3 + i] -= b * p[k];
  }
  for (let i = 0; i < 3; i++) for (let j = 3; j < 6; j++) F[6 * i + j] *= -dt;
  // P = Phi P Phi' + Q
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 3; i++) { let s = 0; for (let k = 0; k < 6; k++) s += F[6 * i + k] * P[6 * k + j]; tmp[6 * i + j] = s; }
    for (let i = 3; i < 6; i++) tmp[6 * i + j] = P[6 * i + j];
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    let s = 0; for (let k = 0; k < 6; k++) s += tmp[6 * i + k] * F[6 * j + k];
    P[6 * i + j] = s;
  }
  for (let i = 0; i < 3; i++) for (let j = 3; j < 6; j++) P[6 * i + j] = tmp[6 * i + j];
  const qa = f.sv2 * dt + (f.su2 * dt ** 3) / 3, qc = (-f.su2 * dt * dt) / 2, qb = f.su2 * dt;
  for (let i = 0; i < 3; i++) { P[7 * i] += qa; P[7 * i + 3] += qc; P[7 * i + 18] += qc; P[7 * i + 21] += qb; }

  if (meas) {
    if (!f.aligned) { f.q = meas.slice(); f.aligned = true; }
    else {
      const dq = qerr(meas, f.q), g = 2 / Math.max(dq[0], 1e-12);
      const dx = [0, 0, 0, 0, 0, 0], K = [0, 0, 0, 0, 0, 0];
      let nis = 0;
      for (let j = 0; j < 3; j++) {
        const S = P[7 * j] + f.R[j], r = g * dq[j + 1] - dx[j];
        nis += (r * r) / S;
        for (let i = 0; i < 6; i++) { K[i] = P[6 * i + j]; dx[i] += (K[i] / S) * r; }
        for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) P[6 * i + k] -= (K[i] * K[k]) / S;
      }
      f.nis = nis;
      f.q = qmul(f.q, [1, dx[0] / 2, dx[1] / 2, dx[2] / 2]);
      for (let i = 0; i < 3; i++) f.b[i] += dx[i + 3];
    }
  }
  f.q = qnorm(f.q);
  f.w = [gyro[0] - f.b[0], gyro[1] - f.b[1], gyro[2] - f.b[2]];
}
export const sigma = (f, i) => Math.sqrt(Math.max(f.P[7 * i], 0));
