import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, simulateWalk, reliefField } from '../walk.mjs';
import { buildRelief, buildVessel, binarySTL, meshDimensions } from '../mesh.mjs';

test('all preset reliefs are closed, consistently wound, nondegenerate solids', () => {
  for (const preset of PRESETS) {
    const mesh = buildRelief(reliefField(simulateWalk(preset)), { resolution: 48 });
    const edges = new Map(); let volume = 0;
    for (const t of mesh.triangles) {
      const [a, b, c] = t.map(i => mesh.vertices[i]);
      const u = b.map((v, i) => v - a[i]), v = c.map((value, i) => value - a[i]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(Math.hypot(...cross) > 1e-9);
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      for (let i = 0; i < 3; i++) {
        const a = t[i], b = t[(i + 1) % 3], key = `${Math.min(a, b)},${Math.max(a, b)}`;
        const edge = edges.get(key) || { count: 0, direction: 0 };
        edge.count++; edge.direction += a < b ? 1 : -1; edges.set(key, edge);
      }
    }
    assert.ok([...edges.values()].every(e => e.count === 2 && e.direction === 0));
    assert.equal(mesh.vertices.length - edges.size + mesh.triangles.length, 2);
    assert.ok(volume > 160 * 160 * 3);
  }
});

test('vessels have a watertight material shell, open cavity, positive volume and separated walls', () => {
  const n = 32, wall = 2.4;
  for (const p of PRESETS.filter(p => p.form === 'vessel')) {
    const m = buildVessel(reliefField(simulateWalk(p), 0.3), { resolution: n, height: 55 });
    const edges = new Map(); let volume = 0;
    for (const triangle of m.triangles) {
      const [a, b, c] = triangle.map(i => m.vertices[i]);
      const u = b.map((v, i) => v - a[i]), v = c.map((v, i) => v - a[i]);
      assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]) > 1e-9);
      volume += (a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])) / 6;
      for (let j = 0; j < 3; j++) {
        const a = triangle[j], b = triangle[(j + 1) % 3], key = `${Math.min(a,b)},${Math.max(a,b)}`;
        const edge = edges.get(key) || [0,0]; edge[0]++; edge[1] += a < b ? 1 : -1; edges.set(key, edge);
      }
    }
    assert.ok([...edges.values()].every(([count, direction]) => count === 2 && direction === 0));
    assert.equal(m.vertices.length - edges.size + m.triangles.length, 2);
    assert.ok(volume > 0);
    assert.equal(meshDimensions(m).y, 120);
    const inside = n * (n + 2);
    for (let j = 0; j <= n; j++) for (let i = 0; i < n; i++) {
      const a = m.vertices[(j + 1) * n + i], b = m.vertices[inside + j * n + i];
      assert.equal(a[1], b[1]);
      assert.ok(Math.abs(Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]) - wall) < 1e-10);
    }
    // The inner floor is above the flat bottom, while the rim remains an annulus.
    assert.deepEqual(m.vertices.at(-1), [0, 3, 0]);
    for (const t of m.triangles) if (t.every(i => m.vertices[i][1] === 120)) {
      assert.ok(t.every(i => Math.hypot(m.vertices[i][0], m.vertices[i][2]) >= 37.59));
    }
  }
});

test('binary STL preserves dimensions in millimeters with Z-up and unit normals', () => {
  const mesh = buildRelief(reliefField(simulateWalk()), { resolution: 32, height: 40 });
  const bytes = binarySTL(mesh), view = new DataView(bytes), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  assert.equal(view.getUint32(80, true), mesh.triangles.length);
  assert.equal(bytes.byteLength, 84 + mesh.triangles.length * 50);
  for (let offset = 84; offset < bytes.byteLength; offset += 50) {
    const normal = [0, 4, 8].map(k => view.getFloat32(offset + k, true));
    assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
      const value = view.getFloat32(offset + 12 + 12 * j + 4 * k, true);
      min[k] = Math.min(min[k], value); max[k] = Math.max(max[k], value);
    }
  }
  assert.deepEqual(min, [-80, -80, 0]);
  assert.equal(max[0], 80); assert.equal(max[1], 80);
  assert.ok(max[2] > 40 && max[2] <= 43);
});
