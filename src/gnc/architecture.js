// Architecture of the demonstrator. scripts/architecture-md.mjs writes the same content as ARCHITECTURE.md.
const c = (f) => ['C++', 'cpp/' + f];
const p = (f) => ['Python', f.startsWith('python/') ? f : 'python/src/attitudekit/' + f];
const j = (f) => ['JS', f.startsWith('scripts/') ? f : 'src/gnc/' + f];
const SUP = c('src/supervisor.cpp'), CTL = c('src/controller.cpp'), KF = c('src/mekf.cpp');
const b = (id, name, text, src, view, rate = '') => ({ id, name, text, src, view, rate });

// Each diagram: zones of blocks, edges [from, to, label, dashed], and a [column, row] layout.
export const DIAGRAMS = [
  {
    key: 'context', title: 'System context',
    zones: [
      { name: 'Offline · Python and native C++', blocks: [
        b('ref', 'Attitude reference', 'Independent commissioning simulation: scheduler, plant, devices, algorithms', [p('gnc/'), p('simcore/')], 'attitude-control'),
        b('fd', 'Ground analysis reference', 'Raising, OD, screening, Pc, avoidance, descent', [p('flightdyn/')], 'orbit'),
        b('fsw', 'Flight software', 'C++17, no heap: ADCS and descent guidance', [c('src/')], 'computer'),
        b('val', 'Validation', 'Parity, SIL, browser comparisons', [p('python/validation/'), c('tests/')], 'verification'),
      ] },
      { name: 'Browser', blocks: [
        b('wasm', 'WebAssembly runtime', 'Same C++ behind a C interface', [c('include/fsw/capi.h'), j('fsw.js')], 'computer'),
        b('plant', 'Plant and sensors', 'Rigid body, wheels, rods, noisy sensors, fault injection', [j('core.js'), j('sim.js')], 'attitude-control'),
        b('orb', 'Orbit models', 'Reduced live models; OD and screening in a worker', [j('orbit.js'), j('od.worker.js')], 'orbit'),
        b('exp', 'Replay and campaigns', 'Seeded scenarios and scoring', [j('experiments.js'), j('campaign.js')], 'faults'),
        b('flex', 'Flexible body', 'JavaScript only. One mode, PD and notch', [j('experiments.js')], 'flex'),
        b('land', 'Powered descent', 'C++ minimum-fuel bang-bang guidance in a worker; closed loop in JS', [c('src/descent.cpp'), p('flightdyn/descent.py'), j('descent.js')], 'landing'),
      ] },
    ],
    edges: [['fsw', 'wasm', 'compiled'], ['wasm', 'plant', 'commands'], ['plant', 'wasm', 'measurements'], ['exp', 'plant', 'drives'],
      ['wasm', 'land', 'plan'], ['ref', 'val', ''], ['fd', 'val', ''], ['val', 'fsw', 'checks', 1], ['val', 'plant', 'checks', 1], ['val', 'orb', 'checks', 1]],
    at: { ref: [0, 1], fd: [0, 2], fsw: [1, 0], val: [1, 1], wasm: [2, 0], plant: [2, 1], orb: [2, 2], exp: [3, 1], flex: [3, 2], land: [3, 0] },
  },
  {
    key: 'onboard', title: 'Onboard data flow',
    note: 'Only the measurement packet crosses into flight software. Truth and fault flags stay outside.',
    zones: [
      { name: 'Truth', blocks: [
        b('body', 'Rigid body', 'RK4, gravity gradient, fixed disturbance', [j('core.js')], 'attitude-control', '4 Hz'),
        b('sens', 'Sensors', 'Gyro, magnetometer, Sun, tachometers; star tracker 1 Hz', [j('sim.js')], 'computer', '4 Hz'),
      ] },
      { name: 'Flight software', fsw: true, blocks: [
        b('kf', 'MEKF', '6 states, U-D covariance', [KF], 'computer', '4 Hz'),
        b('fdir', 'FDIR', 'Torque residual, isolation', [SUP], 'faults', '4 Hz'),
        b('mode', 'Modes', 'State machine', [SUP], 'attitude-control', '4 Hz'),
        b('guid', 'Guidance', 'Sun, nadir, inertial hold', [SUP], 'attitude-control', '4 Hz'),
        b('ctl', 'Control', 'PID, or Sun acquisition, or B-dot', [CTL, SUP], 'attitude-control', '4 Hz'),
        b('alloc', 'Allocation', 'Pseudo-inverse, null-space probe, unloading', [SUP], 'computer', '4 Hz'),
      ] },
      { name: 'Actuators and scoring', blocks: [
        b('act', 'Actuators', '4 wheels (1 frame delay), 3 rods', [j('core.js')], 'attitude-control', '4 Hz'),
        b('eval', 'Evaluator', 'True error, NEES, latency', [j('sim.js'), j('analysis.js')], 'verification', '4 Hz'),
      ] },
    ],
    edges: [['body', 'sens', 'truth'], ['sens', 'kf', 'gyro, tracker'], ['sens', 'fdir', 'tachometers'], ['kf', 'mode', 'estimate'], ['fdir', 'mode', 'isolated'],
      ['mode', 'guid', ''], ['guid', 'ctl', 'reference'], ['kf', 'ctl', 'estimate'], ['ctl', 'alloc', 'torque'], ['fdir', 'alloc', 'isolated'],
      ['alloc', 'act', 'commands'], ['act', 'body', 'torque'], ['body', 'eval', 'truth', 1]],
    at: { body: [0, 0], sens: [0, 1], kf: [1, 0], mode: [2, 0], guid: [3, 0], ctl: [2, 1], alloc: [3, 1], fdir: [1, 2], act: [4, 1], eval: [4, 2] },
    around: { 'act>body': 'top', 'body>eval': 'bottom' },
    turn: { 'kf>ctl': 'vh', 'fdir>mode': 'hv', 'guid>ctl': 'vh' },
  },
  {
    key: 'modes', title: 'Mode state machine',
    note: 'One isolated wheel keeps the current mode on three wheels.',
    zones: [{ name: 'Modes', fsw: true, blocks: [
      b('det', 'DETUMBLE', 'B-dot on rods, wheels off', [SUP], 'attitude-control'),
      b('acq', 'SUN ACQ', '+Z to Sun on wheels', [SUP], 'attitude-control'),
      b('nom', 'NOMINAL', 'PID tracking of the target', [CTL, SUP], 'attitude-control'),
      b('safe', 'SAFE', 'Sun hold after tracker loss; B-dot after wheel loss', [SUP], 'faults'),
    ] }],
    edges: [['det', 'acq', 'rate < 0.35°/s for 10 s'], ['acq', 'nom', 'Sun < 2° for 20 s, aligned, fix < 5 s'],
      ['acq', 'det', 'rate > 2°/s for 2 s'], ['nom', 'det', 'rate > 2°/s for 2 s'],
      ['nom', 'safe', 'no fix > 120 s'], ['det', 'safe', '2 wheels isolated'], ['acq', 'safe', '2 wheels isolated or saturation'], ['nom', 'safe', '2 wheels isolated or saturation'],
      ['safe', 'nom', 'ground command, ≤ 1 wheel out, fix ≤ 5 s, no saturation latch']],
    at: { det: [0, 0], acq: [1, 0], nom: [2, 0], safe: [1, 1] },
    around: { 'nom>det': 'top' },
    turn: { 'det>safe': 'vh', 'nom>safe': 'vh', 'safe>nom': 'hv' },
  },
  {
    key: 'orbit', title: 'Orbit pipeline',
    note: 'Ground analysis. JavaScript runs live; Python is the reference. No C++.',
    zones: [
      { name: 'Ground analysis', blocks: [
        b('gnss', 'GNSS fixes', 'Simulated positions, white noise', [j('od.js')], 'orbit?view=od'),
        b('od', 'Orbit determination', 'Batch least squares or Kalman filter', [j('od.js'), p('flightdyn/determination.py')], 'orbit?view=od'),
        b('fc', 'Forecast', '3 days, ephemeris 20 s, covariance 600 s', [j('od.js'), p('flightdyn/determination.py')], 'orbit?view=od'),
        b('cat', 'Catalogue', '1000 synthetic objects, J2 drift', [j('screen.js'), p('flightdyn/twobody.py')], 'orbit?view=screen'),
        b('scr', 'Screening', 'Apsis, path, coarse walk, fine TCA, Pc', [j('screen.js'), p('flightdyn/screening.py')], 'orbit?view=screen'),
        b('pc', 'Collision probability', '2D Pc; covariance depends on lead time', [j('orbit.js'), p('flightdyn/probability.py')], 'orbit?view=conj'),
        b('av', 'Avoidance', 'Smallest finite burn for Pc ≤ 1e-5', [j('orbit.js'), p('flightdyn/avoidance.py')], 'orbit?view=conj'),
        b('re', 'Re-screening', 'JavaScript only. Post-burn miss distances, no Pc', [j('rescreen.js')], 'orbit?view=screen'),
        b('raise', 'Orbit raising', 'Independent study. Low thrust, eclipse gating, drag', [j('orbit.js'), p('flightdyn/raising.py')], 'orbit'),
      ] },
    ],
    edges: [['gnss', 'od', 'fixes'], ['od', 'fc', 'state, P'], ['fc', 'scr', 'ephemeris, P'], ['cat', 'scr', ''], ['scr', 'pc', 'event'],
      ['od', 'pc', 'end covariance', 1], ['pc', 'av', ''], ['av', 're', 'burn'], ['cat', 're', '', 1]],
    at: { gnss: [0, 1], od: [1, 1], fc: [1, 0], scr: [2, 0], cat: [3, 0], pc: [2, 1], av: [2, 2], re: [3, 2], raise: [0, 2] },
  },
  {
    key: 'verify', title: 'Verification chain',
    zones: [
      { name: 'References', blocks: [
        b('bsk', 'Basilisk cases', '4 frozen plant cases', [p('python/tests/fixtures/oracle/')], 'verification'),
        b('py', 'Python reference', 'Regression and closed-form tests', [p('python/tests/')], 'verification'),
      ] },
      { name: 'Comparisons', blocks: [
        b('open', 'Open-loop parity', '2500 steps of controller and MEKF; descent plans', [p('python/validation/fsw_vectors.py'), c('tests/test_parity.cpp'), p('python/validation/descent_vectors.py'), c('tests/test_descent.cpp')], 'verification'),
        b('sil', 'Software in the loop', 'C++ controller and MEKF inside the Python simulation', [p('python/validation/fsw_sil.py')], 'verification'),
        b('unit', 'C++ unit tests', 'Behavior, no allocation, sanitizers', [c('tests/')], 'verification'),
        b('wpar', 'Native vs WebAssembly', 'Same inputs to both supervisor builds', [['Python', 'scripts/check-supervisor.py']], 'verification'),
        b('bpar', 'Browser vs reference', 'Attitude, raising, Pc, OD, screening', [j('scripts/validate-gnc.mjs'), p('python/validation/orbit_reference.py'), p('python/validation/od_reference.py')], 'verification'),
      ] },
      { name: 'Live campaigns', blocks: [
        b('camp', 'Wheel failures', '84 cases, detection from measurements', [j('campaign.js')], 'verification'),
        b('mc', 'Monte Carlo', '50 dispersed commissioning runs', [j('analysis.js')], 'attitude-control'),
      ] },
    ],
    edges: [['bsk', 'py', ''], ['bsk', 'bpar', ''], ['py', 'open', ''], ['py', 'sil', ''], ['py', 'bpar', ''], ['open', 'wpar', ''], ['unit', 'wpar', ''], ['wpar', 'camp', ''], ['wpar', 'mc', '']],
    at: { bsk: [0, 0], py: [0, 1], bpar: [1, 0], sil: [1, 1], open: [1, 2], unit: [2, 1], wpar: [2, 2], camp: [3, 1], mc: [3, 2] },
    turn: { 'py>bpar': 'hvh', 'py>open': 'hvh', 'wpar>camp': 'hvh' },
  },
];
export const isSite = (path) => path.startsWith('src/') || path.startsWith('scripts/');
