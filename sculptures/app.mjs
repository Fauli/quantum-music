import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { PRESETS, simulateWalk, reliefField } from './walk.mjs';
import { buildSculpture, binarySTL, meshDimensions } from './mesh.mjs';
import { experimentData } from './experiment.mjs';
import { updateLesson } from './learning.mjs';

const $ = id => document.getElementById(id);
const state = { ...PRESETS[4], classical: false };
const finishes = {
  porcelain: { color: '#e6e2d2', roughness: 0.63, metalness: 0.02 },
  jade: { color: '#639e8b', roughness: 0.36, metalness: 0.18 },
  copper: { color: '#c88259', roughness: 0.4, metalness: 0.65 },
};
let result, field, mesh, renderer, scene, camera, controls, sculpture;
let view = 'sculpture', scheduled = false, needsPhysics = false, needsRender = true, toastTimer;
let evolutionTimer, evolutionLimit, variationCount = 0;
const viewport = $('viewport'), canvas = $('scene');

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor('#202a2c');
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#202a2c', 500, 1000);
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1800);
  camera.position.set(205, 190, 245);
  controls = new OrbitControls(camera, canvas);
  controls.target.set(0, state.form === 'vessel' ? 55 : 8, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 150; controls.maxDistance = 600;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.autoRotateSpeed = 0.55;
  controls.enablePan = false;
  controls.listenToKeyEvents(canvas);
  controls.addEventListener('change', () => { needsRender = true; });
  scene.add(new THREE.HemisphereLight('#e2eeec', '#263c31', 0.85));
  const key = new THREE.DirectionalLight('#fff0d7', 3.0);
  key.position.set(-100, 210, 100); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 500 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.25;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#adc9dd', 1.4);
  rim.position.set(60, 80, -180); scene.add(rim);
  const fill = new THREE.DirectionalLight('#d3e9c4', 0.35);
  fill.position.set(160, 30, 90); scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ color: '#263235', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(480, 24, '#3f5150', '#354545');
  grid.position.y = -0.6; grid.material.transparent = true; grid.material.opacity = 0.23; scene.add(grid);
  const resize = () => {
    renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
    camera.aspect = viewport.clientWidth / viewport.clientHeight;
    camera.position.set(205, 190, 245).multiplyScalar(camera.aspect < 1 ? 1.22 : 1);
    camera.updateProjectionMatrix(); controls.update(); needsRender = true;
  };
  new ResizeObserver(resize).observe(viewport); resize();
  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden || view !== 'sculpture') return;
    controls.update();
    if (needsRender || controls.autoRotate) { renderer.render(scene, camera); needsRender = false; }
  }
  frame();
}

function geometryFromMesh(data) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.vertices.flat(), 3));
  geometry.setIndex(data.triangles.flat());
  geometry.computeVertexNormals();
  return geometry;
}

function updateSculpture() {
  field = reliefField(result, state.smoothing);
  mesh = buildSculpture(field, { height: state.height, form: state.form });
  if (!renderer) return;
  if (sculpture) { scene.remove(sculpture); sculpture.geometry.dispose(); sculpture.material.dispose(); }
  const material = new THREE.MeshStandardMaterial(finishes[state.material]);
  sculpture = new THREE.Mesh(geometryFromMesh(mesh), material);
  sculpture.castShadow = true; sculpture.receiveShadow = true;
  scene.add(sculpture);
  controls.target.y = state.form === 'vessel' ? 55 : 8;
  controls.update(); needsRender = true;
}

function probabilityMap() {
  const map = $('probability'), n = result.size;
  map.width = n; map.height = n;
  const ctx = map.getContext('2d'), image = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const t = Math.sqrt(result.probabilities[i] / result.peak);
    const dark = [27, 42, 43], light = [211, 234, 177];
    for (let k = 0; k < 3; k++) image.data[i * 4 + k] = Math.round(dark[k] + t * (light[k] - dark[k]));
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  map.setAttribute('aria-label', `Raw ${state.classical ? 'classical' : 'quantum'} position probabilities. Brightness uses a square-root scale; brightest site ${(result.peak * 100).toFixed(2)} percent.`);
}

