import { sampleField } from './walk.mjs';

/** Closed, indexed, outward-wound heightfield solid. Units: millimeters.
 * Preview axes: x = position x, y = height, z = position y.
 */
export function buildRelief(field, { resolution = 96, width = 160, height = 32, base = 3 } = {}) {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 256) throw new RangeError('resolution must be 2–256');
  if (![width, height, base].every(v => Number.isFinite(v) && v > 0)) throw new RangeError('dimensions must be positive');
  const vertices = [], triangles = [], n = resolution + 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / resolution, v = j / resolution;
    // Fade only the perimeter for a clean, continuous base edge.
    const edge = Math.min(u, 1 - u, v, 1 - v) / 0.055;
    const t = Math.max(0, Math.min(1, edge)), fade = t * t * (3 - 2 * t);
    vertices.push([(u - 0.5) * width, base + height * sampleField(field, u, v) * fade, (v - 0.5) * width]);
  }
  for (let j = 0; j < resolution; j++) for (let i = 0; i < resolution; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    triangles.push([a, c, b], [b, c, d]);
  }
  // Counterclockwise seen from above. Shared boundary vertices ensure manifold edges.
  const ring = [];
  for (let i = 0; i < resolution; i++) ring.push(i);
  for (let j = 0; j < resolution; j++) ring.push(j * n + resolution);
  for (let i = resolution; i > 0; i--) ring.push(resolution * n + i);
  for (let j = resolution; j > 0; j--) ring.push(j * n);
  const bottom = ring.map(top => { const [x, , z] = vertices[top]; vertices.push([x, 0, z]); return vertices.length - 1; });
  const center = vertices.length; vertices.push([0, 0, 0]);
  for (let i = 0; i < ring.length; i++) {
    const k = (i + 1) % ring.length;
    triangles.push([ring[i], ring[k], bottom[i]], [ring[k], bottom[k], bottom[i]], [center, bottom[i], bottom[k]]);
  }
  return { vertices, triangles, width, height, base };
}

export function binarySTL(mesh) {
  const buffer = new ArrayBuffer(84 + mesh.triangles.length * 50), view = new DataView(buffer);
  const label = mesh.form === 'braid' ? 'Singing Braid' : mesh.form === 'reef' ? 'Ghost Reef' : mesh.form === 'coral' ? 'procedural coral' : 'simulated walk';
  const header = new TextEncoder().encode('Quantum Wave Studio | ' + label + ' | mm | Z up');
  new Uint8Array(buffer).set(header); view.setUint32(80, mesh.triangles.length, true);
  let offset = 84;
  const zUp = ([x, y, z]) => [x, -z, y]; // Right-handed rotation, not a reflection.
  for (const triangle of mesh.triangles) {
    const [a, b, c] = triangle.map(i => zUp(mesh.vertices[i]));
    const u = b.map((v, i) => v - a[i]), v = c.map((value, i) => value - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal) || 1;
    for (const value of [...normal.map(x => x / length), ...a, ...b, ...c]) { view.setFloat32(offset, value, true); offset += 4; }
    view.setUint16(offset, 0, true); offset += 2;
  }
  return buffer;
}

/** Open-top vessel with a closed material shell, a flat base, and a 2.4 mm
 * radial wall. The probability field wraps once around the circumference.
 * X on the probability map becomes angle; Y becomes vessel height.
 */
export function buildVessel(field, { resolution = 96, width = 160, height = 32, base = 3, wall = 2.4 } = {}) {
  if (!Number.isInteger(resolution) || resolution < 8 || resolution > 256) throw new RangeError('resolution must be 8–256');
  if (![width, height, base, wall].every(v => Number.isFinite(v) && v > 0) || wall >= width / 4 || base >= width * 0.75) throw new RangeError('invalid vessel dimensions');
  const vertices = [], triangles = [], n = resolution, tall = width * 0.75, core = width * 0.25;
  const smooth = v => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
  function radius(u, v) {
    // Fade the seam, rim, and foot for a continuous, printable shell.
    const fade = smooth(Math.min(u, 1 - u) / 0.055) * smooth(Math.min(v, 1 - v) / 0.1);
    return core + height * sampleField(field, u, v) * fade;
  }
  // Inner and outer walls share height levels so interpolation cannot make
  // thin walls cross at sharp ridges. The outer surface has one extra foot ring.
  const levels = Array.from({ length: n + 1 }, (_, j) => base + (tall - base) * j / n);
  for (const inner of [false, true]) for (const y of inner ? levels : [0, ...levels]) for (let i = 0; i < n; i++) {
    const u = i / n, r = radius(u, y / tall) - (inner ? wall : 0), theta = u * Math.PI * 2;
    vertices.push([r * Math.cos(theta), y, r * Math.sin(theta)]);
  }
  const inside = n * (n + 2);
  for (let j = 0; j <= n; j++) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = j * n + i, b = j * n + k, c = a + n, d = b + n;
    triangles.push([a, c, b], [b, c, d]);
    if (j < n) triangles.push([a + inside, b + inside, c + inside], [b + inside, d + inside, c + inside]);
  }
  const bottom = vertices.length; vertices.push([0, 0, 0]);
  const floor = vertices.length; vertices.push([0, base, 0]);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = (n + 1) * n + i, b = (n + 1) * n + k;
    const ia = inside + n * n + i, ib = inside + n * n + k;
    triangles.push([a, ia, b], [b, ia, ib]);
    triangles.push([bottom, i, k], [floor, inside + k, inside + i]);
  }
  return { vertices, triangles, width, height, base, wall, vesselHeight: tall };
}

export function buildSculpture(field, options = {}) {
  const form = options.form ?? 'relief';
  if (!['relief', 'vessel'].includes(form)) throw new RangeError('unknown sculpture form');
  return form === 'vessel' ? buildVessel(field, options) : buildRelief(field, options);
}

export function meshDimensions(mesh) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const v of mesh.vertices) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
  return { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] };
}
