import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { comparisonCollection } from './comparison-data.mjs';
import catalog from './hardware/runs.json';
import { buildSculpture, binarySTL } from './mesh.mjs';
import { buildCoral, measurementSeed } from './coral.mjs';

const $ = id => document.getElementById(id);
let data, results, fields, collection, form = 'coral', reference = 'ideal', syncing = false;
const coral = { spread: 1, curl: 1, variation: 0, finish: 'aurora' };
const stages = [];
const percent = p => `${(p * 100).toFixed(2)}%`;
const runDate = run => new Date(run.hardware_metrics?.timestamps?.running ?? run.submitted_at ?? run.collected_at);
const dateTime = date => new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Zurich'}).format(date);

function makeStage(id) {
  const canvas = $(id), wrap = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#10161d');
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#10161d',500,1000);
  const camera = new THREE.PerspectiveCamera(35,1,0.1,1800);
  const controls = new OrbitControls(camera,canvas); controls.enableDamping = false; controls.enablePan = false;
  controls.minDistance = 170; controls.maxDistance = 650; controls.maxPolarAngle = Math.PI*0.48;
  scene.add(new THREE.HemisphereLight('#e2eeec','#263c31',0.85));
  const key = new THREE.DirectionalLight('#fff0d7',3); key.position.set(-100,210,100); key.castShadow = true;
  key.shadow.mapSize.set(1024,1024); Object.assign(key.shadow.camera,{left:-140,right:140,top:140,bottom:-140,near:1,far:500});
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.25; scene.add(key);
  const rim = new THREE.DirectionalLight('#92dcff',2.2); rim.position.set(60,80,-180); scene.add(rim);
  const pink = new THREE.DirectionalLight('#d3a6ff',1.5);pink.position.set(-180,80,-30);scene.add(pink);
  const fill = new THREE.DirectionalLight('#d3e9c4',0.35); fill.position.set(160,30,90); scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({color:'#151e2a',roughness:0.65}));
  floor.rotation.x = -Math.PI/2; floor.position.y=-0.7; floor.receiveShadow=true; scene.add(floor);
  const stage = {renderer,scene,camera,controls,wrap,object:null,dirty:true,mesh:null,meshKey:null};
  controls.addEventListener('change', () => {
    stage.dirty = true;
    if (syncing) return;
    syncing = true;
    for (const other of stages) if (other !== stage) {
      other.camera.position.copy(camera.position); other.camera.quaternion.copy(camera.quaternion);
      other.controls.target.copy(controls.target); other.controls.update(); other.dirty = true;
    }
    syncing = false;
  });
  new ResizeObserver(() => {if(!wrap.clientWidth||!wrap.clientHeight)return;renderer.setSize(wrap.clientWidth,wrap.clientHeight,false); camera.aspect=wrap.clientWidth/wrap.clientHeight;camera.updateProjectionMatrix();stage.dirty=true;}).observe(wrap);
  stages.push(stage); return stage;
}

function resetCameras() {
  syncing=true;
  for(const s of stages){s.camera.position.set(...(form==='coral'?[185,125,225]:[210,185,245]));s.controls.target.set(0,form==='coral'?65:form==='vessel'?55:8,0);s.controls.update();s.dirty=true;}
  syncing=false;
}

