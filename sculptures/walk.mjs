/** Exact alternate-axis, coined quantum walk on a periodic square lattice.
 * One coin qubit + two log2(size)-qubit position registers.
 * No sampling, hidden randomness, hardware access, or procedural noise.
 */
export const PRESETS = [
  { id: 'bloom', name: 'Bloom', subtitle: 'A balanced interference field', steps: 16, angle: 45, phase: 90, lens: 0, material: 'porcelain' },
  { id: 'rift', name: 'Rift', subtitle: 'Two ridges, one shared origin', steps: 20, angle: 28, phase: 0, lens: 0, material: 'jade' },
  { id: 'echo', name: 'Echo', subtitle: 'Waves folded back toward the center', steps: 22, angle: 45, phase: 90, lens: 1.4, material: 'copper' },
  { id: 'petal', name: 'Petal', subtitle: 'A softer, asymmetric study', steps: 14, angle: 62, phase: 135, lens: 0.4, material: 'porcelain' },
  { id: 'duet', name: 'Duet', subtitle: 'Two origins. One rippling vessel.', steps: 20, angle: 42, phase: 90, lens: 0, sources: 2, sourcePhase: 180, form: 'vessel', height: 36, smoothing: 0.6, material: 'jade' },
  { id: 'lantern', name: 'Lantern', subtitle: 'A folded field, cast in copper', steps: 24, angle: 55, phase: 90, lens: 0.7, sources: 2, sourcePhase: 0, form: 'vessel', height: 30, smoothing: 0.7, material: 'copper' },
].map(p => ({ sources: 1, sourcePhase: 0, form: 'relief', height: 32, smoothing: 1.2, ...p }));

export function simulateWalk({ size = 64, steps = 16, angle = 45, phase = 90, lens = 0, sources = 1, sourcePhase = 0, classical = false } = {}) {
  if (!Number.isInteger(size) || size < 4 || size > 128 || (size & (size - 1))) throw new RangeError('size must be a power of two from 4 to 128');
  if (!Number.isInteger(steps) || steps < 0 || steps > 64) throw new RangeError('steps must be an integer from 0 to 64');
  for (const v of [angle, phase, lens, sourcePhase]) if (!Number.isFinite(v)) throw new TypeError('walk parameters must be finite');
  if (![1, 2].includes(sources)) throw new RangeError('sources must be 1 or 2');
  const count = size * size, center = size >> 1;
  // Each position holds [coin0 real, coin0 imaginary, coin1 real, coin1 imaginary].
  let state = new Float64Array(count * 4), scratch = new Float64Array(count * 4);
  const theta = angle * Math.PI / 180, phi = phase * Math.PI / 180;
  const c = Math.cos(theta), s = Math.sin(theta);
  // Two origins describe ONE walker in a coherent spatial superposition,
  // not two independent particles. The dephased baseline is a 50/50 mixture.
  const offset = Math.min(4, size / 4);
  const origins = sources === 1 ? [center] : [center - offset, center + offset];
  origins.forEach((x, index) => {
    const origin = (center * size + x) * 4;
    const a = index * sourcePhase * Math.PI / 180, weight = 1 / Math.sqrt(2 * sources);
    if (classical) { state[origin] = 1 / (2 * sources); state[origin + 2] = 1 / (2 * sources); }
    else {
      state[origin] = Math.cos(a) * weight; state[origin + 1] = Math.sin(a) * weight;
      state[origin + 2] = Math.cos(a + phi) * weight; state[origin + 3] = Math.sin(a + phi) * weight;
    }
  });

  function coinAndShift(axis) {
    scratch.fill(0);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const plus = axis === 0 ? y * size + (x + 1) % size : ((y + 1) % size) * size + x;
      const minus = axis === 0 ? y * size + (x + size - 1) % size : ((y + size - 1) % size) * size + x;
      if (classical) {
        scratch[plus * 4] = c * c * state[i] + s * s * state[i + 2];
        scratch[minus * 4 + 2] = s * s * state[i] + c * c * state[i + 2];
      } else {
        // C(theta) = [[cos(theta), sin(theta)], [sin(theta), -cos(theta)]].
        scratch[plus * 4] = c * state[i] + s * state[i + 2];
        scratch[plus * 4 + 1] = c * state[i + 1] + s * state[i + 3];
        scratch[minus * 4 + 2] = s * state[i] - c * state[i + 2];
        scratch[minus * 4 + 3] = s * state[i + 1] - c * state[i + 3];
      }
    }
    [state, scratch] = [scratch, state];
  }
  for (let t = 0; t < steps; t++) {
    coinAndShift(0); coinAndShift(1);
    // A diagonal position phase (a synthetic quadratic potential), applied
    // after every complete x/y step. It is unitary and changes later interference.
    if (lens !== 0 && !classical) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const a = lens * ((x - center) ** 2 + (y - center) ** 2) / 64;
      const re = Math.cos(a), im = Math.sin(a), i = (y * size + x) * 4;
      for (const k of [0, 2]) {
        const r = state[i + k], j = state[i + k + 1];
        state[i + k] = r * re - j * im; state[i + k + 1] = r * im + j * re;
      }
    }
  }
  const probabilities = new Float64Array(count);
  let mass = 0, entropy = 0, peak = 0;
  for (let p = 0; p < count; p++) {
    const i = p * 4;
    const value = classical ? state[i] + state[i + 2] : state[i] ** 2 + state[i + 1] ** 2 + state[i + 2] ** 2 + state[i + 3] ** 2;
    probabilities[p] = value; mass += value; peak = Math.max(peak, value);
    if (value > 0) entropy -= value * Math.log2(value);
  }
  return { size, probabilities, mass, entropy, peak, qubits: 2 * Math.log2(size) + 1 };
}

