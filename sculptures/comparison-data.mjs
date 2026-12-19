import { reliefField } from './walk.mjs';

export function probabilityResult(probabilities, size) {
  if (probabilities.length !== size * size || probabilities.some(p => !Number.isFinite(p) || p < 0)) throw new Error('Invalid comparison probabilities');
  const mass = probabilities.reduce((a, b) => a + b, 0);
  if (Math.abs(mass - 1) > 1e-9) throw new Error('Comparison probabilities must sum to one');
  return {
    size, probabilities: Float64Array.from(probabilities), mass,
    peak: Math.max(...probabilities), qubits: 2 * Math.log2(size) + 1,
    entropy: probabilities.reduce((h, p) => h - (p > 0 ? p * Math.log2(p) : 0), 0)
  };
}

/** A single height denominator for all three versions. No independent rescaling. */
export function comparisonFields(data, options = {}) {
  const size = data.recipe.size, smoothing = data.recipe.smoothing;
  const results = {
    ideal: probabilityResult(data.ideal_probabilities, size),
    hardware: probabilityResult(data.hardware_probabilities, size),
    sampled: probabilityResult(data.sampled_ideal_probabilities, size)
  };
  const referencePeak = options.referencePeak ?? Math.max(...Object.values(results).map(r => reliefField(r, smoothing).peak));
  const fields = Object.fromEntries(Object.entries(results).map(([key, r]) => [key, reliefField(r, smoothing, { referencePeak })]));
  return { results, fields, referencePeak };
}

/** Keep every saved repeat on one scale, including when switching jobs. */
export function comparisonCollection(runs) {
  if (!Array.isArray(runs) || !runs.length) throw new Error('No saved IBM runs are available.');
  const ids = new Set();
  const recipeKeys = ['size', 'steps', 'angle', 'phase', 'lens', 'sources', 'sourcePhase', 'classical', 'height', 'smoothing', 'form'];
  const first = runs[0];
  for (const run of runs) {
    if (run.schema !== 'quantum-wave-hardware-comparison/v1' || !/^[a-z0-9-]+$/i.test(run.job_id ?? '')) throw new Error('Invalid saved IBM run.');
    if (ids.has(run.job_id)) throw new Error('The same IBM job is listed twice.');
    ids.add(run.job_id);
    if (recipeKeys.some(key => run.recipe[key] !== first.recipe[key])) throw new Error('Runs must use the same sculpture recipe for this comparison.');
    if (!Number.isInteger(run.shots) || run.shots <= 0) throw new Error('Invalid shot count.');
    let countTotal = 0;
    const decoded = new Array(run.recipe.size ** 2).fill(0);
    const bits = run.encoding.compressed_bits_per_axis, mask = (1 << bits) - 1;
    for (const [bitstring, count] of Object.entries(run.raw_counts ?? {})) {
      if (!/^[01]+$/.test(bitstring) || bitstring.length !== run.physical_qubits || !Number.isInteger(count) || count < 0) throw new Error('Invalid recorded measurement count.');
      const value = parseInt(bitstring, 2);
      const x = 2 * ((value >> 1) & mask) + run.encoding.x;
      const y = 2 * ((value >> (bits + 1)) & mask) + run.encoding.y;
      decoded[y * run.recipe.size + x] += count;
      countTotal += count;
    }
    if (countTotal !== run.shots || decoded.some((count, i) => Math.abs(count / run.shots - run.hardware_probabilities[i]) > 1e-12)) throw new Error('Saved probabilities do not match the raw IBM counts.');
    if (run.ideal_probabilities.some((p, i) => Math.abs(p - first.ideal_probabilities[i]) > 1e-12)) throw new Error('Runs must share the same ideal prediction.');
    const tv = run.ideal_probabilities.reduce((sum, p, i) => sum + Math.abs(p - run.hardware_probabilities[i]), 0) / 2;
    if (!Number.isFinite(run.total_variation_distance) || Math.abs(tv - run.total_variation_distance) > 1e-12) throw new Error('Saved distance does not match the probabilities.');
  }
  const individual = runs.map(run => comparisonFields(run));
  const referencePeak = Math.max(...individual.map(item => item.referencePeak));
  const probabilityPeak = Math.max(...individual.flatMap(item => Object.values(item.results).map(result => result.peak)));
  return { referencePeak, probabilityPeak, runs: runs.map(data => ({ data, ...comparisonFields(data, { referencePeak }) })) };
}