function updateLabels() {
  for (const key of ['steps', 'angle', 'phase', 'lens', 'sourcePhase', 'height', 'smoothing']) {
    $(key).value = state[key];
    $(`${key}-value`).textContent = ['angle', 'phase', 'sourcePhase'].includes(key) ? `${state[key]}°` : key === 'height' ? `${state[key]} mm` : key === 'lens' || key === 'smoothing' ? state[key].toFixed(1) : state[key];
  }
  $('quantum').setAttribute('aria-pressed', !state.classical);
  $('classical').setAttribute('aria-pressed', state.classical);
  $('phase').disabled = state.classical; $('lens').disabled = state.classical;
  $('sourcePhase').disabled = state.classical;
  $('source-phase-control').hidden = state.sources !== 2;
  $('one-source').setAttribute('aria-pressed', state.sources === 1);
  $('two-sources').setAttribute('aria-pressed', state.sources === 2);
  $('form-relief').setAttribute('aria-pressed', state.form === 'relief');
  $('form-vessel').setAttribute('aria-pressed', state.form === 'vessel');
  $('form-caption').textContent = state.form === 'vessel' ? 'The map wraps around a hollow vessel. More chance pushes the wall outward.' : 'More chance becomes more height on a flat tile.';
  $('export-note').textContent = state.form === 'vessel' ? '120 mm tall · 2.4 mm radial wall · 3 mm bottom' : 'Solid relief · 160 mm square · 3 mm base';
  const dimensions = meshDimensions(mesh);
  $('dimensions-stat').textContent = state.form === 'vessel' ? `${Math.round(dimensions.x)} × ${Math.round(dimensions.z)} × 120` : '160 × 160';
  $('dimensions-label').textContent = state.form === 'vessel' ? 'width × depth × height · mm' : 'base size · mm';
  $('model-caption').textContent = state.classical ? 'Probabilities spread. The phase controls are inactive.' : 'Paths interfere. Peaks gather, valleys open.';
  $('art-title').textContent = state.name;
  $('art-subtitle').textContent = state.classical ? 'The same walk, with interference removed' : state.subtitle;
  $('study-label').textContent = `${state.classical ? 'CLASSICAL' : 'QUANTUM'} WALK / ${state.id === 'custom' ? 'YOUR STUDY' : state.id.toUpperCase()}`;
  $('mode-stat').textContent = state.classical ? '64 × 64' : result.qubits;
  $('mode-stat-label').textContent = state.classical ? 'classical grid' : 'simulated qubits';
  $('peak-stat').textContent = `${(result.peak * 100).toFixed(2)}%`;
  $('spread-stat').textContent = result.entropy.toFixed(2);
  $('material-name').textContent = state.material[0].toUpperCase() + state.material.slice(1);
  document.querySelectorAll('[data-material]').forEach(button => button.setAttribute('aria-pressed', button.dataset.material === state.material));
  document.querySelectorAll('[data-preset]').forEach(button => button.setAttribute('aria-pressed', button.dataset.preset === state.id));
  $('study-select').value = PRESETS.some(p => p.id === state.id) ? state.id : 'custom';
}

function recompute(physics = true) {
  if (physics) result = simulateWalk(state);
  updateSculpture(); probabilityMap(); updateLabels();
  updateLesson(state, result, drawStudy);
}

function schedule(physics) {
  needsPhysics ||= physics;
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; const p = needsPhysics; needsPhysics = false; recompute(p); });
}