function setObject(stage, which) {
  const key=JSON.stringify([data.job_id,which,form,coral.spread,coral.curl,coral.variation]);
  const mesh = stage.meshKey===key ? stage.mesh : sculptureMesh(which);
  if(stage.object){stage.scene.remove(stage.object);stage.object.geometry.dispose();stage.object.material.dispose();}
  const geometry = new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(mesh.vertices.flat(),3));geometry.setIndex(mesh.triangles.flat());geometry.computeVertexNormals();
  let material;
  if(form==='coral') {
    const colors=[],low=new THREE.Color('#173d59'),middle=new THREE.Color('#8e67b5'),high=new THREE.Color('#b8ffed');
    for(const [x,y,z] of mesh.vertices){const t=Math.max(0,Math.min(1,(y+Math.sin(x*.08+z*.04)*6)/125));const color=t<.55?low.clone().lerp(middle,t/.55):middle.clone().lerp(high,(t-.55)/.45);colors.push(color.r,color.g,color.b);}
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const finishes={aurora:{color:'#ffffff',vertexColors:true,metalness:.26,roughness:.3,iridescence:.55,emissive:'#12465a',emissiveIntensity:.14},bone:{color:'#e3d5ba',vertexColors:false,metalness:.05,roughness:.62,iridescence:0},obsidian:{color:'#252b3d',vertexColors:false,metalness:.7,roughness:.22,iridescence:.85}};
    material=new THREE.MeshPhysicalMaterial({...finishes[coral.finish],clearcoat:.75,clearcoatRoughness:.24});
  } else material=new THREE.MeshStandardMaterial({color:'#639e8b',roughness:0.36,metalness:0.18});
  const object = new THREE.Mesh(geometry,material);
  object.castShadow=true;object.receiveShadow=true;stage.scene.add(object);stage.object=object;stage.dirty=true;
  stage.mesh=mesh;stage.meshKey=key;
}

function compositionSeed(){return (measurementSeed(data.raw_counts)+Math.imul(coral.variation,2654435761))>>>0;}
function sculptureMesh(which){return form==='coral'?buildCoral(results[which].probabilities,{seed:compositionSeed(),spread:coral.spread,curl:coral.curl,referencePeak:collection.probabilityPeak}):buildSculpture(fields[which],{form,height:data.recipe.height});}

function refresh() {
  if(stages.length===2){setObject(stages[0],reference);setObject(stages[1],'hardware');}
  document.body.dataset.form=form;
  $('left-title').textContent=reference==='ideal'?'Exact simulation':'Simulated shots';
  $('left-source').textContent=reference==='ideal'?'Calculated probabilities':`${data.shots.toLocaleString()} ideal samples`;
  const surfaceAction=form==='vessel'?'push the wall outward':'raise the surface';
  $('reference-explanation').textContent=form==='coral'?`${reference==='ideal'?'The exact predicted chances':'Chances estimated from simulated shots'} feed the same branching recipe and composition seed. Both shapes grow from the same rules.`:reference==='ideal'
    ? `The math predicts a chance for each position. Higher chances ${surfaceAction}.`
    : `The simulator samples the ideal prediction ${data.shots.toLocaleString()} times on a regular computer. More frequent positions ${surfaceAction}.`;
  $('hardware-explanation').textContent=form==='coral'?'Sixteen measured chances steer branch growth. The counts set the starting angles. Hooks, spines and colour are artistic choices.':`Each square’s count comes from the IBM recording. More frequent positions ${surfaceAction}.`;
  $('art-seed').textContent=`Composition ${compositionSeed().toString(16).toUpperCase()} · ${coral.variation?'artist variation':'from saved measurements'}`;
  $('coral-controls').hidden=form!=='coral';
  $('mapping-note').textContent=form==='coral'?'One shared probability scale controls branch growth across all runs. In comparison mode both sides share a composition seed and camera. The material is a preview. STL exports contain geometry only.':'The vessel and relief share smoothing and a probability-to-height scale across every run. Their peaks are not independently stretched to look alike. Viewing and exporting submit no new job.';
  for(const type of ['ideal','sampled'])$(`reference-${type}`).setAttribute('aria-pressed',reference===type);
  for(const type of ['coral','vessel','relief'])$(`compare-${type}`).setAttribute('aria-pressed',form===type);
}

