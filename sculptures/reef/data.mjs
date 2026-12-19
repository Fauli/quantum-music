import { comparisonCollection } from '../comparison-data.mjs';
import { simulateWalk } from '../walk.mjs';

// Compact storage preserves the returned order. A histogram alone cannot do this.
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUV';
export const ghostCodes = [0,2,4,6,25,27,29,31];
export const pitches = [50,57,62,65,69,72,76,81];
export const notes = ['D3','A3','D4','F4','A4','C5','E5','A5'];
export const duration = 32;
export const bits = code => code.toString(2).padStart(5, '0');

export function decode(code) {
  const x = 2 * ((code >> 1) & 3) + 1, y = 2 * (code >> 3) + 1, coin = code & 1;
  // From row 4, ending at 1 requires three negative Y moves. Ending at 7
  // requires three positive ones. The circuit leaves the last Y coin intact.
  const ghost = (y === 1 && coin === 0) || (y === 7 && coin === 1);
  return { x, y, coin, ghost, voice: ghost ? ghostCodes.indexOf(code) : -1 };
}

export function packOrder(run, strings) {
  if (!Array.isArray(strings) || strings.length !== run.shots) throw Error('Missing original shot sequence for ' + run.job_id);
  return strings.map(s => {
    if (typeof s!=='string'||!/^[01]{5}$/.test(s)) throw Error('Invalid five-bit result');
    return alphabet[parseInt(s, 2)];
  }).join('');
}

export function replayData(catalog, archive) {
  if (archive.schema !== 'ghost-reef-shots/v1') throw Error('Unknown recording format');
  const { runs } = comparisonCollection(catalog.runs);
  const recipe = runs[0].data.recipe;
  const ideal = simulateWalk(recipe).probabilities;
  if (recipe.size !== 8 || recipe.steps !== 3 || recipe.sources !== 2 || recipe.angle!==42 ||
      recipe.phase!==90 || recipe.sourcePhase!==180 || recipe.lens!==0 || recipe.classical ||
      ideal.some((p,i) => Math.abs(p - runs[0].data.ideal_probabilities[i]) > 1e-12)) {
    throw Error('This edition requires the original three-step Duet walk.');
  }
  const weights = Array.from(ideal).filter((p,i) => (i & 1) && (i & 8));
  return runs.map(({data}, index) => {
    const {job_id, encoding, shots} = data, entry = archive.recordings[job_id];
    if (shots !== 8192 || data.physical_qubits !== 5 || encoding.x !== 1 || encoding.y !== 1 ||
        encoding.compressed_bits_per_axis !== 2) throw Error('Unexpected shot count or bit layout');
    if (typeof entry?.order !== 'string' || entry.order.length !== shots) throw Error('No complete shot order for ' + job_id);
    const counts = Array(32).fill(0), events = [], groups = ghostCodes.map(()=>[]);
    const codes = Uint8Array.from(entry.order, (c,i) => {
      const code = alphabet.indexOf(c);
      if (code < 0) throw Error('Invalid shot code');
      counts[code]++;
      const {voice} = decode(code);
      if (voice >= 0) {
        const event = { index: events.length, shot: i + 1, code, voice, time: i * duration / shots };
        events.push(event);
        groups[voice].push(event);
      }
      return code;
    });
    if (counts.some((n,i) => n !== (data.raw_counts[bits(i)] ?? 0))) throw Error('Replay order disagrees with IBM counts');
    return { data, weights, codes, events, groups, digest: entry.sha256, number: index + 1 };
  });
}

export function eventCount(events, seconds) {
  let l = 0, r = events.length;
  while(l < r) {
    const m = (l+r) >> 1;
    if (events[m].time <= seconds) l = m + 1;
    else r = m;
  }
  return l;
}

export function shotEvidence(run, shot) {
  if (!Number.isInteger(shot) || shot < 1 || shot > run.codes.length) throw RangeError('Shot out of bounds');
  const code = run.codes[shot-1];
  return {shot, bits: bits(code), ...decode(code), time:(shot-1)*duration/run.codes.length};
}
