import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {packOrder, replayData} from './data.mjs';

const file = new URL('../hardware/replays.json', import.meta.url);
export const hash = str => createHash('sha256').update(str).digest('hex');

// Import only five-bit results. Never copy paths, credentials or provider metadata.
export async function retainOrders(runs, inputs) {
  let archive;
  try { archive = JSON.parse(await readFile(file)); }
  catch(e) {
    if(e.code !== 'ENOENT') throw e;
    archive = {schema:'ghost-reef-shots/v1', recordings:{}};
  }
  for (const run of inputs) {
    // The 32-second score uses exactly 8,192 shots. Other sizes remain
    // available in the comparison without being stretched or truncated.
    if (!run.raw_bitstrings || run.shots!==8192) continue;
    const order = packOrder(run,run.raw_bitstrings);
    const prior = archive.recordings[run.job_id];
    if(prior && prior.order !== order) throw Error('Refusing to replace saved shot order for '+run.job_id);
    archive.recordings[run.job_id] = {order,sha256:hash(order)};
  }
  for (const [id,r] of Object.entries(archive.recordings)) {
    if(hash(r.order)!==r.sha256) throw Error('Shot order checksum failed for '+id);
  }
  // Old summary-only jobs can still be compared, but never invent an order for them.
  const available = runs.filter(r=>archive.recordings[r.job_id]);
  replayData({runs:available}, archive);
  await writeFile(file,JSON.stringify(archive,null,2)+'\n');
}
