// Optional batch export of the same completed solids offered by the offline player.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {blueprint} from './shape.mjs';
import {replayData} from './data.mjs';
import {printFile} from './print.mjs';
const read=async name=>JSON.parse(await readFile(new URL('../hardware/'+name+'.json',import.meta.url)));
const [catalog,archive]=await Promise.all(['runs','replays'].map(read));
const runs=replayData({runs:catalog.runs.filter(r=>archive.recordings[r.job_id])},archive);
const dir=process.argv[2];
if(!dir)throw Error('Specify an output directory for STL files');
await mkdir(dir,{recursive:true});
for(const run of [null,...runs]){
  const shape=blueprint(runs[0].weights,run?.groups??[]);
  const {stl,size}=printFile(shape);
  const name='ghost-reef-'+(run?'ibm-'+run.number:'ideal')+'-180mm.stl';
  await writeFile(join(dir,name),new Uint8Array(stl));
  console.log(name, size, (stl.byteLength-84)/50, 'triangles');
}
