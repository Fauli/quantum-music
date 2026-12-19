// Produce a self-contained directory for a static host, including subpaths.
// Keep the public files explicit. Never publish the workspace or output tree.
import {copyFile, mkdir, mkdtemp, readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const source=fileURLToPath(new URL('./',import.meta.url));
const dist=join(source,'../dist');
await mkdir(dist,{recursive:true});
const site=await mkdtemp(join(dist,'quantum-'));
async function add(name,target=name){
  const out=join(site,target);
  await mkdir(dirname(out),{recursive:true});
  await copyFile(join(source,name),out);
}
await add('ghost-reef.html','index.html');
for(const name of ['ghost-reef.html','ghost-reef-labels.html','the-singing-braid.html','comparison.html',
                  'comparison.bundle.js','comparison.css','style.css','icon.svg']){
  await add(name);
}
const {runs}=JSON.parse(await readFile(join(source,'hardware/runs.json'),'utf8'));
for(const {job_id} of runs){
  if(!/^[a-z0-9]+$/.test(job_id))throw Error('Invalid job ID');
  await add('hardware/runs/'+job_id+'/comparison.json');
}
console.log(site);
