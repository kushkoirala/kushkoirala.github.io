import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ENV } from './core.js';
import { ORBIT, CFG } from './sim.js';
import { unit, rng } from './math.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const setQ = (o, q) => o.quaternion.set(q[1], q[2], q[3], q[0]); // same components: body → inertial
const AX = [0xf87171, 0x4ade80, 0x60a5fa];

function label(text, color, size = 0.5) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.font = '600 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(size * 4, size, 1); s.renderOrder = 10; return s;
}
function line(a, b, color, dashed, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity }) : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const l = new THREE.Line(geo, m); if (dashed) l.computeLineDistances(); return l;
}
function triad(len, dashed) {
  const g = new THREE.Group();
  ['X', 'Y', 'Z'].forEach((n, i) => {
    const d = new THREE.Vector3(); d.setComponent(i, 1);
    if (dashed) g.add(line(d.clone().multiplyScalar(0.8), d.clone().multiplyScalar(len), AX[i], true, 0.8));
    else g.add(new THREE.ArrowHelper(d, new THREE.Vector3(), len, AX[i], 0.28, 0.14));
    const l = label(dashed ? n + 'c' : n, '#' + AX[i].toString(16), dashed ? 0.34 : 0.42);
    l.position.copy(d).multiplyScalar(len + 0.25); if (dashed) l.position.setComponent((i + 1) % 3, 0.3); g.add(l);
  });
  return g;
}
function earthTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#1d4f8f'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(170,210,255,0.35)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 24; i++) { g.beginPath(); g.moveTo((i * 1024) / 24, 0); g.lineTo((i * 1024) / 24, 512); g.stroke(); }
  for (let i = 0; i <= 12; i++) { g.lineWidth = i === 6 ? 3 : 1.5; g.beginPath(); g.moveTo(0, (i * 512) / 12); g.lineTo(1024, (i * 512) / 12); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createScene(el, clean = false) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x05080f);
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  cam.position.set(7.4, 1.65, 4.9);
  // The world is drawn in a local-vertical frame (zenith up, Sun azimuth fixed) so the horizon stays level.
  const world = new THREE.Group(); scene.add(world);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enablePan = false; ctl.minDistance = 4; ctl.maxDistance = 30;

  const r = rng(3), pts = [];
  for (let i = 0; i < 1200; i++) { const v = V(unit(r.n3(1))).multiplyScalar(900); pts.push(v.x, v.y, v.z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  world.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x8a96aa, size: 1.4, sizeAttenuation: false })));

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sunL = new THREE.DirectionalLight(0xffffff, 2.4); sunL.position.copy(V(ENV.sun)); world.add(sunL);

  // Earth at the true angular size seen from 550 km; spacecraft is not to scale.
  const D = 300, R = (D * ENV.re) / ORBIT.a;
  const earth = new THREE.Group(); world.add(earth);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshLambertMaterial({ map: earthTexture(), emissive: 0x061226 }));
  globe.rotation.x = Math.PI / 2; earth.add(globe);
  earth.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 64, 48), new THREE.MeshBasicMaterial({ color: 0x5aa0ff, side: THREE.BackSide, transparent: true, opacity: 0.25 })));

  const sun = V(ENV.sun);
  world.add(new THREE.ArrowHelper(sun, sun.clone().multiplyScalar(2.6), 1.2, 0xfbbf24, 0.25, 0.14));
  const sunLab = label('SUN', '#fbbf24', 0.4); sunLab.position.copy(sun).multiplyScalar(4.2); world.add(sunLab);
  const nad = new THREE.Group(); nad.add(line(new THREE.Vector3(0, 0, 2.6), new THREE.Vector3(0, 0, 3.6), 0x94a3b8, true));
  const nadLab = label('NADIR', '#cbd5e1', 0.34); nadLab.position.set(0, 0, 3.9); nad.add(nadLab); world.add(nad);

  const sat = new THREE.Group(); world.add(sat);
  const box = (x, y, z, color, px = 0, py = 0, pz = 0) => {
    const geo = new THREE.BoxGeometry(x, y, z);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 }));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.6 })));
    m.position.set(px, py, pz); sat.add(m); return m;
  };
  box(0.9, 0.9, 1.2, 0xb08d3e);
  box(0.95, 0.95, 0.05, 0x1e3a8a, 0, 0, 0.63);
  for (const s of [-1, 1]) { box(1.5, 0.85, 0.04, 0x1e40af, s * 1.35, 0, 0.6); box(0.2, 0.08, 0.05, 0x94a3b8, s * 0.55, 0, 0.6); }
  const pay = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 24), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  pay.rotation.x = Math.PI / 2; pay.position.z = -0.78; sat.add(pay);
  for (const b of CFG.trackers) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x111827 }));
    t.position.copy(V(b)).multiplyScalar(0.55); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(b)); sat.add(t);
  }
  // Separate collector and backing, with bus ribbons, rails and outboard hinges.
  for (const sign of [-1,1]) {
    box(1.52,.88,.025,0x8397aa,1.35*sign,0,.568);
    for(let i=0;i<=12;i++)box(.006,.851,.008,0x779fc3,(.6+i*.125)*sign,0,.624);
    for(let i=0;i<=6;i++)box(1.502,.008,.009,0x7290b0,1.35*sign,-.425+i*.85/6,.626);
    for(const j of [-1,1]){
      box(1.535,.024,.054,0xc8d8e7,1.35*sign,.44*j,.60);
      box(.038,.04,1.22,0xd4d9db,.45*sign,.45*j,0);
      box(.20,.055,.075,0xe9c490,.54*sign,.29*j,.59);
      box(.039,.036,1.18,0xe2c582,.453*sign,.30*j,0);
    }
    box(.019,.55,.54,0xa0afc2,.46*sign,0,.13);
    for(let i=0;i<8;i++)box(.025,.48,.016,0x3f4952,.472*sign,0,-.055+i*.055);
    box(.44,.025,.47,0x233959,0,.46*sign,.16);
    for(let i=0;i<=5;i++)box(.44,.03,.006,0x7191ab,0,.462*sign,-.066+i*.09);
  }
  box(.58,.58,.12,0xb8b8b9,0,0,-.62);
  const lens=new THREE.Mesh(new THREE.CylinderGeometry(.215,.215,.04,32),new THREE.MeshStandardMaterial({color:0x101b32,roughness:.16,metalness:.6}));
  lens.rotation.x=Math.PI/2; lens.position.z=-.965; sat.add(lens);
  scene.add(new THREE.HemisphereLight(0xd8e6ff,0xa5bfd2,1.05));
  if (!clean) sat.add(triad(2.4, false));
  if(clean){ sunLab.visible=false; nad.visible=false; world.children.forEach(o=>{if(o instanceof THREE.ArrowHelper)o.visible=false}); }

  const cmd = triad(3.0, true); world.add(cmd);

  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  ctl.addEventListener("change", () => renderer.render(scene,cam)); const ro = new ResizeObserver(() => {resize(); renderer.render(scene,cam)}); ro.observe(el); resize();
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  return {
    draw(sim) {
      ctl.update();
      const up = V(unit(sim.eph.r));
      X.crossVectors(up, sun).normalize(); Z.crossVectors(X, up);
      world.quaternion.setFromRotationMatrix(M.makeBasis(X, up, Z)).invert();
      setQ(sat, sim.q);
      cmd.visible = !clean && !!sim.fsw.cmd; if (sim.fsw.cmd) setQ(cmd, sim.fsw.cmd.q);
      earth.position.copy(up).multiplyScalar(-D);
      earth.rotation.z = ENV.gmst0 + ENV.we * sim.t;
      nad.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up.clone().negate());
      sunL.intensity = sim.eph.lit ? 2.4 : 0.3;
      renderer.render(scene, cam);
    },
    dispose() {
      ro.disconnect(); ctl.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