// Small isometric previews use the same relief data as the main WebGL mesh.
function drawStudy(canvas, preset) {
  const ctx = canvas.getContext('2d'), w = 520, h = 280;
  canvas.width = w; canvas.height = h;
  const field = reliefField(simulateWalk(preset), preset.smoothing);
  const shape = buildSculpture(field, { form: preset.form, height: preset.height, resolution: 32 });
  const colors = { porcelain: [215, 213, 192], jade: [102, 162, 141], copper: [198, 127, 86] };
  const color = colors[preset.material];
  const points = shape.vertices.map(([x, y, z]) => {
    const rx = x * 0.8 - z * 0.6, rz = x * 0.6 + z * 0.8;
    return [rx, rz * 0.48 - y * 0.88, rz * 0.88 + y * 0.48];
  });
  const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
  const minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
  const scale = Math.min((w - 70) / (maxX - minX), (h - 36) / (maxY - minY));
  const project = p => [(p[0] - (minX + maxX) / 2) * scale + w / 2, (p[1] - (minY + maxY) / 2) * scale + h / 2];
  const gradient = ctx.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, 260);
  gradient.addColorStop(0, '#2d3d3c'); gradient.addColorStop(1, '#192426');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
  const faces = shape.triangles.slice().sort((a, b) => a.reduce((sum, i) => sum + points[i][2], 0) - b.reduce((sum, i) => sum + points[i][2], 0));
  for (const face of faces) {
    const [a, b, c] = face.map(i => shape.vertices[i]);
    const u = b.map((v, i) => v - a[i]), v = c.map((v, i) => v - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    // Cull back faces before depth sorting/rendering. Otherwise the broad
    // bottom fan can paint over the surface in these small 2D previews.
    if (normal[0] * 0.528 + normal[1] * 0.48 + normal[2] * 0.704 <= 0) continue;
    const length = Math.hypot(...normal) || 1;
    const shade = Math.max(0.28, Math.min(1.12, 0.55 + (-normal[0] * 0.35 + normal[1] * 0.75 + normal[2] * 0.4) / length * 0.6));
    ctx.fillStyle = `rgb(${color.map(v => Math.round(Math.min(255, v * shade))).join(',')})`;
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.5;
    ctx.beginPath(); face.map(i => project(points[i])).forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function initPresets() {
  $('study-select').innerHTML = '<option value="custom" disabled>Your study</option>';
  for (const preset of PRESETS) {
    const option = document.createElement('option'); option.value = preset.id; option.textContent = `${preset.name} · ${preset.form}`; $('study-select').append(option);
    const button = document.createElement('button'); button.className = 'preset'; button.dataset.preset = preset.id;
    button.setAttribute('aria-label', `${preset.name} preset: ${preset.subtitle}`);
    button.innerHTML = `<canvas aria-hidden="true"></canvas><div class="preset-info"><div><strong>${preset.name}</strong><small>${preset.steps} steps · ${preset.sources} ${preset.sources === 1 ? 'origin' : 'origins'}</small></div><span>${preset.form.toUpperCase()}</span></div>`;
    button.addEventListener('click', () => choosePreset(preset));
    $('presets').append(button); drawStudy(button.querySelector('canvas'), preset);
  }
}

function stopEvolution() {
  clearInterval(evolutionTimer); evolutionTimer = undefined;
  $('evolve').textContent = 'Watch it grow'; $('evolve').setAttribute('aria-pressed', false);
}
function choosePreset(preset) { stopEvolution(); Object.assign(state, preset, { classical: false }); recompute(); }
function customStudy() { Object.assign(state, { id: 'custom', name: 'Your study', subtitle: 'A form found between possibilities' }); }
function showStudio() { viewport.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); }

function toast(message) { $('toast').textContent = message; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200); }
function download(data, type, extension) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `quantum-wave-${state.id}-${state.form}-${state.classical ? 'classical' : 'quantum'}.${extension}`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function setView(next) {
  view = next;
  canvas.hidden = view !== 'sculpture'; $('probability').hidden = view !== 'probability';
  $('view-sculpture').setAttribute('aria-pressed', view === 'sculpture'); $('view-probability').setAttribute('aria-pressed', view === 'probability');
  $('view-hint').textContent = view === 'sculpture' ? 'Drag to explore · Scroll to zoom' : 'Raw sites · √ brightness scale';
  needsRender = true;
}

try { initScene(); } catch (error) {
  renderer?.dispose(); renderer = undefined;
  $('render-error').hidden = false;
  $('render-error').textContent = '3D is unavailable in this browser. The probability map and STL export still work.';
  $('view-sculpture').disabled = true; $('rotate').disabled = true; $('reset-view').disabled = true;
  setView('probability'); console.warn(error);
}
initPresets(); recompute(); $('loading').hidden = true;

