import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Surface result meshes exported from CalculiX .frd files: quantized positions, displacements and scalars.
export async function loadResult(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('result ' + res.status);
  const buf = await res.arrayBuffer();
  const hl = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  let o = 4 + hl;
  const take = (T, n) => { o += (T.BYTES_PER_ELEMENT - (o % T.BYTES_PER_ELEMENT)) % T.BYTES_PER_ELEMENT; const a = new T(buf, o, n); o += n * T.BYTES_PER_ELEMENT; return a; };
  const q = take(Uint16Array, h.nodes * 3);
  const uq = take(Int16Array, h.nodes * 3);
  const vmq = take(Uint16Array, h.nodes);
  const umq = take(Uint16Array, h.nodes);
  const idx = take(Uint16Array, h.tris * 3);
  const pos = new Float32Array(h.nodes * 3), disp = new Float32Array(h.nodes * 3);
  const span = h.hi.map((v, i) => v - h.lo[i]);
  for (let i = 0; i < h.nodes * 3; i++) {
    pos[i] = h.lo[i % 3] + (q[i] / 65535) * span[i % 3];
    disp[i] = (uq[i] / 32767) * h.uScale;
  }
  const vm = new Float32Array(h.nodes), um = new Float32Array(h.nodes);
  for (let i = 0; i < h.nodes; i++) { vm[i] = (vmq[i] / 65535) * h.vmMax; um[i] = (umq[i] / 65535) * h.uMax; }
  return { h, pos, disp, vm, um, idx: new Uint32Array(idx) };
}

// Blue to red, like a standard FEA contour.
const STOPS = [[0, 0, 1], [0, 1, 1], [0, 1, 0], [1, 1, 0], [1, 0, 0]];
export function colormap(t) {
  const x = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i;
  return [0, 1, 2].map((k) => STOPS[i][k] + (STOPS[i + 1][k] - STOPS[i][k]) * f);
}

export function createFeaViewer(host, data, { view = [0.9, -1.2, 0.8] } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.display = 'block';
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(1, -2, 2); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.12;

  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(data.pos), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', position);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(data.h.nodes * 3), 3));
  g.setIndex(new THREE.BufferAttribute(data.idx, 1));
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide, flatShading: false });
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, lit);
  scene.add(mesh);
  const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 }));
  ghost.visible = false;
  scene.add(ghost);
  const edges = new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.45 }));
  edges.visible = false;
  scene.add(edges);

  let state = { field: 'vm', scale: 1, edges: false };
  let frame = 0, dead = false;
  const box = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3();
  function draw() {
    frame = 0;
    if (dead) return;
    const more = controls.update();
    renderer.render(scene, camera);
    if (more) request();
  }
  function request() { if (!frame && !dead) frame = requestAnimationFrame(draw); }
  controls.addEventListener('change', request);

  function paint() {
    const src = state.field === 'vm' ? data.vm : data.um;
    const max = state.field === 'vm' ? data.h.vmMax : data.h.uMax;
    const col = g.attributes.color.array;
    for (let i = 0; i < src.length; i++) {
      const c = colormap(src[i] / max);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    g.attributes.color.needsUpdate = true;
  }
  function deform() {
    const p = position.array, s = state.scale;
    for (let i = 0; i < p.length; i++) p[i] = data.pos[i] + data.disp[i] * s;
    position.needsUpdate = true;
    g.computeVertexNormals();
    if (edges.visible) {
      edges.geometry.dispose();
      edges.geometry = new THREE.WireframeGeometry(g);
    }
    ghost.visible = s !== 0;
  }
  function fitDistance() {
    const r = 0.5 * size.length();
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, hh = Math.atan(Math.tan(v) * camera.aspect);
    return (r / Math.sin(Math.min(v, hh))) * 1.02;
  }
  function reset() {
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(new THREE.Vector3(...view).normalize(), fitDistance());
    controls.minDistance = fitDistance() * 0.25; controls.maxDistance = fitDistance() * 3;
    controls.update(); request();
  }
  function frameAll() {
    box.setFromBufferAttribute(position);
    // include the undeformed outline as well
    const b0 = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(data.pos, 3));
    box.union(b0);
    box.getCenter(center); box.getSize(size);
    camera.far = Math.max(5000, size.length() * 20); camera.updateProjectionMatrix();
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const before = fitDistance();
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.sub(controls.target).multiplyScalar(fitDistance() / before).add(controls.target);
    request();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);

  paint(); deform(); frameAll(); resize(); reset();

  return {
    set(next) {
      const prev = state;
      state = { ...state, ...next };
      if (state.field !== prev.field) paint();
      if (state.scale !== prev.scale) { deform(); frameAll(); }
      edges.visible = state.edges;
      mesh.material = state.edges ? flat : lit;
      request();
    },
    reset,
    zoom(k) {
      const d = camera.position.distanceTo(controls.target);
      camera.position.sub(controls.target).setLength(THREE.MathUtils.clamp(d * k, controls.minDistance, controls.maxDistance)).add(controls.target);
      request();
    },
    dispose() {
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); controls.dispose();
      g.dispose(); lit.dispose(); flat.dispose(); ghost.geometry.dispose(); ghost.material.dispose(); edges.geometry.dispose(); edges.material.dispose();
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
