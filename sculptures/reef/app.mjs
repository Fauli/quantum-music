import {mountBraid} from '../braid/app.mjs';
import {mountInk} from '../ink/app.mjs';
import {mountIntro} from '../intro/app.mjs';
import {mountMusic} from '../../visualizer/dist/app.mjs';
import {mountTwins} from '../twins/app.mjs';
import {mountShaders} from '../shaders/app.mjs';
import {mountExperiments} from '../experiments/app.mjs';
import {exhibits,paramsFor} from '../experiments/data.mjs';
import {setParams as clearShaderParams} from '../shaders/signal.mjs';
import archive from '../hardware/replays.json';
import catalog from '../hardware/runs.json';
import {bits,decode,duration,eventCount,ghostCodes,notes,replayData} from './data.mjs';
import {blueprint} from './shape.mjs';
import {Performance} from './sound.mjs';
import {ReefScene} from './scene.mjs';
import {setupBoard} from './walkthrough.mjs';
import {setupStairs,shotPair} from './story.mjs';

const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
const percent=x=>(100*x).toFixed(2)+'%';
const stamp=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
const click=(id,fn)=>$(id).addEventListener('click',fn);
const pressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
const signal=message=>{$('callout').textContent=message;$('callout').hidden=!message};
const fail=message=>{$('failure').textContent=message;$('failure').hidden=false};
const qs=new URLSearchParams(location.search);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let walk,pairedShot,scene,runs,run,shape,events,printing=false,whole=true,rotate=false,focus=-1,selected;
let worker,file,fileKey,swatch,previousTick=-1,idle;
const score=AMBIENT;
const musicEntry=document.body.dataset.entry==='midi';
let music,twins,braid,ink,shaders,experiments,view='reef';
const player=new Performance(score.score,()=>{whole=true;transport()});