function drawMap(id,result,peak) {
  const canvas=$(id),ctx=canvas.getContext('2d'),n=result.size,w=canvas.width,margin=24,cell=(w-margin-6)/n;
  ctx.fillStyle='#142021';ctx.fillRect(0,0,w,w);ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#adc1b3';
  for(let i=0;i<n;i++){ctx.fillText(i,margin+(i+0.5)*cell,15);ctx.fillText(i,12,margin+(i+0.5)*cell+4);}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=Math.sqrt(result.probabilities[y*n+x]/peak);ctx.fillStyle=`rgb(${Math.round(27+184*p)},${Math.round(42+192*p)},${Math.round(43+134*p)})`;
    ctx.fillRect(margin+x*cell,margin+y*cell,cell-2,cell-2);
  }
}

function download(which) {
  const mesh=stages[which==='hardware'?1:0]?.mesh ?? sculptureMesh(which);
  downloadBlob(new Blob([binarySTL(mesh)],{type:'model/stl'}),`duet-${data.job_id}-${which}-${form}${form==='coral'?`-${compositionSeed()}`:''}.stl`);
}

function downloadBlob(blob, name) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}

function explainMeasurements() {
  // Use an actual recorded bitstring, then combine both coin outcomes for its position.
  const bitstring=Object.entries(data.raw_counts).sort((a,b)=>b[1]-a[1])[0][0];
  const bits=data.encoding.compressed_bits_per_axis;
  const yBits=bitstring.slice(0,bits),xBits=bitstring.slice(bits,2*bits),coin=bitstring.slice(-1);
  const x=2*parseInt(xBits,2)+data.encoding.x,y=2*parseInt(yBits,2)+data.encoding.y;
  const index=y*data.recipe.size+x,count=Math.round(results.hardware.probabilities[index]*data.shots);
  $('example-bitstring').textContent=bitstring;
  $('example-y-bits').textContent=yBits;$('example-x-bits').textContent=xBits;$('example-coin-bit').textContent=coin;
  $('example-decoded').textContent=`Position (x = ${x}, y = ${y}), coin = ${coin}. One shot adds one tally here.`;
  $('example-count-label').textContent=`Position (${x}, ${y}) appeared ${count.toLocaleString()} times, counting both coin outcomes.`;
  $('example-count-equation').textContent=`${count.toLocaleString()} ÷ ${data.shots.toLocaleString()} = ${percent(results.hardware.probabilities[index])}`;
  $('example-prediction').textContent=`The ideal prediction for this position is ${percent(results.ideal.probabilities[index])}.`;
  document.querySelectorAll('[data-shot-count]').forEach(el=>{el.textContent=data.shots.toLocaleString();});
  document.querySelectorAll('[data-tv-distance]').forEach(el=>{el.textContent=percent(data.total_variation_distance);});
  $('distance-meaning').textContent=`Moving ${percent(data.total_variation_distance)} of the probability between squares would make this map match the prediction.`;
  $('guide-trials').textContent=data.sampling_baseline_trials.toLocaleString();
  $('guide-sampling-range').textContent=data.sampling_only_tv_95_range.map(percent).join(' and ');
  $('sampling-explanation').textContent=`This is the middle 95% range across ${data.sampling_baseline_trials.toLocaleString()} ideal simulated experiments, each with ${data.shots.toLocaleString()} shots.`;
  $('guide-interpretation').textContent=data.total_variation_distance>data.sampling_only_tv_95_range[1]
    ? `The observed ${percent(data.total_variation_distance)} is larger than that range, consistent with extra hardware noise, such as imperfect operations or readout.`
    : `The observed ${percent(data.total_variation_distance)} falls within that ideal sampling range. This run alone does not resolve an extra hardware contribution.`;
}

