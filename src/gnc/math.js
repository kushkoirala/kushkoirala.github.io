// Vector, 3x3 matrix (row-major, flat) and quaternion helpers.
// Quaternion: scalar first, passive, body from inertial (same convention as attitudekit).
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const axpy = (a, s, b) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const unit = (a) => mul(a, 1 / norm(a));
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const angle = (a, b) => Math.atan2(norm(cross(a, b)), dot(a, b));
export const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const mtv = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

export function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((x) => x / det);
}

/** Scale v so that no component exceeds lim. */
export function limitAxes(v, lim) {
  const p = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
  return p > lim ? mul(v, lim / p) : v;
}
export function limitNorm(v, lim) {
  const n = norm(v);
  return n > lim ? mul(v, lim / n) : v;
}

export const qmul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
export const qconj = (q) => [q[0], -q[1], -q[2], -q[3]];
export function qnorm(q) {
  const n = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  return [q[0] * n, q[1] * n, q[2] * n, q[3] * n];
}
/** Rotation from target to q, scalar non-negative. */
export function qerr(q, target) {
  const e = qmul(qconj(target), q);
  return e[0] >= 0 ? e : [-e[0], -e[1], -e[2], -e[3]];
}
export const qangle = (e) => 2 * Math.atan2(Math.sqrt(e[1] * e[1] + e[2] * e[2] + e[3] * e[3]), Math.abs(e[0]));
export function qrot(e) {
  const s = Math.sqrt(e[1] * e[1] + e[2] * e[2] + e[3] * e[3]);
  const k = s > 1e-14 ? (2 * Math.atan2(s, e[0])) / s : 2;
  return [e[1] * k, e[2] * k, e[3] * k];
}
export function qfromrot(v) {
  const a = norm(v);
  const k = a > 1e-12 ? Math.sin(0.5 * a) / a : 0.5;
  return [Math.cos(0.5 * a), k * v[0], k * v[1], k * v[2]];
}
export function qdcm(q) {
  const [w, x, y, z] = q;
  return [
    w * w + x * x - y * y - z * z, 2 * (x * y + w * z), 2 * (x * z - w * y),
    2 * (x * y - w * z), w * w - x * x + y * y - z * z, 2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), w * w - x * x - y * y + z * z,
  ];
}
/** Shepperd's method. */
export function dcmq(m) {
  const tr = m[0] + m[4] + m[8];
  let q;
  if (tr > 0 && tr >= m[0] && tr >= m[4] && tr >= m[8]) {
    const s = 2 * Math.sqrt(1 + tr);
    q = [s / 4, (m[5] - m[7]) / s, (m[6] - m[2]) / s, (m[1] - m[3]) / s];
  } else if (m[0] >= m[4] && m[0] >= m[8]) {
    const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]);
    q = [(m[5] - m[7]) / s, s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s];
  } else if (m[4] >= m[8]) {
    const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]);
    q = [(m[6] - m[2]) / s, (m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s];
  } else {
    const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]);
    q = [(m[1] - m[3]) / s, (m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4];
  }
  q = qnorm(q);
  return q[0] < 0 ? q.map((x) => -x) : q;
}
/** Frame with +z along z and +x as close as possible to hint. */
export function frameZX(z, hint) {
  const Z = unit(z);
  const Y = unit(cross(Z, hint));
  const X = cross(Y, Z);
  return dcmq([...X, ...Y, ...Z]);
}

export function rng(seed) {
  let s = seed >>> 0, spare = null;
  const u = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    const r = Math.sqrt(-2 * Math.log(1 - u())), th = 2 * Math.PI * u();
    spare = r * Math.sin(th);
    return r * Math.cos(th);
  };
  return { u, n, n3: (s3) => [s3 * n(), s3 * n(), s3 * n()], range: (a, b) => a + (b - a) * u() };
}