function save(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function id(){return run?.data.job_id??'ideal'}
function name(){return run?'IBM '+run.number:'Ideal'}
function edition(){return 'ghost-reef-'+id()}
function setURL(){
  try{
    const url=new URL(location.href);
    for(const k of ['braid','take','printBraid','height'])url.searchParams.delete(k);
    if(view==='braid')braid?.parameters(url.searchParams);
    if(view==='shaders')shaders?.parameters(url.searchParams);
    else clearShaderParams(url.searchParams);
    if(view!=='experiments')paramsFor(url.searchParams);
    if(view==='braid'||view==='ink'||view==='intro'||view==='twins'||view==='shaders'||view==='experiments')url.searchParams.delete('run');
    else url.searchParams.set('run',id());
    const selectedView=view==='reef'&&printing?'print':view;
    if(selectedView===document.body.dataset.entry)url.searchParams.delete('view');
    else url.searchParams.set('view',selectedView);
    if(view==='experiments')experiments?.parameters(url.searchParams);
    history.replaceState(null,'',url);
  } catch { /* A local viewer may restrict URL changes. Playback is still local. */ }
}

function buildStrip(){
  const canvas=$('score-strip'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(2,devicePixelRatio);
  canvas.width=w*dpr;canvas.height=h*dpr;
  swatch=document.createElement('canvas');swatch.width=canvas.width;swatch.height=canvas.height;
  const ctx=swatch.getContext('2d'),bins=Math.max(16,Math.floor(w/4)),counts=new Array(bins).fill(0);
  for(const event of events)counts[Math.floor(event.time/duration*bins)]++;
  const peak=Math.max(1,...counts);ctx.scale(dpr,dpr);
  counts.forEach((n,i)=>{
    const size=2+n/peak*(h-9);ctx.fillStyle=n?'#c59968':'#618488';ctx.fillRect(i*w/bins,(h-size)/2,Math.max(1,w/bins-1.6),size);
  });
  previousTick=-1;
}
function timeline(t){
  if(!swatch)return;
  const c=$('score-strip'),ctx=c.getContext('2d'),x=t*c.width/duration;
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(swatch,0,0);
  ctx.fillStyle='#12262bab';ctx.fillRect(0,0,x,c.height);ctx.fillStyle='#ffda9f';ctx.fillRect(Math.min(c.width-3,x),0,3,c.height);
}

function reveal(){
  const theatre=$('theatre');
  theatre.classList.remove('quiet');
  clearTimeout(idle);
  if(player.playing&&(document.fullscreenElement===theatre||theatre.classList.contains('immersive'))){
    idle=setTimeout(()=>theatre.classList.add('quiet'),3000);
  }
}
function transport(){
  reveal();
  const playing=player.playing;
  $('play').setAttribute('aria-label',playing?'Pause':player.position===duration?'Replay':'Play');
  $('play').querySelector('path').setAttribute('d',playing?'M6 5h4v14H6zm8 0h4v14h-4z':'M7 4.5v15l13-7.5z');
  $('play').title=$('play').getAttribute('aria-label');
  $('selected-bud').hidden=printing||focus<0;
  if(focus>=0){
    const e=events[focus];
    $('selected-bud').textContent='Shot '+fmt(e.shot)+' · '+bits(e.code)+' · '+notes[e.voice]+' · Explain ↓';
  }
  previousTick=-1;
}
function draw(){
  const t=player.time(),tick=Math.floor(t*256);
  if(tick!==previousTick){
    previousTick=tick;
    $('clock').textContent=stamp(t);$('seek').value=t;$('seek').setAttribute('aria-valuetext',t.toFixed(2)+' seconds');
    timeline(t);
    if(!printing){
      const n=whole?events.length:eventCount(events,t);
      $('caption-label').textContent=name()+(whole?' · Full reef':player.playing?' · Playing':' · Paused');
      $('counter').textContent=run?fmt(n)+(n===1?' ghost':' ghosts'):'Ideal fan';
      $('progress-detail').textContent=run?(whole?percent(events.length/run.data.shots)+' of 8,192 shots':'Shot '+fmt(Math.min(tick+1,8192))+' / 8,192'):'No impossible results';
    }
  }
  scene?.render(t,player.playing,whole,rotate,focus);
}
function frame(){
  if(!document.hidden){
    if(view==='reef')draw();
    else if(view==='twins')twins?.draw();
    else if(view==='braid')braid?.draw();
    else if(view==='ink')ink?.draw();
    else if(view==='shaders')shaders?.draw();
    else if(view==='experiments')experiments?.draw();
  }
  requestAnimationFrame(frame);
}
async function play(fromStart=false){
  if(printing)return;
  if(player.playing&&!fromStart){player.pause();transport();return}
  if(fromStart||player.position>=duration)player.seek(0);
  whole=false;focus=-1;
  await player.play();transport();
  if(player.silent)fail('Audio is unavailable in this browser. The visual replay still follows the saved shots.');
}

function inspect(shot,backTo){
  if(!run)return;
  const {here,opposite}=shotPair(run,shot);
  selected=here;
  pairedShot=backTo??opposite;
  const {bits:b,y,x,coin,voice,ghost}=selected;
  $('shot').value=shot;
  $('yy').textContent=b.slice(0,2);$('xx').textContent=b.slice(2,4);$('cc').textContent=b[4];
  $('row').textContent='Row '+y;$('col').textContent='Column '+x;
  $('direction').textContent=coin?'Down one':'Up one';
  $('classification').textContent=(ghost?'Ghost':'Fits the rules')+' · '+selected.time.toFixed(3)+' s';
  const path=y===1?'4 → 3 → 2 → 1':y===7?'4 → 5 → 6 → 7':null;
  const reason=path?'The only way to row '+y+' is '+path+'. The last move has to be '+(y===1?'down':'up')+'. ':
    'There are several ways to get to row '+y+'. The last move could go either way. ';
  $('why').textContent=reason+(ghost?'But the chip says “'+(coin?'down':'up')+'”. That’s a ghost. Its gold bud plays '+notes[voice]+'.':'This time the answer fits. No bell, no new bud.');
  $('other-way').hidden=!pairedShot;
  if(pairedShot)$('other-way').textContent='Same square, opposite move · Shot '+fmt(pairedShot)+' →';
}
function moveGhost(direction){
  if(!run)return;
  const next=direction>0?events.find(e=>e.shot>selected.shot)??events[0]:events.findLast(e=>e.shot<selected.shot)??events.at(-1);
  if(next)inspect(next.shot);
}
function evidence(){
  $('record-panel').hidden=$('record-details').hidden=!run;$('ideal-note').hidden=!!run;$('which-run').textContent=name();
  const example=run??runs.at(-1);
  walk.setRun(example);
  const first=example.events[0];
  $('bell-example').textContent=first?
    'IBM '+example.number+' returned '+bits(first.code)+' exactly '+fmt(example.groups[first.voice].length)+' times. So you’ll hear '+notes[first.voice]+' that many times too.':'';
  if(!run)return;
  const {data}=run;
  inspect(first?.shot??1);
  $('example-intro').textContent='Read this answer from '+name()+' in three parts. The first two digits give the row, the next two give the column, and the last one gives the direction. Try the same square with the opposite move and watch the last digit change.';
  const share=percent(events.length/data.shots),tv=percent(data.total_variation_distance);
  $('tv').textContent='In '+name()+', '+fmt(events.length)+' out of '+fmt(data.shots)+' shots ('+share+') were ghosts. That’s how often the square and the last move disagreed. The other number, '+tv+', compares the whole landing pattern with the ideal prediction, ignoring the last move.';
  $('tv-example').textContent='Imagine spreading 100 counters across the board to match the recording. You’d have to move about '+Math.round(data.total_variation_distance*100)+' of them to match the ideal picture. That fraction is called total variation distance, or TV for short.';
  const [low,high]=data.sampling_only_tv_95_range;
  $('sampling').textContent='Even a perfect chip can give a slightly different spread each time. A simulation ran '+fmt(data.sampling_baseline_trials)+' batches of '+fmt(data.shots)+' perfect shots. The middle 95% had distances between '+percent(low)+' and '+percent(high)+'. '+(data.total_variation_distance>high?name()+' is well above that range, so ordinary luck alone is a poor explanation for the gap.':'The measured distance is '+(data.total_variation_distance<low?'below':'within')+' that range.');
  $('counts').replaceChildren();
  ghostCodes.forEach((code,k)=>{
    const {x,y,coin}=decode(code);
    const tr=document.createElement('tr'),cell=tr.insertCell(),b=document.createElement('button');
    b.textContent=bits(code);b.className='ledger-pick';b.disabled=!run.groups[k].length;
    b.setAttribute('aria-label','Inspect the first occurrence of '+bits(code));
    b.onclick=()=>{inspect(run.groups[k][0].shot);$('evidence').scrollIntoView()};
    cell.append(b);
    for(const value of [y,x,coin?'Down':'Up',notes[k],0,run.groups[k].length])tr.insertCell().textContent=value;
    $('counts').append(tr);
  });
  $('total').innerHTML='<tr><th colspan="5">Total ghost shots</th><td>0</td><td>'+events.length+'</td></tr>';
  $('job').textContent='Recorded on '+data.backend+'. Tap the digits to see the first time that answer came back. IBM job '+data.job_id+'.';
}
function choose(value){
  const wasPlaying=player.playing,t=wasPlaying?player.time():0;
  player.pause();
  run=value==='ideal'?null:runs.find(r=>r.data.job_id===value)??runs.at(-1);
  events=run?.events??[];player.events=events;player.seek(t);whole=!wasPlaying;focus=-1;
  shape=blueprint(runs[0].weights,run?.groups??[]);
  scene?.set(shape,events);
  for(const button of $('runs').children)button.setAttribute('aria-pressed',String(button.dataset.id===id()));
  $('ghosts').disabled=!run;
  $('source').textContent=run?run.data.backend+' · '+fmt(run.data.shots)+' shots · '+events.length+' ghosts':'Exact calculation · No ghost notes';
  $('compare-link').href=run?'comparison.html?run='+id():'comparison.html';
  $('inspect').disabled=!run;
  $('play-story').textContent='Play IBM '+(run??runs.at(-1)).number+' from the start ↑';
  hint();
  file=null;fileKey=null;worker?.terminate();worker=null;
  buildStrip();evidence();transport();setURL();
  if(printing)preparePrint();
  else if(wasPlaying)play();
}
function hint(){
  $('hint').textContent=printing?'Drag to see the finished sculpture from every side.':
    run?'Drag to turn the reef. Tap a gold bud to see where it came from.':'Drag to turn the reef. Choose an IBM recording to see the gold buds.';
}
function preparePrint(){
  const width=Number($('width').value),key=id()+'-'+width;
  $('caption-label').textContent=name()+' · Print preview';
  $('counter').textContent=events.length+' buds';
  $('progress-detail').textContent='Full sculpture';
  $('stl').disabled=true;
  if(file&&fileKey===key){$('stl').disabled=false;return}
  worker?.terminate();
  $('size').textContent='Joining branches and finishing the base…';
  signal('Building the solid print mesh…');
  const script=URL.createObjectURL(new Blob([PRINT_SOURCE],{type:'text/javascript'}));
  function problem(message){
    worker?.terminate();worker=null;file=null;fileKey=null;signal('Could not build the print. '+message);
    $('size').textContent='Try a reload in a modern browser.';
  }
  try {
    const task=worker=new Worker(script);
    task.onerror=e=>{if(worker===task)problem(e.message)};
    task.onmessage=({data})=>{
      if(worker!==task)return;
      if(data.error){problem(data.error);return}
      file=data;fileKey=key;
      task.terminate();worker=null;
      scene?.showPrint(file);
      const {x,y,z}=file.size;
      $('size').textContent=[x,z,y].map(n=>n.toFixed(1)).join(' × ')+' mm · width × depth × height';
      $('stl').disabled=false;
      signal(scene?'':'3D unavailable. The STL is ready to save.');
    };
    task.postMessage({shape,width});
  } catch(error){problem(error.message)}
  finally {URL.revokeObjectURL(script)}
}
function mode(toPrint){
  if(toPrint===printing)return;
  printing=toPrint;
  hint();
  pressed('print',printing);pressed('performance',!printing);
  $('transport').hidden=printing;$('printing').hidden=!printing;$('scene-note').hidden=printing;
  scene?.printMode(printing);
  if(printing){player.pause();transport();preparePrint()}
  else{
    if(worker){worker.terminate();worker=null;fileKey=null;file=null}
    signal(scene?'':'3D unavailable in this browser. Audio and STL export still work.');
    buildStrip();transport();
  }
  setURL();
}
function showView(next,{initial=false,track,piece,walks=false}={}){
  if(next!=='reef'){
    player.pause();transport();walk.pause();
  }
  if(next!=='midi')music?.pause();
  if(next!=='twins')twins?.leave();
  if(next!=='shaders')shaders?.leave();
  if(next!=='braid')braid?.leave();
  if(next!=='ink')ink?.leave();
  if(next!=='experiments')experiments?.leave();
  view=next;
  $('reef-footer').hidden=view!=='reef';
  $('failure').hidden=view!=='reef'||!$('failure').textContent;
  for(const [key,prefix] of [['intro','intro'],['reef','reef'],['midi','music'],['twins','twins'],['braid','braid'],['ink','ink'],['shaders','shaders'],['experiments','experiments']]){
    $(prefix+'-view').hidden=view!==key;
    pressed(prefix+'-tab',view===key);
  }
  $('studio-guide').textContent=view==='intro'?'Try a qubit ↓':'How it works ↓';
  document.title=({intro:'General Intro',midi:'MIDI Lab',twins:'Entangled Twins',reef:'Ghost Reef',braid:'Singing Braid',ink:'Ghost Ink',shaders:'Shader Lab',experiments:'Experiments'})[view]+' · Quantum Wave Studio';
  if(view==='experiments'){
    experiments??=mountExperiments({save,reduced,params:qs,sync:setURL});
    experiments.enter(piece??(initial&&exhibits.includes(qs.get('view'))?qs.get('view'):undefined));
  }else if(view==='braid'){
    if(!braid)braid=mountBraid({save,reduced,params:qs,sync:setURL});
    else braid.enter();
  }else if(view==='ink'){
    if(!ink)ink=mountInk({save,reduced,eraser:()=>showView('experiments',{piece:'eraser'})});
    else ink.enter();
  }else if(view==='shaders'){
    if(!shaders)shaders=mountShaders({save,reduced,params:qs,sync:setURL,meet:()=>showView('twins')});
    else shaders.enter();
  }else if(view==='twins'){
    if(!twins)twins=mountTwins(save,reduced);
    else twins.enter();
  }else if(view==='midi'){
    if(!music){
      const root=$('music-view').attachShadow({mode:'open'});
      root.append($('music-template').content.cloneNode(true));
      music=mountMusic(root,MUSIC_EXAMPLES,()=>showView('reef',{walks:true}));
      music.loadExample(track??'techno');
    }else if(track)music.loadExample(track);
    else music.resize();
  }else if(view==='reef'){
    scene?.resize();buildStrip();draw();
  }
  if(initial&&view==='midi'&&['#process','#ableton','#workspace'].includes(location.hash)){
    $('music-view').shadowRoot.getElementById(location.hash.slice(1)).scrollIntoView();
  }
  if(!initial){
    try{history.replaceState(null,'',location.href.split('#')[0]+(walks?'#walks':''))}catch{}
    if(walks)$('walks').scrollIntoView();else window.scrollTo(0,0);
  }
  setURL();
}
function setup(){
  runs=replayData({runs:catalog.runs.filter(r=>archive.recordings[r.job_id])},archive);
  const n=runs.reduce((sum,r)=>sum+r.events.length,0),m=runs.reduce((sum,r)=>sum+r.data.shots,0);
  setupStairs();
  walk=setupBoard();
  $('music-source').textContent='The backing track uses notes from a separate experiment with 16 qubits. Its IBM job number is '+score.job+'.';
  $('finding').textContent='The five recordings contain '+fmt(n)+' ghosts across '+fmt(m)+' shots ('+percent(n/m)+'). A mistake could still give a believable answer. The ghost rate counts only contradictions the rules can catch.';
  for(const r of runs){
    const b=document.createElement('button');b.textContent='IBM '+r.number;b.dataset.id=r.data.job_id;$('runs').append(b);
  }
  if(location.protocol==='file:'||musicEntry){
    document.querySelector('.brand').href='#theatre';
    $('compare-link').hidden=true;
  }
  try{scene=new ReefScene($('scene'),reduced)}catch{signal('3D unavailable in this browser. Audio and STL export still work.');$('save-image').disabled=true}
  for(const button of $('runs').children)button.onclick=()=>{if(button.dataset.id!==id())choose(button.dataset.id)};
  const initialPrint=qs.get('view')==='print';
  choose(qs.get('run'));mode(initialPrint);
  if(qs.has('run')&&id()!==qs.get('run'))fail('The linked job has no compatible shot sequence in this edition. Showing '+name()+' instead.');
  click('play',()=>play());click('restart',()=>play(true));
  click('loop',()=>{player.loop=!player.loop;pressed('loop',player.loop);if(player.playing)player.seek(player.time())});
  click('performance',()=>mode(false));click('print',()=>mode(true));
  $('width').onchange=preparePrint;
  click('labels',()=>save(LABELS,'ghost-reef-labels.html','text/html;charset=utf-8'));
  click('stl',()=>{if(file)save(file.stl,edition()+'-'+$('width').value+'mm.stl','model/stl')});
  $('seek').oninput=()=>{
    const t=Number($('seek').value);focus=-1;whole=t===duration;player.seek(t);transport();draw();
  };
  $('volume').oninput=()=>player.setVolume(Number($('volume').value));
  for(const channel of ['ghosts','ambient'])$(channel).onchange=()=>player.setLayer(channel,$(channel).checked);
  click('rotate',()=>{rotate=!rotate;pressed('rotate',rotate)});
  click('reset',()=>{rotate=false;pressed('rotate',false);scene?.reset()});
  let down;
  $('scene').addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null});
  $('scene').addEventListener('pointerup',e=>{
    if(!scene||!down||!run||printing||!e.isPrimary||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    const hit=scene.pick(e.clientX,e.clientY);
    if(hit<0)return;
    player.pause();focus=hit;inspect(events[hit].shot);
    transport();draw();
  });
  click('full',async()=>{
    const el=$('theatre');
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(el.classList.contains('immersive')){el.classList.remove('immersive');reveal();return}
    try{await el.requestFullscreen()}catch{el.classList.add('immersive');reveal()}
  });
  for(const event of ['pointermove','pointerdown','focusin','fullscreenchange'])$('theatre').addEventListener(event,reveal);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$('theatre').classList.remove('immersive');reveal()});
  click('save-image',()=>{
    draw();const filename=edition()+(printing?'-print':'-replay')+'.png';
    const canvas=$('scene'),out=document.createElement('canvas');
    out.width=canvas.width;out.height=canvas.height;
    const ctx=out.getContext('2d');
    ctx.scale(out.width,out.height);
    const water=ctx.createRadialGradient(.45,-.3,0,.45,-.3,1.4);
    for(const [where,c] of [[0,'#18505a'],[.38,'#0c2b36'],[.67,'#071925'],[1,'#05111b']])water.addColorStop(where,c);
    ctx.fillStyle=water;ctx.fillRect(0,0,1,1);
    const light=ctx.createRadialGradient(.5,1.1,0,.5,1.1,.55);
    light.addColorStop(0,'#0d353b');light.addColorStop(1,'#0d353b00');
    ctx.fillStyle=light;ctx.fillRect(0,0,1,1);
    ctx.drawImage(canvas,0,0,1,1);
    out.toBlob(blob=>{if(blob)save(blob,filename,'image/png')});
  });
  async function explainShot(){
    if(document.fullscreenElement)await document.exitFullscreen();
    $('theatre').classList.remove('immersive');
    $('evidence').scrollIntoView();
  }
  click('selected-bud',()=>{inspect(events[focus].shot);explainShot()});
  click('inspect',()=>{
    if(!run)return;
    if(focus>=0)inspect(events[focus].shot);
    else if(!whole){player.pause();transport();inspect(Math.min(8192,Math.floor(player.position*256)+1))}
    explainShot();
  });
  click('other-way',()=>{if(pairedShot)inspect(pairedShot,selected.shot)});
  click('try-recording',()=>{choose(runs.at(-1).data.job_id);$('evidence').scrollIntoView()});
  click('play-story',()=>{
    mode(false);
    if(!run)choose(runs.at(-1).data.job_id);
    play(true);
    $('theatre').scrollIntoView();
  });
  click('previous',()=>moveGhost(-1));click('next',()=>moveGhost(1));
  function showShot(){if($('shot').reportValidity())inspect(Number($('shot').value))}
  $('shot').required=true;
  click('show-shot',showShot);$('shot').onkeydown=e=>{if(e.key==='Enter')showShot()};
  click('jump',()=>{
    mode(false);player.pause();whole=false;player.seek(selected.time);
    focus=events.findIndex(e=>e.shot===selected.shot);transport();draw();$('theatre').scrollIntoView();
  });
  click('raw',()=>{
    const record={...run.data,raw_bitstrings:Array.from(run.codes,bits),order_sha256_base32:run.digest,
      replay:{schema:'ghost-reef/v1',seconds:duration,shots_per_second:256,ambient_job:score.job,events:events.map(e=>({shot:e.shot,time:e.time,bits:bits(e.code),note:notes[e.voice]}))}};
    save(JSON.stringify(record,null,2),edition()+'.json','application/json');
  });
  new ResizeObserver(buildStrip).observe($('score-strip'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){player.pause();transport()}});
  window.addEventListener('pagehide',()=>{player.pause();worker?.terminate()});
  if(reduced)$('rotate').title='Enable slow rotation';
  const select=target=>view===target?window.scrollTo(0,0):showView(target);
  mountIntro(runs,(record,shot)=>{
    showView('reef');
    mode(false);choose(record.data.job_id);inspect(shot);
    $('evidence').scrollIntoView();
  },target=>{
    if(exhibits.includes(target))showView('experiments',{piece:target});
    else showView(target,{walks:target==='reef',track:target==='midi'?'techno':undefined});
  });
  click('intro-tab',()=>select('intro'));
  click('music-tab',()=>select('midi'));
  click('reef-tab',()=>select('reef'));
  click('twins-tab',()=>select('twins'));
  click('braid-tab',()=>select('braid'));
  click('ink-tab',()=>select('ink'));
  click('shaders-tab',()=>select('shaders'));
  click('experiments-tab',()=>select('experiments'));
  click('studio-guide',()=>{
    if(view==='intro')$('qi-qubit').scrollIntoView();
    else if(view==='midi')music.guide();
    else if(view==='braid')braid.guide();
    else if(view==='ink')ink.guide();
    else if(view==='shaders')shaders.guide();
    else if(view==='experiments')experiments.guide();
    else $(view==='twins'?'twin-story':'explain').scrollIntoView();
  });
  click('open-ambient',()=>showView('midi',{track:'ambient'}));
  document.querySelector('.brand').onclick=e=>{e.preventDefault();select('reef')};
  const entry=qs.get('view')??document.body.dataset.entry;
  showView(exhibits.includes(entry)||entry==='experiments'?'experiments':['intro','midi','twins','braid','ink','shaders'].includes(entry)?entry:'reef',{initial:true});
  frame();
}
try{setup()}catch(e){fail('This recording could not be opened. '+e.message);console.error(e)}
