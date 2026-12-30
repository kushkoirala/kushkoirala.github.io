import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Orbit viewer for a GLB split into subsystem groups. Renders only when something changes. */
export function createViewer(host, { url, view, analyzedParts, onProgress, onLoad, onError }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  renderer.domElement.style.display = 'block';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env; scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight(0xfff1e0, 1.2); key.position.set(2, 3, -2.5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xc8dcff, 0.8); fill.position.set(-2.5, 1, 2); scene.add(fill);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.12;

  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const groups = {}, parts = [], materials = new Set();
  const box = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3();
  let state = { hidden: [], explode: 0, cut: 0 }, shown = 0, frame = 0, dead = false, model = null, framed = 0;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fit = (e) => {
    const grow = 1 + 1.05 * e, r = 0.5 * Math.hypot(size.x * grow, size.y * (1 + 0.35 * e), size.z * grow);
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, h = Math.atan(Math.tan(v) * camera.aspect);
    return (r / Math.sin(Math.min(v, h))) * (0.95 - 0.07 * e);
  };
  function place() {
    for (const p of parts) p.o.position.copy(p.base).addScaledVector(p.off, shown);
    if (shown !== framed) { // keep the model in frame while it opens
      const k = fit(shown) / fit(framed);
      camera.position.sub(controls.target).multiplyScalar(k).add(controls.target);
      framed = shown;
    }
  }
  function draw() {
    frame = 0;
    if (dead) return;
    let more = controls.update();
    if (model && shown !== state.explode) {
      const d = state.explode - shown;
      shown = still || Math.abs(d) < 0.002 ? state.explode : shown + d * 0.18;
      place(); more = true;
    }
    renderer.render(scene, camera);
    updateLabels();
    if (more) request();
  }
  function request() { if (!frame && !dead) frame = requestAnimationFrame(draw); }
  controls.addEventListener('change', request);

  function reset() {
    controls.target.copy(center);
    framed = shown;
    camera.position.copy(center).addScaledVector(new THREE.Vector3(...view).normalize(), fit(shown));
    controls.minDistance = fit(0) * 0.2; controls.maxDistance = fit(1) * 2.5;
    controls.update(); request();
  }
  const meshes = [], variants = new Map();
  const section = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.625);
  const headerBottom = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.32);
  const overlay = document.createElement('div');
  overlay.className = 'oc-labels'; overlay.hidden = true;
  host.appendChild(overlay);
  const cad = (x, y, z) => new THREE.Vector3(x / 1000, z / 1000, -y / 1000);
  let labels = [];
  function setLabels(config) {
    overlay.replaceChildren(); labels = [];
    for (const l of config?.labels || []) {
      const line = document.createElement('i'); line.className = 'oc-label-line';
      const dot = document.createElement('i'); dot.className = 'oc-label-dot';
      const el = document.createElement('span'); el.textContent = l.text;
      el.style.color = l.color || '#f1f5f9';
      overlay.append(line, dot, el);
      labels.push({ l, line, dot, el, point: cad(...l.at) });
    }
  }
  function updateLabels() {
    if (overlay.hidden) return;
    camera.updateMatrixWorld();
    const w = host.clientWidth, h = host.clientHeight;
    const mobile = w < 600;
    for (const { l, line, dot, el, point } of labels) {
      const p = point.clone().project(camera);
      const visible = !state.hidden.includes(l.group) && shown < 0.01 && Math.abs(p.z) <= 1;
      line.hidden = dot.hidden = el.hidden = !visible;
      if (!visible) continue;
      const x = (p.x + 1) * w / 2, y = (1 - p.y) * h / 2;
      const ew = el.offsetWidth, eh = el.offsetHeight;
      const lx = THREE.MathUtils.clamp(l.pos[0] * w, ew / 2 + 5, w - ew / 2 - 5);
      const ly = THREE.MathUtils.clamp((mobile ? (l.mpos || l.pos[1]) : l.pos[1]) * h, eh / 2 + 5, h - eh / 2 - 5);
      el.style.transform = 'translate(' + (lx - ew / 2) + 'px,' + (ly - eh / 2) + 'px)';
      el.style.left = '0'; el.style.top = '0';
      dot.style.transform = 'translate(' + (x - 3) + 'px,' + (y - 3) + 'px)';
      const dx = x - lx, dy = y - ly;
      line.style.width = Math.hypot(dx, dy) + 'px';
      line.style.transform = 'translate(' + lx + 'px,' + ly + 'px) rotate(' + Math.atan2(dy, dx) + 'rad)';
    }
  }
  const focused = () => Boolean(state.focus && meshes.some((m) => m.focus));
  let hiddenKey = '';
  function frameVisible() {
    const vis = new THREE.Box3();
    model.updateMatrixWorld(true);
    if (focused()) {
      for (const m of meshes) if (m.focus && m.focus !== 'lowerHeader') vis.expandByObject(m.o);
      if (!vis.isEmpty()) {
        vis.min.y = Math.max(vis.min.y, 1.32);
        vis.max.y = Math.min(vis.max.y, 1.65);
      }
    } else {
      for (const k in groups) if (groups[k].visible) vis.expandByObject(groups[k]);
    }
    if (vis.isEmpty()) return;
    vis.getCenter(center);
    vis.getSize(size);
    box.copy(vis);
    camera.far = Math.max(50, size.length() * 8); camera.near = Math.max(0.02, size.length() / 2000); camera.updateProjectionMatrix();
    reset();
  }
  function variant(base, kind, coolant = '') {
    let byKind = variants.get(base);
    if (!byKind) { byKind = new Map(); variants.set(base, byKind); }
    const key = coolant ? kind + '|' + coolant : kind;
    if (!byKind.has(key)) {
      const m = base.clone();
      m.side = THREE.DoubleSide;
      if (coolant) {
        m.color.set(coolant === 'S' ? '#2f7fd0' : '#d2453a');
        m.metalness = 0.4; m.roughness = 0.38;
      }
      if (kind === 'dry' || kind === 'section') m.clippingPlanes = [section];
      if (kind === 'fade') { m.transparent = true; m.opacity = 0.08; m.depthWrite = false; m.side = THREE.FrontSide; }
      byKind.set(key, m);
    }
    return byKind.get(key);
  }
  // Parts checked by the component structural analysis, matched by their place and size in the rack (CAD mm).
  const analyzed = [];
  const analyzedMat = new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0x7a3a00, metalness: 0.2, roughness: 0.45 });
  const fadedMats = new Map();
  function findAnalyzed(list) {
    analyzed.length = 0;
    if (!list || !list.length) return;
    model.updateMatrixWorld(true);
    const b = new THREE.Box3();
    for (const m of meshes) {
      if (m.o.isInstancedMesh) continue;
      b.setFromObject(m.o);
      if (b.isEmpty()) continue;
      // three (x, y, z) = CAD (x, z, -y) / 1000
      const cmin = [b.min.x * 1000, -b.max.z * 1000, b.min.y * 1000];
      const cmax = [b.max.x * 1000, -b.min.z * 1000, b.max.y * 1000];
      const hit = list.some((t) => t.min.every((v, i) => Math.abs(v - cmin[i]) < 1.5) && t.max.every((v, i) => Math.abs(v - cmax[i]) < 1.5));
      if (hit) analyzed.push(m);
    }
  }
  function faded(base) {
    if (!fadedMats.has(base)) {
      const m = base.clone();
      m.transparent = true; m.opacity = 0.1; m.depthWrite = false;
      fadedMats.set(base, m);
    }
    return fadedMats.get(base);
  }
  function apply() {
    if (!model) return;
    for (const k in groups) groups[k].visible = !state.hidden.includes(k);
    const f = focused();
    const on = state.cut > 0;
    const showAnalyzed = Boolean(state.analyzed) && !f && analyzed.length > 0;
    for (const m of meshes) {
      if (showAnalyzed) {
        m.o.visible = true;
        m.o.material = analyzed.includes(m) ? analyzedMat : faded(m.base);
        continue;
      }
      if (!f) { m.o.visible = true; m.o.material = m.base; continue; }
      if (m.focus === 'lowerHeader') {
        m.o.visible = false; m.o.material = m.base;
      } else if (m.focus) {
        m.o.visible = true;
        const kind = m.focus === 'dry' ? 'dry' : ['coldwall', 'board'].includes(m.focus) ? 'section' : m.focus === 'header' ? 'header' : 'solid';
        m.o.material = variant(m.base, kind, m.coolant);
      } else if (m.subsystem === 'structure' && !state.hidden.includes('structure')) {
        m.o.visible = true; m.o.material = variant(m.base, 'fade');
      } else {
        m.o.visible = false;
      }
    }
    const key = [...state.hidden].sort().join(',') + (f ? '|focus' : '') + (showAnalyzed ? '|analyzed' : '');
    if (key !== hiddenKey) { hiddenKey = key; frameVisible(); }
    plane.constant = -(box.min.z + state.cut * size.z * 0.999);
    const active = new Set(materials);
    for (const m of meshes) active.add(m.o.material);
    for (const m of active) {
      const isVariant = [...variants.values()].some((x) => [...x.values()].includes(m));
      let clips = on ? [plane] : null;
      if (isVariant) {
        let kind = '';
        for (const x of variants.values()) for (const [k, val] of x) if (val === m) kind = k.split('|')[0];
        if (kind === 'dry' || kind === 'section') clips = on ? [section, plane] : [section];
        if (kind === 'header') clips = on ? [headerBottom, plane] : [headerBottom];
      }
      const before = m.clippingPlanes || [];
      const after = clips || [];
      if (before.length === after.length && before.every((p, i) => p === after[i])) continue;
      m.clippingPlanes = clips;
      if (!isVariant) m.side = on ? THREE.DoubleSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
    overlay.hidden = !f;
    setLabels(f ? state.focus : null);
    request();
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const before = model ? fit(framed) : 1;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (model) camera.position.sub(controls.target).multiplyScalar(fit(framed) / before).add(controls.target);
    request();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  const clearVariants = () => {
    for (const x of variants.values()) for (const m of x.values()) m.dispose();
    variants.clear();
    for (const m of fadedMats.values()) m.dispose();
    fadedMats.clear();
  };
  const free = (root) => {
    const originals = new Map(meshes.map((m) => [m.o, m.base]));
    root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); (originals.get(o) || o.material).dispose(); if (o.isInstancedMesh) o.dispose(); } });
  };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let loadedUrl = '';
  function adopt(g) {
    if (model) { scene.remove(model); free(model); clearVariants(); }
    for (const k of Object.keys(groups)) delete groups[k];
    parts.length = 0; materials.clear(); meshes.length = 0;
    model = g.scene; scene.add(model);
    model.traverse((o) => {
      if (o.userData.subsystem) groups[o.userData.subsystem] = o;
      if (o.userData.explode) parts.push({ o, base: o.position.clone(), off: new THREE.Vector3(...o.userData.explode) });
      if (o.isMesh) {
        materials.add(o.material);
        let focus = '', subsystem = '', coolant = '';
        for (let a = o; a; a = a.parent) {
          if (!focus && a.userData.focus) focus = a.userData.focus;
          if (!subsystem && a.userData.subsystem) subsystem = a.userData.subsystem;
          if (!coolant && a.userData.coolant) coolant = a.userData.coolant;
        }
        meshes.push({ o, base: o.material, focus, subsystem, coolant });
      }
    });
    box.setFromObject(model); box.getCenter(center); box.getSize(size);
    findAnalyzed(analyzedParts);
    hiddenKey = state.hidden && focused() ? '' : [...state.hidden].sort().join(',');
    camera.far = Math.max(50, size.length() * 8); camera.near = Math.max(0.02, size.length() / 2000); camera.updateProjectionMatrix();
    shown = state.explode; framed = shown; place();
    apply();
    if (state.view) orient(); else reset();
    onLoad();
  }
  function orient() {
    const dir = new THREE.Vector3(...state.view).normalize();
    controls.target.copy(center);
    if (focused()) controls.target.y += size.y * 0.12;
    camera.position.copy(center).addScaledVector(dir, fit(shown) * (state.zoom || 1));
    controls.minDistance = focused() ? fit(0) * 0.15 : fit(0) * 0.2;
    controls.update();
  }
  function load(next) {
    if (!next || next === loadedUrl) return;
    loadedUrl = next;
    loader.load(next, (g) => {
      if (dead) { free(g.scene); return; }
      if (loadedUrl !== next) { free(g.scene); return; }
      adopt(g);
    }, (e) => { if (!dead && e.total) onProgress(e.loaded / e.total); }, (e) => { if (!dead) onError(e); });
  }
  load(url);

  return {
    set(next) {
      const previous = state;
      state = next;
      if (next.url && next.url !== loadedUrl) { load(next.url); return; }
      apply();
      const focusedSlider = next.focus && previous.focus === next.focus &&
        (previous.cut !== next.cut || previous.explode !== next.explode || previous.hidden !== next.hidden);
      if (next.view && model && !focusedSlider) orient();
      request();
    },
    reset() { if (model) reset(); },
    zoom(k) {
      const d = camera.position.distanceTo(controls.target), n = THREE.MathUtils.clamp(d * k, controls.minDistance, controls.maxDistance);
      camera.position.sub(controls.target).setLength(n).add(controls.target); request();
    },
    dispose() {
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); controls.dispose();
      if (model) { free(model); clearVariants(); }
      overlay.remove();
      analyzedMat.dispose();
      env.dispose(); pmrem.dispose(); room.dispose(); renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
