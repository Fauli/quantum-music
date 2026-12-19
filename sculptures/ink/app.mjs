import record from '../hardware/eraser.json';
import {groups,area,pack,unpackMask,readInk,expose,stats,scan,bright} from './data.mjs';
import {editor,stamp} from './paint.mjs';
import {field} from './render.mjs';
import {Harp} from './music.mjs';

const $=id=>document.getElementById('gi-'+id);
const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
const fmt=x=>x.toLocaleString('en-US');
const pair=group=>[+(group!=='b'),+(group!=='a')];
const toggle=(id,index)=>[...$(id).children].forEach((b,i)=>press(b,i===index));
const linkButtons=(id,fn)=>[...$(id).children].forEach((b,i)=>b.onclick=()=>fn(i));
const drawingPrefix='#drawing-';
const designs=['moth','whale','snail'];
function readLink(){
  if(!location.hash.startsWith(drawingPrefix))return null;
  const encoded=location.hash.slice(drawingPrefix.length);
  const preset=/^p[0-2]$/.test(encoded)?designs[+encoded[1]]:null;
  return preset?stamp(preset):unpackMask(encoded);
}

export function mountInk({save,reduced,eraser}){
  const frames=readInk(record),player=new Harp(),canvas=$('swarm'),stage=$('stage');
  const shared=location.hash.startsWith(drawingPrefix);
  const received=readLink();
  let mask=received??stamp('moth'),basis='erase',group=received?'all':'a',sample=1;
  let editing=false,active=true,visible=true,dirty=true,renderer,failed=false,sound=false,last=0;
  let codes,weights=[...pair(group),...pair(group)],begin=-10000;
  let cursor=[-5,-5],idle;
  const sketch=editor($('paper'),(canUndo,hasInk)=>{
    $('undo').disabled=!canUndo;$('done').disabled=!hasInk;
  });
  function notice(text){$('info').textContent=text}
  function setup(){
    try{renderer=field(canvas);failed=false;dirty=true;$('save').disabled=false}
    catch(error){
      console.error(error);failed=true;$('save').disabled=true;
      notice('This device couldn’t draw the lights. The measured counts and music still work.');
    }
  }
  setup();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;notice('Waiting for graphics to recover…')});
  canvas.addEventListener('webglcontextrestored',()=>{setup();explain()});
  function render(now=performance.now(),exporting=false){
    if(!active||failed||editing||(!visible&&!exporting))return;
    const dt=reduced||!player.playing?1:Math.min(1,Math.max(0,(now-begin)/1250));
    if(!dirty&&!exporting&&(!player.playing||now-last<30))return;
    const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
    const scale=exporting?2800/Math.max(width,height):Math.min(2,devicePixelRatio,Math.sqrt(2250000/(width*height)));
    const w=Math.round(width*scale),h=Math.round(height*scale);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const time=player.time();
    renderer({codes,weights,cursor:exporting?[-5,-5]:cursor,progress:exporting?1:dt,
      phase:time*Math.PI/16,scan:sound&&player.playing&&!exporting?(time%8/8-.5)*160/88:5},w,h,Math.min(h*.927,w*.51));
    last=now;dirty=false;
  }
  function shot(){
    const input=$('index'),i=input.valueAsNumber;
    if(!input.validity.valid){
      $('readout').textContent='';$('meaning').textContent='Enter a whole number from 1 to 1,024.';return;
    }
    const word=frames[basis][sample].words[i-1],lit=bright(word,group);
    $('readout').innerHTML='<span>'+ (word>>1)+'<small>Marker</small></span><span>'+(word&1)+'<small>Screen</small></span>';
    $('meaning').textContent=(basis==='path'?'Keep path':'Erase path')+' · '+(sample?'Ink':'Paper')+' · Group '+(word&2?'B':'A')+'. '+
      (word&1?'The screen bit is 1, so this result stays dark.':lit?'The screen bit is 0 and the filter lets it through. It shines.':'The screen bit is 0, but the filter hides this group.');
  }
  function move(d){
    const index=$('index');
    index.value=index.validity.valid?(index.valueAsNumber-1+d+1024)%1024+1:1;shot();
  }
  linkButtons('sample',i=>{sample=1-i;toggle('sample',i);shot()});
  $('index').oninput=shot;$('back').onclick=()=>move(-1);$('next').onclick=()=>move(1);
  toggle('sample',0);
  function explain(){
    const path=basis==='path';
    $('basis').textContent=(path?'Keep path':'Erase path')+' · Original IBM counts';
    $('change').textContent=path?'Try Erase path':'Try Keep path';
    const counts=stats(frames[basis],group);
    $('bars').innerHTML=counts.slice().reverse().map(({lit,share},i)=>
      '<p>'+(i?'Paper':'Ink')+'<strong>'+lit+' / 1,024</strong></p><div><b style="width:'+100*share+'%"></b></div>').join('');
    const gap=Math.abs(counts[0].lit-counts[1].lit);
    $('conclusion').textContent=gap===0?'Exactly '+counts[0].lit+' bright answers in each recording. That’s why sorting for A alone can’t bring the drawing back here.':'The difference is '+gap+' bright answers. '+(path?
      'The two counts are close. Even picking one marker group barely separates ink from paper.':
      group==='all'?'Ink and paper are almost equally bright. Try A only.':
      group==='a'?'Most of the surviving lights fall inside the lines of the drawing. Try B only.':'Now the blank space shines. The drawing is a gap in the light.');
    if(!failed&&!editing)notice(path?'Keep path uses different shots. Try all three filters, then switch back to Erase path.':
      group==='all'?'Both groups are mixed together. Choose Reveal to find the picture.':
      group==='a'?'Only group A is showing. Try Hide to mix all the lights together.':'Group B lights up the space around the drawing.');
    shot();
  }
  function filter(index,animate=true){
    if(animate&&group===groups[index])return;
    const before=pair(group);
    group=groups[index];
    weights=[...before,...pair(group)];begin=animate&&!reduced?performance.now():-10000;
    for(const name of ['filter','demo'])toggle(name,index);
    const {total,beats}=scan(codes,group);
    player.read(beats);
    $('count').textContent=fmt(total)+' lights · '+(index?('Group '+group.toUpperCase()):'Both groups');
    canvas.setAttribute('aria-label',$('count').textContent+'. '+(index?'Try Hide to mix both groups.':'Choose Reveal to see the drawing.'));
    dirty=true;explain();render();
  }
  function source(mode,index=groups.indexOf(group)){
    basis=mode;codes=expose(frames[basis],mask);$('source').value=basis;filter(index,false);
  }
  for(const name of ['filter','demo'])linkButtons(name,filter);
  $('source').onchange=e=>source(e.target.value);
  $('change').onclick=()=>source(basis==='path'?'erase':'path');
  function controls(){
    $('pause').textContent=player.playing?'Ⅱ':'▶';
    $('pause').setAttribute('aria-label',player.playing?'Pause animation':'Play animation');
    $('audio').textContent=sound?'♫ Sound on':'♫ Sound off';press($('audio'),sound);dirty=true;
  }
  function pause(){player.pause();begin=-10000;cursor=[-5,-5];controls()}
  async function play(){
    if(sound){
      await player.play();
      if(player.silent){sound=false;notice('Audio is unavailable. The picture still plays.')}
    }else{player.silent=true;player.start()}
    controls();
  }
  $('pause').onclick=()=>player.playing?pause():play();
  $('audio').onclick=()=>{pause();sound=!sound;play()};
  function tools(pen){sketch.pen(pen);press($('pen'),pen);press($('rub'),!pen)}
  let resume=false;
  function edit(value){
    editing=value;
    $('board').hidden=$('apply').hidden=!value;
    for(const id of ['swarm','tools','caption','actions','dock','why'])$(id).hidden=value;
    $('copy').hidden=true;
    if(value){
      resume=player.playing;pause();sketch.open(mask);tools(true);cursor=[-5,-5];
      $('word').value='';notice('Start fresh with Clear, or draw over the picture. Undo brings the last version back.');
    }else{
      if(resume)play();dirty=true;explain();render();
    }
  }
  $('edit').onclick=()=>edit(true);
  $('pen').onclick=()=>tools(true);$('rub').onclick=()=>tools(false);
  $('clear').onclick=()=>{sketch.replace(new Uint8Array(area));tools(true)};
  $('undo').onclick=sketch.undo;
  for(const name of designs)$(name).onclick=()=>sketch.replace(stamp(name));
  $('type').onsubmit=e=>{e.preventDefault();const word=$('word').value.trim();if(word)sketch.replace(stamp('type',word))};
  $('cancel').onclick=()=>edit(false);
  $('done').onclick=()=>{
    mask=sketch.value();
    $('copy').hidden=true;
    if(location.hash.startsWith(drawingPrefix))history.replaceState(null,'',location.href.split('#')[0]);
    source('erase',0);edit(false);filter(1);
    $('lead').textContent='Try Hide, then copy the link to give someone a surprise.';
  };
  $('share').onclick=async()=>{
    const packed=pack(mask);
    const design=designs.findIndex(name=>pack(stamp(name))===packed);
    const url=new URL(location.href);url.search='?view=ink';url.hash=drawingPrefix+(design<0?packed:'p'+design);
    $('link').value=url.href;
    try{
      await navigator.clipboard.writeText(url.href);
      notice('Link copied. It opens with the picture hidden. Anyone with the link can reveal it.');
    }catch{
      $('copy').hidden=false;$('link').focus();$('link').select();notice('Copy the selected link below.');
    }
  };
  $('share').hidden=location.protocol==='file:';
  $('save').onclick=()=>{
    render(performance.now(),true);
    canvas.toBlob(blob=>{if(blob)save(blob,'ghost-ink-'+basis+'-'+group+'.png','image/png');else notice('Couldn’t save the image.')});
    dirty=true;
  };
  function reveal(){
    stage.classList.remove('quiet');clearTimeout(idle);
    if(stage.matches(':fullscreen,.immersive')&&player.playing)
      idle=setTimeout(()=>stage.classList.add('quiet'),3000);
  }
  $('full').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(stage.classList.contains('immersive'))stage.classList.remove('immersive');
    else try{await stage.requestFullscreen()}catch{stage.classList.add('immersive')}
    reveal();
  };
  for(const event of ['pointermove','pointerdown','focusin'])stage.addEventListener(event,reveal);
  document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){if(editing)edit(false);stage.classList.remove('immersive')}});
  canvas.onpointermove=e=>{
    if(reduced||!player.playing)return;
    const r=canvas.getBoundingClientRect(),unit=Math.min(r.height*.927,r.width*.51);
    cursor=[(e.clientX-r.left-r.width/2)/unit,(r.height/2-e.clientY+r.top)/unit];
  };
  canvas.onpointerleave=()=>{cursor=[-5,-5];dirty=true};
  const top=()=>window.scrollTo(0,0);
  const guide=()=>$('story').scrollIntoView();
  $('look').onclick=$('return').onclick=top;$('why').onclick=guide;$('eraser').onclick=eraser;
  $('origin').textContent='IBM Kingston job '+record.job_id+' recorded the ink setting at 0° and the paper setting at 180°. Each was repeated 1,024 times with Erase path and another 1,024 times with Keep path.';
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden)pause()});
  window.addEventListener('pagehide',pause);
  new ResizeObserver(()=>{dirty=true}).observe(canvas);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true}).observe(canvas);
  window.addEventListener('hashchange',()=>{
    if(!active||!location.hash.startsWith(drawingPrefix))return;
    const updated=readLink();
    if(!updated){notice('This link looks incomplete. The last drawing is still here.');return}
    if(editing)edit(false);
    $('copy').hidden=true;
    mask=updated;source('erase',0);top();
    $('lead').textContent='Someone left a drawing here. Choose Reveal to see it.';
  });
  source('erase');
  if(received)$('lead').textContent='Someone left a drawing here. Choose Reveal to see it.';
  if(shared&&!received)notice('This link looks incomplete. Showing the studio moth instead.');
  if(reduced)controls();else play();
  return {draw:render,enter(){active=true;dirty=true},leave(){active=false;cursor=[-5,-5];pause()},guide};
}