function selectRun(jobId) {
  const entry=collection.runs.find(run=>run.data.job_id===jobId);
  if(!entry)throw new Error('The selected IBM run is not in this saved collection.');
  ({data,results,fields}=entry);
  const number=collection.runs.indexOf(entry)+1;
  $('run-select').value=jobId;
  $('reef-link').href='ghost-reef.html?run='+jobId;
  $('export-results').href=`hardware/runs/${jobId}/comparison.json`;
  $('hardware-title').textContent=`Specimen 0${number}`;
  $('run-selection-summary').textContent=`Run ${number} of ${collection.runs.length} · ${dateTime(runDate(data))} (Zurich time) · same recipe, separate IBM job. Switching uses saved results.`;
  document.querySelectorAll('#runs-table tr').forEach(row=>{row.dataset.selected=String(row.dataset.jobId===jobId);});
  explainMeasurements();
  $('backend').textContent=data.backend;$('shots').textContent=data.shots.toLocaleString();
  const charge=data.qpu_usage?.qpu_charge_time_seconds;
  $('usage').textContent=Number.isFinite(charge)?`${charge} seconds`:'See raw metrics';
  $('run-date').textContent=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'Europe/Zurich'}).format(runDate(data));
  $('job-id').textContent=data.job_id;
  $('circuit-summary').textContent=`${data.physical_qubits} physical qubits · ${data.compiled_operations.cz ?? 0} CZ gates · compiled depth ${data.compiled_depth}`;
  $('physical-layout').textContent=data.physical_layout.join(', ');
  $('hardware-caption').textContent=`${data.shots.toLocaleString()} recorded shots`;
  $('observed-distance').textContent=percent(data.total_variation_distance);
  $('sampling-range').textContent=data.sampling_only_tv_95_range.map(percent).join(' – ');
  $('interpretation').textContent=data.total_variation_distance>data.sampling_only_tv_95_range[1]
    ? 'The hardware difference is larger than this ideal sampling range. This is consistent with device noise beyond ordinary shot variation; one run does not identify which individual gates caused it.'
    : 'This result falls within the ideal sampling range. This comparison alone does not resolve a hardware contribution beyond shot variation.';
  for(const key of ['ideal','sampled','hardware'])drawMap(`map-${key}`,results[key],collection.probabilityPeak);
  $('count-table').replaceChildren();
  for(let y=0;y<data.recipe.size;y++)for(let x=0;x<data.recipe.size;x++){
    const i=y*data.recipe.size+x;
    if(results.ideal.probabilities[i]===0&&results.hardware.probabilities[i]===0)continue;
    const tr=document.createElement('tr');
    for(const value of [`(${x}, ${y})`,percent(results.ideal.probabilities[i]),Math.round(results.sampled.probabilities[i]*data.shots),Math.round(results.hardware.probabilities[i]*data.shots),percent(results.hardware.probabilities[i])]){const cell=document.createElement('td');cell.textContent=value;tr.append(cell);}
    $('count-table').append(tr);
  }
  refresh();
  try { const url=new URL(location.href);url.searchParams.set('run',jobId);history.replaceState(null,'',url); } catch { /* Selection still works if a file viewer restricts history. */ }
}

