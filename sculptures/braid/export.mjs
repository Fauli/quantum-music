// Offline edition. The same solid() and shot streams drive the browser.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verify,score,codes} from './score.mjs';
import {solid} from './print.mjs';

const dir=process.argv[2];
if(!dir)throw Error('Specify an output directory');
const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const [player,json]=await Promise.all([read('ghost-reef.html'),read('hardware/braid.json')]);
const record=JSON.parse(json);
verify(record,bits=>createHash('sha256').update(bits).digest('hex'));
if(!codes.every(c=>player.includes(record.recordings[c].bits)))throw Error('Rebuild the offline studio before exporting.');
await mkdir(join(dir,'STL'),{recursive:true});
const home=player.replace('data-entry="reef"','data-entry="braid"').replace('<title>Ghost Reef','<title>Singing Braid');
await writeFile(join(dir,'Singing Braid.html'),home);
await writeFile(join(dir,'IBM recordings.json'),json);
const lines=['braid,code,ideal,zeros,ones,gold_beads,job_id'];
for(const [i,c] of codes.entries()){
  const s=score(record,c),n=String(i+1).padStart(2,'0');
  const {stl}=solid(s);
  await writeFile(join(dir,'STL','Braid-'+n+'-'+c+'-180mm.stl'),new Uint8Array(stl));
  lines.push([n,c,s.ideal,s.zeros,s.ones,s.beads.length,record.job_id].join(','));
}
await writeFile(join(dir,'Variations.csv'),lines.join('\n')+'\n');
await writeFile(join(dir,'Read me.txt'),`Open Singing Braid.html in a browser. Choose a braid, then press Play both.
The second performance flips the third crossing. Scroll down to see why.

The STL folder contains all 16 IBM shapes. The number matches the player.
The four digits say whether the higher strand goes over (0) or under (1).
The first crossing is nearest the base. Gold beads become raised bumps.
Import in millimetres, 180 mm high, with the flat circular foot on the bed.
Enable supports, especially under the first outward curves. Inspect the
sliced layers and allow room to remove supports between the strands.
The models have passed digital mesh checks. No physical print was tested.

The JSON contains the ordered measurements from IBM job ${record.job_id}.
The studio replays these locally without submitting anything to IBM.
`);
