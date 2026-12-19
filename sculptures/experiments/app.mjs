import {mountPeriods} from '../periods/app.mjs';
import eraser from '../hardware/eraser.json';
import chain from '../hardware/chain.json';
import {choices,initial,paramsFor,unpack,fire,mirror,fringe,cursor,timeOf,clamp,pct} from './data.mjs';
import {Music} from './sound.mjs';
import {Gallery} from './scene.mjs';
import {lesson} from './lesson.mjs';

const $=id=>document.getElementById('ex-'+id);
const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
const click=(id,fn)=>$(id).onclick=fn;
const names={eraser:'Eraser',wildfire:'Wildfire',rewind:'Rewind'};
const labels={all:'Together',a:'Group A',b:'Group B',left:'Left',centre:'Centre',right:'Right',dark:'No spark',clean:'Undo only',flip:'Flip phase'};
const next={eraser:'wildfire',wildfire:'rewind',rewind:'rsa'};
const introduction={
  eraser:'Try Group A, then Group B. Watch where the light goes.',
  wildfire:'Light a tree. See how far a single spark can travel.',
  rewind:'Six rounds out, six rounds back. Can the spark come home?'
};
const hints={
  eraser:'Tap a column to stop the light',
  wildfire:'Tap left, centre or right to move the spark',
  rewind:'Drag to turn the crystal'
};
const caption={
  eraser:'One speck per bright result. The bars show the fraction that lit up.',
  wildfire:'Each tree is one qubit. Hotter trees answered 1 more often.',
  rewind:'One triangle per attempt. The bars count perfect returns.'
};

