import { mkdir, writeFile } from 'node:fs/promises';
import { PRESETS, simulateWalk, reliefField } from './walk.mjs';
import { buildSculpture, binarySTL } from './mesh.mjs';
import { experimentData } from './experiment.mjs';

const directory = new URL('./examples/', import.meta.url);
await mkdir(directory, { recursive: true });
for (const preset of PRESETS) {
  const result = simulateWalk(preset);
  const mesh = buildSculpture(reliefField(result, preset.smoothing), { height: preset.height, form: preset.form });
  await writeFile(new URL(`${preset.id}.stl`, directory), new Uint8Array(binarySTL(mesh)));
  await writeFile(new URL(`${preset.id}.json`, directory), JSON.stringify(experimentData({ ...preset, classical: false }, result), null, 2) + '\n');
  console.log(`${preset.name}: ${mesh.triangles.length} triangles, mass ${result.mass.toFixed(12)}`);
}
