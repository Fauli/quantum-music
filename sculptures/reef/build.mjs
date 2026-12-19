import {verify as verifyBraid} from '../braid/score.mjs';
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {parseMidi,attachTrace} from '../../visualizer/dist/midi.mjs';
import {hash} from './recordings.mjs';
import {replayData,duration} from './data.mjs';
import {galleryLabels} from './labels.mjs';

const url=p=>new URL(p,import.meta.url);
const read=p=>readFile(url(p),'utf8');
const [html,css,archive,catalog,license]=await Promise.all([
  read('page.html'),read('style.css'),read('../hardware/replays.json').then(JSON.parse),
  read('../hardware/runs.json').then(JSON.parse),
  read('../vendor/THREE-LICENSE.txt')
]);
const [musicHTML,musicCSS]=await Promise.all([read('../../visualizer/player.html'),read('../../visualizer/dist/style.css')]);
const [twinHTML,twinCSS,twins]=await Promise.all([read('../twins/view.html'),read('../twins/style.css'),read('../hardware/twins.json').then(JSON.parse)]);
const [shaderHTML,shaderCSS]=await Promise.all([read('../shaders/view.html'),read('../shaders/style.css')]);
const [braidHTML,braidCSS,braid]=await Promise.all([read('../braid/view.html'),read('../braid/style.css'),read('../hardware/braid.json').then(JSON.parse)]);
verifyBraid(braid,bits=>createHash('sha256').update(bits).digest('hex'));
const [inkHTML,inkCSS]=await Promise.all([read('../ink/view.html'),read('../ink/style.css')]);
const [introHTML,introCSS]=await Promise.all([read('../intro/view.html'),read('../intro/style.css')]);
const [experimentHTML,experimentCSS]=await Promise.all([read('../experiments/view.html'),read('../experiments/style.css')]);
const [periodHTML,periodCSS]=await Promise.all([read('../periods/view.html'),read('../periods/style.css')]);
for(const name of ['eraser','chain','periods']){
  const recording=JSON.parse(await read('../hardware/'+name+'.json'));
  for(const item of Object.values(recording.experiments)){
    if(createHash('sha256').update(Buffer.from(item.words,'base64')).digest('hex')!==item.sha256)
      throw Error('Damaged recording for '+name);
  }
}
for(const entry of Object.values(twins.recordings)){
  if(hash(entry.order)!==entry.sha256)throw Error('Twin recording checksum failed');
}
const examples={};
let song;
for(const mode of ['ambient','techno']){
  const stem='../../visualizer/dist/examples/'+mode+'-structured-16q-120';
  const [bytes,data]=await Promise.all([readFile(url(stem+'.mid')),read(stem+'.json').then(JSON.parse)]);
  if(createHash('sha256').update(bytes).digest('hex')!==data.midi_sha256)throw Error('MIDI checksum failed for '+mode);
  const parsed=parseMidi(bytes);
  attachTrace(parsed,data);
  if(mode==='ambient')song=parsed;
  examples[mode]={midi:bytes.toString('base64'),report:data};
}
const {ambient:{report},techno:{report:techno}}=examples;
if(techno.job_id!==report.job_id||techno.sampled_bitstrings.join('')!==report.sampled_bitstrings.join(''))throw Error('Music recordings do not share the same shots');
const runs=catalog.runs.filter(r=>archive.recordings[r.job_id]);
const labels=galleryLabels(replayData({runs},archive));
for(const {order,sha256} of Object.values(archive.recordings))if(hash(order)!==sha256)throw Error('Shot order checksum failed');
if(song.duration!==duration || song.notes.length!==44)throw Error('Ambient recording changed');
const score=song.notes.map(n=>[n.seconds,n.lengthSeconds,n.pitch,n.velocity]);
async function bundle(entry,define={}){
  const result=await build({entryPoints:[fileURLToPath(url(entry))],bundle:true,format:'iife',write:false,minify:true,
    target:['es2022'],legalComments:'none',define,loader:{'.glsl':'text','.vert':'text','.frag':'text'},alias:{three:fileURLToPath(url('../vendor/three.module.js'))}});
  return result.outputFiles[0].text;
}
const worker=await bundle('print-worker.mjs');
const braidWorker=await bundle('../braid/worker.mjs');
const app=await bundle('app.mjs',{BRAID_WORKER:JSON.stringify(braidWorker),MUSIC_EXAMPLES:JSON.stringify(examples),LABELS:JSON.stringify(labels),PRINT_SOURCE:JSON.stringify(worker),AMBIENT:JSON.stringify({score,job:report.job_id})});
const content=html.replace('INTRO_PLAYER',()=>introHTML)
  .replace('TWINS_PLAYER',()=>twinHTML)
  .replace('BRAID_PLAYER',()=>braidHTML)
  .replace('INK_PLAYER',()=>inkHTML)
  .replace('SHADERS_PLAYER',()=>shaderHTML)
  .replace('EXPERIMENTS_PLAYER',()=>experimentHTML.replace('RSA_PANEL',()=>periodHTML))
  .replace('MUSIC_PLAYER',()=>'<style>'+musicCSS+'</style>'+musicHTML)
  .replace('/* REEF_CSS */',()=>css+'\n'+twinCSS+'\n'+shaderCSS+'\n'+experimentCSS+'\n'+periodCSS+'\n'+introCSS+'\n'+inkCSS+'\n'+braidCSS)
  .replace('/* REEF_JS */',()=>'/* '+license+' */\n'+app.replaceAll('</script','<\\/script'));
// Same studio, two starting views for existing bookmarks.
await writeFile(url('../ghost-reef.html'),content);
await writeFile(url('../../visualizer/dist/index.html'),content.replace('data-entry="reef"','data-entry="midi"').replace('<title>Ghost Reef','<title>MIDI Lab'));
await writeFile(url('../ghost-reef-labels.html'),labels);
console.log('Built eight offline studio views including Singing Braid, Ghost Ink, Eraser, Wildfire, Rewind and RSA, twins job '+twins.job_id+', '+runs.length+' reef recordings and '+score.length+' ambient / '+techno.visualization.notes.length+' techno notes.');
