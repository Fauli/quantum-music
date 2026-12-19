import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, simulateWalk, reliefField } from '../walk.mjs';
import { buildSculpture, binarySTL } from '../mesh.mjs';
import { experimentData } from '../experiment.mjs';

test('saved recipes reproduce probabilities and both types of geometry', () => {
  for (const p of PRESETS) for (const classical of [false, true]) {
    const state = { ...p, classical }, result = simulateWalk(state);
    const saved = JSON.parse(JSON.stringify(experimentData(state, result)));
    const restored = simulateWalk(saved.parameters);
    assert.deepEqual(Array.from(restored.probabilities), saved.probabilities);
    assert.equal(saved.mapping.form, p.form);
    assert.equal(saved.source, 'local-exact-simulation');
    assert.equal(saved.hardwareJob, null);
    assert.equal(saved.initialPositions.length, p.sources);
    const mesh = r => buildSculpture(reliefField(r, p.smoothing), { form: p.form, height: p.height, resolution: 24 });
    assert.deepEqual(new Uint8Array(binarySTL(mesh(result))), new Uint8Array(binarySTL(mesh(restored))));
  }
});