export function mountExperiments({params,reduced,save,sync}){
  const cache={},states={};
  const panel=$('player'),canvas=$('scene');
  let state,track,map,record,update,active=false,visible=true,dirty=true,last=-1;
  let gallery,failed=false,sound=false,angle=0,drag=null,idle;
  const player=new Music(()=>{controls();inspect();sync()});
  function status(text){$('status').hidden=!text;$('status').textContent=text}
  function problem(error){
    console.error(error);failed=true;$('save').disabled=true;
    status('This browser couldn’t draw the scene. You can still play the music and explore the measurements below.');
  }
  function setup(){
    try{gallery=new Gallery(canvas);failed=false;dirty=true;$('save').disabled=false;status('')}
    catch(e){problem(e)}
  }
  let periods,current;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;status('Waiting for graphics to recover…')});
  canvas.addEventListener('webglcontextrestored',setup);
  function reveal(){
    panel.classList.remove('quiet');clearTimeout(idle);
    if(player.playing&&panel.matches(':fullscreen,.immersive'))
      idle=setTimeout(()=>panel.classList.add('quiet'),3100);
  }
  function controls(){
    if(!state)return;
    state.paused=!player.playing;state.t=player.time();
    $('play').setAttribute('aria-label',player.playing?'Pause':state.t>=32?'Replay':'Play');
    $('play').querySelector('path').setAttribute('d',player.playing?'M6 5h4v14H6zm8 0h4v14h-4z':'M7 4.5v15l13-7.5z');
    $('sound').querySelector('span').textContent=sound?'Sound on':'Sound off';
    $('waves').setAttribute('d',sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m0-5-5 5');
    press($('loop'),player.loop);press($('sound'),sound);
    reveal();dirty=true;
  }
  function pause(){player.pause();controls()}
  async function play(){
    if(player.playing)return;
    if(player.position>=32)player.seek(0);
    if(sound){
      await player.play();
      if(player.silent){
        sound=false;
        if(!failed)status('Audio is unavailable. The picture still plays.');
      }
    }else{player.silent=true;player.start()}
    controls();
  }
  function inspect(){update(cursor(state.piece,state.t).i,true)}
  function stopAt(t,show=true){
    pause();player.seek(t);controls();
    if(show)inspect();
    sync();draw();
  }
  function jump(i){
    stopAt(state.piece==='rewind'?32:timeOf(state.piece,i));
    if(panel.getBoundingClientRect().top<70&&!panel.matches(':fullscreen,.immersive'))
      panel.scrollIntoView({block:'start'});
  }
  function refresh(){
    const {piece,basis,mode}=state;
    track=piece==='eraser'?fringe(map,basis,mode):piece==='wildfire'?fire(map,mode):mirror(map,mode);
    player.setPiece(piece,track);
    for(const button of $('modes').children)press(button,button.dataset.mode===mode);
    $('label').textContent='IBM Kingston · '+(piece==='eraser'?(basis==='erase'?'Erase path':'Keep path'):labels[mode]);
    $('discover').textContent={eraser:'Column 25 →',wildfire:'See round 12 →',rewind:'Jump to the finish →'}[piece];
    update(cursor(piece,player.time()).i,state.paused);dirty=true;
  }
  function choose(mode){
    state.mode=mode;refresh();sync();draw();
  }
  function jumpPiece(piece,first=false){
    const resume=player.playing;
    if(state){pause();state.angle=angle;state.loop=player.loop}
    if(current==='rsa')periods.leave();
    current=piece;
    const rsa=piece==='rsa';
    $('trio').hidden=$('base').hidden=rsa;
    $('rsa-title').hidden=document.getElementById('rsa-view').hidden=!rsa;
    for(const b of $('switch').children)press(b,b.dataset.piece===piece);
    if(!first&&location.hash.startsWith('#rp-'))history.replaceState(null,'',location.href.split('#')[0]);
    if(rsa){
      active=false;
      document.title='RSA in miniature · Quantum Wave Studio';
      $('intro').textContent='Can you hear the difference between 15 and 21? Listen for the gaps.';
      periods??=mountPeriods({params:first?params:new URLSearchParams(),save,sync,reduced,eraser:()=>jumpPiece('eraser')});
      periods.enter();
      if(!first){sync();window.scrollTo(0,0)}
      return;
    }
    if(!gallery&&!failed)setup();
    active=true;
    const seen=states[piece];
    state=states[piece]??=initial(piece,first?params:new URLSearchParams());
    player.position=state.t;player.loop=state.loop??(piece!=='rewind');
    angle=state.angle??0;
    record=piece==='eraser'?eraser:chain;
    map=cache[record.suite]??=unpack(record);
    panel.dataset.piece=piece;
    document.title='Quantum '+names[piece]+' · Quantum Wave Studio';
    $('name').textContent=names[piece];$('intro').textContent=introduction[piece];
    $('hint').textContent=hints[piece];$('note').textContent=caption[piece];
    $('basis-label').hidden=piece!=='eraser';$('basis').value=state.basis;
    $('continue').textContent=next[piece]==='rsa'?'Explore RSA in miniature →':'Explore Quantum '+names[next[piece]]+' →';
    $('inside').open=false;
    canvas.setAttribute('aria-label','Quantum '+names[piece]+'. '+hints[piece]);
    $('modes').replaceChildren();
    for(const mode of choices[piece]){
      const b=document.createElement('button');b.textContent=labels[mode];b.dataset.mode=mode;
      b.onclick=()=>choose(mode);$('modes').append(b);
    }
    update=lesson(piece,map,record,()=>state,jump);
    refresh();resize();
    if(!reduced&&(!seen&&!state.paused||seen&&resume))play();
    else controls();
    draw();
    if(!first){sync();window.scrollTo(0,0)}
  }
  function strip(time){
    const strip=$('strip'),ctx=strip.getContext('2d'),w=strip.width,h=strip.height;
    const gap=w/track.length;
    ctx.clearRect(0,0,w,h);
    for(let k=0;k<track.length;k++){
      const row=track[k],v=state.piece==='wildfire'?row.ones.reduce((s,z)=>s+z)/15:row.rate;
      const high=4+(h-6)*v;
      ctx.fillStyle=k<=time/32*track.length?'#ffc17d':'#538f8c';
      ctx.fillRect((k+.07)*gap,h-high,.86*gap,high);
    }
    ctx.fillStyle='#fff';ctx.fillRect(Math.min(w-3,time/32*w),0,3,h);
  }
  function draw(){
    if(current==='rsa')return periods.draw();
    if(!active||!visible&&!dirty)return;
    const now=performance.now();
    if(!dirty&&(!player.playing||now-last<26))return;
    const time=state.t=player.time(),piece=state.piece;
    const frame=cursor(piece,time),i=frame.i,row=track[i];
    if(!failed)try{gallery.render(state,track,map,frame,angle)}catch(e){problem(e)}
    if(piece==='eraser'){
      $('total').textContent=pct(row.rate)+' bright';
      $('detail').textContent='Column '+(i+1)+' · '+row.lit+' of '+row.total;
    }else if(piece==='wildfire'){
      const hot=row.ones.indexOf(Math.max(...row.ones));
      $('total').textContent='Round '+i+' of 16';
      $('detail').textContent='Tree '+(hot+1)+' · '+pct(row.ones[hot])+' ones';
    }else{
      $('total').textContent=row.returns+' home';
      $('detail').textContent=(i<6?'Out '+i+'/6':i===6?'Turning point':'Back '+(i-6)+'/6')+' · '+pct(row.rate)+' of 1,024';
    }
    $('clock').textContent='0:'+String(Math.floor(time)).padStart(2,'0');
    $('seek').value=time;
    strip(time);dirty=false;last=now;
  }
  function resize(){
    $('strip').width=Math.max(1,$('strip').clientWidth*2);
    $('strip').height=72;dirty=true;
  }
  function guide(){
    if(current==='rsa')return periods.guide();
    const t=player.time(),{i,j,mix}=cursor(state.piece,t);
    // The scene eases between separate recordings. Inspect a real snapshot.
    stopAt(state.piece==='eraser'||i===j?t:timeOf(state.piece,mix>.5?j:i));
    $('story').scrollIntoView();
  }
  for(const b of $('switch').children)b.onclick=()=>jumpPiece(b.dataset.piece);
  $('basis').onchange=e=>{state.basis=e.target.value;refresh();sync()};
  click('discover',()=>jump({eraser:24,wildfire:12,rewind:12}[state.piece]));
  click('continue',()=>jumpPiece(next[state.piece]));
  click('play',async()=>{if(player.playing){pause();inspect()}else await play();sync()});
  click('restart',async()=>{pause();player.seek(0);await play();sync()});
  click('loop',()=>{const t=player.time();player.loop=!player.loop;player.seek(t);controls()});
  click('sound',async()=>{
    const resume=player.playing;
    pause();sound=!sound;
    if(resume||sound)await play();
    else controls();
    sync();
  });
  $('seek').oninput=e=>stopAt(+e.target.value,false);
  $('seek').onchange=inspect;
  click('trace',guide);
  $('inside').ontoggle=()=>{if($('inside').open&&player.playing)stopAt(player.time())};
  click('data',()=>{
    const rows={};
    for(const [key,frame] of Object.entries(map)){
      rows[key]={ideal:frame.ideal,shots:Array.from(frame.words,w=>w.toString(2).padStart(record.layout.length,'0'))};
    }
    const download={...record,experiments:rows,order:'Rightmost digit is site 1 or the screen qubit. Ordered as returned by IBM.'};
    save(JSON.stringify(download),'quantum-'+record.job_id+'.json','application/json');
  });
  click('save',()=>{
    if(failed)return;
    const name='quantum-'+state.piece+'-'+state.mode+'-'+state.t.toFixed(2)+'s.png';
    try{
      gallery.render(state,track,map,cursor(state.piece,state.t),angle,true);
      canvas.toBlob(blob=>{if(blob)save(blob,name,'image/png');else status('Could not save image.')},'image/png');
    }finally{dirty=true}
  });
  $('link').hidden=location.protocol==='file:';
  click('link',async()=>{
    stopAt(player.time());
    try{
      await navigator.clipboard.writeText(location.href.split('#')[0]);
      $('link').textContent='Frame link copied';
      setTimeout(()=>$('link').textContent='Copy frame link',2400);
    }catch{$('link').textContent='Copy the address from your browser'}
  });
  canvas.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    if(state.piece==='rewind'){
      canvas.setPointerCapture(e.pointerId);drag={start:e.clientX,angle};
    }
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    angle=drag.angle+(e.clientX-drag.start)*6/canvas.clientWidth;dirty=true;
  };
  canvas.onlostpointercapture=()=>{drag=null;sync()};
  canvas.onclick=e=>{
    const x=clamp((e.clientX-canvas.getBoundingClientRect().left)/canvas.clientWidth,0,.99999);
    if(state.piece==='eraser')stopAt(timeOf('eraser',Math.floor(x*48)));
    if(state.piece==='wildfire')choose(['left','centre','right'][Math.floor(x*3)]);
  };
  click('full',async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(panel.classList.contains('immersive'))panel.classList.remove('immersive');
    else try{await panel.requestFullscreen()}catch{panel.classList.add('immersive')}
    reveal();
  });
  for(const ev of ['pointermove','pointerdown','focusin'])panel.addEventListener(ev,reveal);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')panel.classList.remove('immersive')});
  document.addEventListener('fullscreenchange',reveal);
  document.addEventListener('visibilitychange',()=>{if(active&&document.hidden){pause();sync()}});
  window.addEventListener('pagehide',pause);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)dirty=true}).observe(panel);
  return {draw,guide,parameters(p){
      if(current==='rsa'){paramsFor(p);return periods.parameters(p)}
      paramsFor(p,state);if(angle&&state.piece==='rewind')p.set('angle',String(angle))},
    enter(piece){jumpPiece(piece??current??'eraser',!current)},
    leave(){active=false;periods?.leave();pause()}};
}