/** Bin 2x2 sites to remove empty parity cells, then apply a display-only blur.
 * These heights are an artistic mapping; raw probabilities remain untouched.
 */
export function reliefField(result, smoothing = 1.2, { referencePeak } = {}) {
  if (!Number.isFinite(smoothing) || smoothing < 0 || smoothing > 4) throw new RangeError('smoothing must be between 0 and 4');
  const n = result.size / 2, field = new Float64Array(n * n);
  for (let y = 0; y < result.size; y++) for (let x = 0; x < result.size; x++) field[(y >> 1) * n + (x >> 1)] += result.probabilities[y * result.size + x];
  if (smoothing > 0) {
    const radius = Math.ceil(smoothing * 3);
    const weights = Array.from({length: 2 * radius + 1}, (_, i) => Math.exp(-0.5 * ((i - radius) / smoothing) ** 2));
    const sum = weights.reduce((a, b) => a + b, 0);
    weights.forEach((v, i) => weights[i] = v / sum);
    const temp = new Float64Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = -radius; k <= radius; k++) temp[y * n + x] += field[y * n + Math.min(n - 1, Math.max(0, x + k))] * weights[k + radius];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      field[y * n + x] = 0;
      for (let k = -radius; k <= radius; k++) field[y * n + x] += temp[Math.min(n - 1, Math.max(0, y + k)) * n + x] * weights[k + radius];
    }
  }
  const max = Math.max(...field);
  if (referencePeak !== undefined && (!Number.isFinite(referencePeak) || referencePeak <= 0)) throw new RangeError('referencePeak must be positive');
  const denominator = referencePeak ?? max;
  for (let i = 0; i < field.length; i++) field[i] = denominator > 0 ? Math.sqrt(field[i] / denominator) : 0;
  return { size: n, values: field, peak: max, normalizationPeak: denominator };
}

export function sampleField(field, u, v) {
  const n = field.size, px = Math.max(0, Math.min(1, u)) * (n - 1), py = Math.max(0, Math.min(1, v)) * (n - 1);
  const x = Math.floor(px), y = Math.floor(py), nx = Math.min(x + 1, n - 1), ny = Math.min(y + 1, n - 1), a = px - x, b = py - y;
  return (1 - b) * ((1 - a) * field.values[y * n + x] + a * field.values[y * n + nx]) + b * ((1 - a) * field.values[ny * n + x] + a * field.values[ny * n + nx]);
}
