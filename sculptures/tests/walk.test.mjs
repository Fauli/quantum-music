import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulateWalk, PRESETS, reliefField } from '../walk.mjs';

const near = (a, b, tolerance = 1e-12) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const distance = (a, b) => a.reduce((sum, p, i) => sum + Math.abs(p - b[i]), 0) / 2;

test('zero steps is a point at the origin, and one balanced step has four equally probable outcomes', () => {
  const initial = simulateWalk({ size: 8, steps: 0 });
  near(initial.probabilities[4 * 8 + 4], 1);
  const first = simulateWalk({ size: 8, steps: 1 });
  for (const x of [3, 5]) for (const y of [3, 5]) near(first.probabilities[y * 8 + x], 0.25);
  near(first.entropy, 2);
});

test('coherent and dephased walks conserve probability for presets and extreme controls', () => {
  for (const p of [...PRESETS, { steps: 24, angle: 15, phase: 360, lens: 2 }, { steps: 24, angle: 75, phase: 5, lens: 2 }]) for (const classical of [true, false]) {
    const r = simulateWalk({ ...p, classical });
    near(r.mass, 1);
    assert.ok(r.probabilities.every(v => Number.isFinite(v) && v >= 0));
  }
});

test('balanced phase-symmetric walk is symmetric under position inversion', () => {
  const r = simulateWalk({ size: 64, steps: 16, phase: 90 });
  for (let y = 0; y < r.size; y++) for (let x = 0; x < r.size; x++) near(r.probabilities[y * r.size + x], r.probabilities[((r.size - y) % r.size) * r.size + (r.size - x) % r.size]);
});

test('phase and lens affect coherent interference but not the classical baseline', () => {
  const a = simulateWalk({ phase: 0 }), b = simulateWalk({ phase: 90 }), c = simulateWalk({ phase: 90, lens: 1.4 });
  assert.ok(distance(a.probabilities, b.probabilities) > 0.1);
  assert.ok(distance(b.probabilities, c.probabilities) > 0.1);
  const ca = simulateWalk({ classical: true, phase: 0, lens: 0 });
  const cb = simulateWalk({ classical: true, phase: 180, lens: 2 });
  near(distance(ca.probabilities, cb.probabilities), 0);
  assert.ok(distance(b.probabilities, ca.probabilities) > 0.3);
});

test('display mapping preserves raw probabilities and produces finite bounded heights', () => {
  const r = simulateWalk(), before = r.probabilities.slice();
  for (const smoothing of [0, 0.3, 1.2, 2.4]) {
    const field = reliefField(r, smoothing);
    assert.equal(field.size, 32);
    assert.ok(field.values.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    near(Math.max(...field.values), 1);
  }
  assert.deepEqual(r.probabilities, before);
});

test('position probabilities match independent Qiskit gate-circuit fixtures', () => {
  const fixtures = JSON.parse(readFileSync(new URL('./qiskit-reference.json', import.meta.url)));
  for (const fixture of fixtures.cases) {
    const actual = simulateWalk(fixture.parameters);
    assert.equal(actual.probabilities.length, fixture.probabilities.length);
    fixture.probabilities.forEach((p, i) => near(actual.probabilities[i], p));
  }
});

test('invalid grid and control values fail explicitly', () => {
  for (const options of [{ size: 63 }, { size: 256 }, { steps: -1 }, { steps: 2.5 }, { angle: NaN }, { lens: Infinity }]) assert.throws(() => simulateWalk(options));
});

test('two origins are normalized, phase-sensitive, and distinct from an incoherent mixture', () => {
  const initial = simulateWalk({ steps: 0, sources: 2, sourcePhase: 180 });
  near(initial.probabilities[32 * 64 + 28], 0.5);
  near(initial.probabilities[32 * 64 + 36], 0.5);
  const a = simulateWalk({ sources: 2, sourcePhase: 0, steps: 20 });
  const b = simulateWalk({ sources: 2, sourcePhase: 180, steps: 20 });
  near(a.mass, 1); near(b.mass, 1);
  assert.ok(distance(a.probabilities, b.probabilities) > 0.1);
  const c = simulateWalk({ sources: 2, sourcePhase: 0, classical: true });
  const d = simulateWalk({ sources: 2, sourcePhase: 180, classical: true });
  near(distance(c.probabilities, d.probabilities), 0);
});
