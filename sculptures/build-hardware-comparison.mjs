import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { comparisonCollection } from './comparison-data.mjs';
import { buildSculpture, binarySTL } from './mesh.mjs';
import { experimentData } from './experiment.mjs';
import { retainOrders } from './reef/recordings.mjs';

if (!process.argv[2]) throw new Error('Pass one or more saved comparison.json paths. This command never submits hardware jobs.');
const out = new URL('./hardware/', import.meta.url);
await mkdir(out, { recursive: true });
let existing;
try { existing = JSON.parse(await readFile(new URL('runs.json', out), 'utf8')).runs; }
catch (error) { if (error.code !== 'ENOENT') throw error; existing = [JSON.parse(await readFile(new URL('duet-comparison.json', out), 'utf8'))]; }
const byId = new Map(existing.map(run => [run.job_id, run]));
const incoming = [];
for (const path of process.argv.slice(2)) {
  const run = JSON.parse(await readFile(path, 'utf8'));
  incoming.push(run);
  const { raw_bitstrings, ...data } = run;
  byId.set(data.job_id, data);
}
const runs = [...byId.values()].sort((a, b) => a.collected_at.localeCompare(b.collected_at));
const collection = comparisonCollection(runs);
await retainOrders(runs, incoming);
for (const { data, results, fields } of collection.runs) {
  const dir = new URL(`runs/${data.job_id}/`, out);
  await mkdir(dir, { recursive: true });
  data.shared_height_reference_peak = collection.referencePeak;
  await writeFile(new URL('comparison.json', dir), JSON.stringify(data, null, 2) + '\n');
  for (const key of ['ideal', 'sampled', 'hardware']) {
    const mesh = buildSculpture(fields[key], { form: data.recipe.form, height: data.recipe.height });
    await writeFile(new URL(`duet-${key}.stl`, dir), new Uint8Array(binarySTL(mesh)));
    const experiment = experimentData(data.recipe, results[key]);
    experiment.source = { ideal: 'local-exact-simulation', sampled: 'local-finite-shot-simulation', hardware: 'ibm-quantum-hardware' }[key];
    experiment.hardwareJob = key === 'hardware' ? { id: data.job_id, backend: data.backend, shots: data.shots } : null;
    experiment.physicalQubits = key === 'hardware' ? data.physical_qubits : null;
    experiment.shots = key === 'ideal' ? null : data.shots;
    experiment.mapping.sharedHeightReferencePeak = collection.referencePeak;
    experiment.mapping.heightTransform = 'sqrt(smoothed p / sharedHeightReferencePeak)';
    experiment.mapping.normalization = 'Shared across every recorded run, exact prediction, and finite-shot reference';
    await writeFile(new URL(`duet-${key}.json`, dir), JSON.stringify(experiment, null, 2) + '\n');
  }
  console.log(`${data.job_id}: preserved counts and exported all three sculptures.`);
}
await writeFile(new URL('runs.json', out), JSON.stringify({ schema: 'quantum-wave-hardware-runs/v1', runs,
  shared_height_reference_peak: collection.referencePeak, shared_probability_peak: collection.probabilityPeak }, null, 2) + '\n');
await import('./build-comparison-viewer.mjs');
await import('./reef/build.mjs');