for (const key of ['steps', 'angle', 'phase', 'lens', 'sourcePhase', 'height', 'smoothing']) $(key).addEventListener('input', () => {
  stopEvolution();
  state[key] = Number($(key).value);
  const physics = !['height', 'smoothing'].includes(key);
  if (physics) customStudy();
  // Update the number immediately; expensive work coalesces to one frame.
  updateLabels(); schedule(physics);
});
$('quantum').addEventListener('click', () => { stopEvolution(); state.classical = false; recompute(); });
$('classical').addEventListener('click', () => { stopEvolution(); state.classical = true; recompute(); });
$('study-select').addEventListener('change', () => choosePreset(PRESETS.find(p => p.id === $('study-select').value)));
for (const [id, sources] of [['one-source', 1], ['two-sources', 2]]) $(id).addEventListener('click', () => { stopEvolution(); state.sources = sources; customStudy(); recompute(); });
for (const form of ['relief', 'vessel']) $(`form-${form}`).addEventListener('click', () => { stopEvolution(); state.form = form; recompute(false); });
$('evolve').addEventListener('click', () => {
  if (evolutionTimer) { stopEvolution(); return; }
  evolutionLimit = state.steps || 24; state.steps = 0; customStudy(); recompute();
  $('evolve').textContent = 'Pause growth'; $('evolve').setAttribute('aria-pressed', true);
  evolutionTimer = setInterval(() => { state.steps++; recompute(); if (state.steps >= evolutionLimit) stopEvolution(); }, 400);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopEvolution(); });
$('discover').addEventListener('click', () => {
  stopEvolution(); variationCount++;
  // These are classical recipe choices. The simulator itself is deterministic.
  const random = new Uint32Array(5); crypto.getRandomValues(random);
  Object.assign(state, { id: 'custom', name: `Discovery ${variationCount}`, subtitle: 'A new recipe for the same quantum rules', classical: false, sources: 2,
    steps: 14 + random[0] % 11, angle: 25 + random[1] % 41, sourcePhase: (random[2] % 73) * 5, lens: (random[3] % 31) * 0.05, phase: (random[4] % 73) * 5, smoothing: 0.6 });
  recompute();
});
$('try-origins').addEventListener('click', () => { choosePreset(PRESETS.find(p => p.id === 'duet')); showStudio(); toast('Try the “Between the origins” slider in Shape the wave'); });
$('try-classical').addEventListener('click', () => { stopEvolution(); state.classical = true; recompute(); showStudio(); });
document.querySelectorAll('[data-material]').forEach(button => button.addEventListener('click', () => {
  state.material = button.dataset.material;
  if (sculpture) { sculpture.material.setValues(finishes[state.material]); needsRender = true; }
  updateLabels();
}));
$('rotate').addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  $('rotate').setAttribute('aria-pressed', controls.autoRotate);
  $('rotate').setAttribute('aria-label', `${controls.autoRotate ? 'Stop' : 'Start'} automatic rotation`);
});
$('reset-view').addEventListener('click', () => {
  camera.position.set(205, 190, 245).multiplyScalar(camera.aspect < 1 ? 1.22 : 1);
  controls.target.set(0, state.form === 'vessel' ? 55 : 8, 0); controls.update(); needsRender = true;
});
$('view-sculpture').addEventListener('click', () => setView('sculpture'));
$('view-probability').addEventListener('click', () => setView('probability'));
$('export-stl').addEventListener('click', () => {
  stopEvolution();
  if (scheduled) { recompute(needsPhysics); needsPhysics = false; }
  download(binarySTL(mesh), 'model/stl', 'stl'); toast('STL saved · millimeters · flat base down');
});
$('export-json').addEventListener('click', () => {
  stopEvolution();
  if (scheduled) { recompute(needsPhysics); needsPhysics = false; }
  download(JSON.stringify(experimentData(state, result), null, 2), 'application/json', 'json');
  toast('Experiment saved · parameters and raw probabilities');
});
$('export-png').addEventListener('click', () => {
  stopEvolution();
  if (scheduled) { recompute(needsPhysics); needsPhysics = false; }
  if (renderer && view === 'sculpture') renderer.render(scene, camera);
  const target = view === 'sculpture' ? canvas : $('probability');
  target.toBlob(blob => { if (blob) { download(blob, 'image/png', 'png'); toast('Image saved'); } else toast('Image export unavailable'); }, 'image/png');
});