function start() {
  if(catalog.schema!=='quantum-wave-hardware-runs/v1')throw new Error('Unrecognized saved run collection.');
  collection=comparisonCollection(catalog.runs);
  for(const [index,{data:run}] of collection.runs.entries()) {
    const option=document.createElement('option');option.value=run.job_id;
    option.textContent=`Run ${index+1} · ${dateTime(runDate(run))} · ${percent(run.total_variation_distance)}`;
    $('run-select').append(option);
    const row=document.createElement('tr');row.dataset.jobId=run.job_id;
    for(const value of [`Run ${index+1}`,dateTime(runDate(run)),run.backend,run.shots.toLocaleString(),percent(run.total_variation_distance),`${run.qpu_usage?.qpu_charge_time_seconds ?? '—'} s`]) {
      const cell=document.createElement('td');cell.textContent=value;row.append(cell);
    }
    $('runs-table').append(row);
  }
  const usage=collection.runs.map(run=>run.data.qpu_usage?.qpu_charge_time_seconds);
  $('collection-summary').textContent=`${collection.runs.length} real IBM jobs · ${collection.runs.reduce((sum,run)=>sum+run.data.shots,0).toLocaleString()} total shots${usage.every(Number.isFinite)?` · ${usage.reduce((a,b)=>a+b,0)} seconds total QPU time`:''}. All runs use a shared probability scale for growth and map brightness.`;
  $('run-select').disabled=false;
  $('load-error').hidden=true;
  try{makeStage('ideal-canvas');makeStage('hardware-canvas');resetCameras();}catch(error){for(const s of stages)s.renderer.dispose();stages.length=0;$('load-error').hidden=false;$('load-error').textContent='3D is unavailable in this browser. The measured maps, statistics, and STL downloads remain available.';console.warn(error);}
  const requested=new URLSearchParams(location.search).get('run');
  selectRun(collection.runs.some(run=>run.data.job_id===requested)?requested:collection.runs.at(-1).data.job_id);
  function frame(){requestAnimationFrame(frame);if(document.hidden)return;for(const s of stages){s.controls.update();if(s.dirty&&s.wrap.clientWidth){s.renderer.render(s.scene,s.camera);s.dirty=false;}}}frame();
  $('run-select').addEventListener('change',event=>selectRun(event.target.value));
  for(const type of ['ideal','sampled'])$(`reference-${type}`).addEventListener('click',()=>{reference=type;refresh();});
  for(const type of ['coral','vessel','relief'])$(`compare-${type}`).addEventListener('click',()=>{form=type;refresh();resetCameras();});
  $('compare-toggle').addEventListener('click',()=>{const active=document.body.classList.toggle('show-comparison');$('compare-toggle').setAttribute('aria-pressed',active);$('compare-toggle').textContent=active?'Show artwork only':'Compare with ideal math';});
  $('regrow-coral').addEventListener('click',()=>{coral.variation++;refresh();});
  for(const name of ['spread','curl'])$(`coral-${name}`).addEventListener('change',event=>{coral[name]=Number(event.target.value);$(`coral-${name}-value`).textContent=coral[name].toFixed(1);refresh();});
  document.querySelectorAll('[data-coral-finish]').forEach(button=>button.addEventListener('click',()=>{coral.finish=button.dataset.coralFinish;document.querySelectorAll('[data-coral-finish]').forEach(b=>b.setAttribute('aria-pressed',b===button));refresh();}));
  $('save-art-image').addEventListener('click',()=>{const s=stages[1];if(!s)return;s.renderer.render(s.scene,s.camera);s.renderer.domElement.toBlob(blob=>{if(blob)downloadBlob(blob,`${form}-${data.job_id}-${compositionSeed()}.png`);},'image/png');});
  $('save-art-recipe').addEventListener('click',()=>{
    const recipe={schema:'quantum-wave-art/v1',job_id:data.job_id,form,reference,probabilities:Object.fromEntries(Object.entries(results).map(([key,value])=>[key,Array.from(value.probabilities)])),coral:{...coral,seed:compositionSeed(),resolution:100,referencePeak:collection.probabilityPeak,algorithm:'coral.mjs/v1'},surface:{recipe:data.recipe,referencePeak:collection.referencePeak},camera:stages[1]?{position:stages[1].camera.position.toArray(),target:stages[1].controls.target.toArray()}:null,note:'Branching, seeded composition, and materials are classical artistic choices. No quantum job is submitted.'};
    downloadBlob(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'}),`${form}-${data.job_id}-${compositionSeed()}-art.json`);
  });
  $('rotate-art').addEventListener('click',()=>{const active=$('rotate-art').getAttribute('aria-pressed')!=='true';$('rotate-art').setAttribute('aria-pressed',active);if(stages[1]){stages[1].controls.autoRotate=active;stages[1].controls.autoRotateSpeed=.6;}});
  $('reset-both').addEventListener('click',resetCameras);
  $('save-left').addEventListener('click',()=>download(reference));$('save-right').addEventListener('click',()=>download('hardware'));
  $('export-results').addEventListener('click',event=>{event.preventDefault();downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),`duet-${data.job_id}-comparison.json`);});
}
try { start(); } catch(error) {$('load-error').hidden=false;$('load-error').textContent=`The saved comparison could not load: ${error.message} No new quantum run is needed to reload saved results.`;console.error(error);}
