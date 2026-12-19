// Package a standalone, Twins-first studio and three models for a slicer.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {printFile} from '../reef/print.mjs';
import {experiment} from './data.mjs';
import {printShape} from './shape.mjs';

const dir=process.argv[2];
if(!dir)throw Error('Specify an output directory');
const source=await readFile(new URL('../ghost-reef.html',import.meta.url),'utf8');
const record=JSON.parse(await readFile(new URL('../hardware/twins.json',import.meta.url)));
for(const entry of Object.values(record.recordings)){
  if(!source.includes(entry.order)||createHash('sha256').update(entry.order).digest('hex')!==entry.sha256)
    throw Error('Rebuild the studio with the verified recordings before exporting');
}
await mkdir(dir,{recursive:true});
const html=source.replace('data-entry="reef"','data-entry="twins"').replace('<title>Ghost Reef','<title>Entangled Twins');
await writeFile(join(dir,'entangled-twins.html'),html);
for(const mode of ['twins','independent','shuffle']){
  const data=experiment(record,mode);
  const {stl,size}=printFile(printShape(data));
  const name='entangled-twins-'+({twins:'linked',independent:'independent',shuffle:'shuffle-1'})[mode]+'-180mm.stl';
  await writeFile(join(dir,name),new Uint8Array(stl));
  console.log(name,data.matches.length,'matches', size, (stl.byteLength-84)/50,'triangles');
}
