import record from '../hardware/twins.json';
import {experiment} from '../twins/data.mjs';
import {score,Duet} from '../twins/music.mjs';
import {decode,duration} from '../reef/data.mjs';
import {makeTrack,signalAt,options,setParams,limit,blockSize,wrap} from './signal.mjs';
import {ShaderRenderer} from './renderer.mjs';

const $=id=>document.getElementById('fx-'+id);
const fmt=n=>n.toLocaleString('en-US');
const click=(id,fn)=>$(id).onclick=fn;
const press=(el,value)=>el.setAttribute('aria-pressed',String(value));
const pieces={
  horizon:['Lightwell','the width of the openings','the balance of red and blue','the turn in the tunnel','the size and brightness of each gate'],
  bloom:['Quicksilver','the size of the core','the shifting colours on the metal','the tilt of the orbit','the radius and reach of each drop'],
  tide:['Ink Peaks','the size of the sun and height of the hills','the colour of the mist','the height of the sun','the height of the mountains from left to right']
};
const labels={twins:'Entangled',independent:'Independent',shuffle:'Shuffled'};
const clock=n=>'0:'+String(Math.floor(n)).padStart(2,'0');

export function mountShaders({save,reduced,params,sync,meet}){
  const state=options(params);
  const canvas=$('art'),panel=$('player');
  let active=true,visible=true,dirty=true,engine,broken=false;
  const tracks=new Map();
  let recording,track,current=-1,reading=0,dragging=null,lastTime=-1;
  let sound=false,idle,lastStrength=state.strength||1;
  const player=new Duet(()=>{state.position=duration;controls();sync()});
  player.loop=true;
  player.silent=true;
  player.position=state.position;
  function status(message){
    $('alert').textContent=message;
    $('alert').hidden=!message;
  }
  function graphics(){
    try{
      engine=new ShaderRenderer(canvas);broken=false;dirty=true;
      $('save').disabled=false;status('');
    }catch(e){failed(e)}
  }
  function failed(e){
    console.error(e);broken=true;$('save').disabled=true;
    status('This device couldn’t draw the shader. Try a browser with WebGL 2. The duet and the measurement grid still work.');
  }
  graphics();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();broken=true;status('Waiting for graphics to recover…')});
  canvas.addEventListener('webglcontextrestored',graphics);

  const scenic=[...$('pieces').children];
  function scene(name){
    state.scene=name;
    for(const button of scenic)press(button,name===button.dataset.scene);
    const [title,size,color,bend,local]=pieces[name];
    $('piece').textContent=title;
    $('note').textContent={horizon:'Try 0% to straighten the tunnel.',bloom:'Try 0% to pull all sixteen drops into one sphere.',tide:'Try 0% to flatten the mountains.'}[name];
    panel.dataset.scene=name;
    $('rules').replaceChildren();
    for(const [label,effect] of [['Same square',size],['Same row',color],['Same last move',bend],['Grid counts',local]]){
      const row=document.createElement('p'),strong=document.createElement('strong');
      strong.textContent=label;row.append(strong,' → '+effect);$('rules').append(row);
    }
    canvas.setAttribute('aria-label',title+' driven by twin quantum walks. Drag to change the view.');
    engine?.resetRate();dirty=true;
  }
  function input(level){
    state.strength=level;
    if(level)lastStrength=level;
    $('mix').value=Math.round(level*100);
    $('percent').textContent=$('mix').value+'%';
    comparisonLabels();
    $('compare').textContent=level?'Try 0% input':'Restore '+Math.round(lastStrength*100)+'%';
    dirty=true;current=-1;
  }
  function comparisonLabels(){
    if(state.against===state.source||!state.split)delete state.against;
    current=-1;
    const menu=$('against');
    $('label').textContent=state.split?'Matches per 256 pairs':
      state.source==='shuffle'?'Local shuffle · Mix 1':'IBM Kingston · '+labels[state.source];
    for(const option of menu.options)option.disabled=option.value===state.source;
    menu.value=state.against??'fixed';
    $('wipe').querySelector('.fx-after').textContent=labels[state.source]+' · '+$('mix').value+'%';
  }
  function divide(amount){
    state.split=amount;
    press($('split'),!!amount);
    $('wipe').hidden=!amount;
    comparisonLabels();
    $('hint').hidden=!!amount;
    $('sides').textContent=amount?'Close comparison':'Compare side by side';
    $('show').textContent=amount?'Close split view ⇆':'See what the chip adds ⇆';
    $('divider').value=amount||50;
    $('line').style.left=amount+'%';
    dirty=true;
  }
  function toggleSplit(){
    if(!state.split&&!state.strength)input(lastStrength);
    divide(state.split?0:50);sync();
  }
  function source(mode){
    state.source=mode;
    recording=experiment(record,mode);
    track=makeTrack(recording);
    tracks.set(mode,track);comparisonLabels();
    player.events=score(recording);
    if(player.playing)player.seek(player.time());
    $('source').value=mode;
    inspect(reading);
    current=-1;dirty=true;
  }
  function inspect(index){
    reading=wrap(index);
    const {first,matches,rows,moves,cells}=track[reading];
    const explain=code=>{
      const {x,y,coin}=decode(code);
      return 'row '+y+', column '+x+', moving '+(coin?'down':'up');
    };
    const {a,b,same}=recording.pairs[first];
    $('first-pair').textContent='Take pair '+fmt(first+1)+'. The left walker landed on '+explain(a)+'. The right landed on '+explain(b)+'. '+(same?'That’s a match.':'Different squares this time.');
    $('second').textContent=clock(reading)+' – '+clock(reading+1);
    $('range').textContent=labels[state.source]+' · Pairs '+fmt(first+1)+'–'+fmt(first+blockSize);
    $('count').textContent=matches+' pairs shared a square, '+rows+' shared a row and '+moves+' made the same final move.';
    const grid=$('grid');
    grid.replaceChildren();
    for(const [i,n] of cells.entries()){
      const {x,y}=decode(i*2);
      const tile=document.createElement('span');
      tile.textContent=n;
      tile.title='Row '+y+', column '+x+' · '+n+' matches';
      tile.setAttribute('aria-label',tile.title);
      tile.style.setProperty('--level',Math.min(n/6,1));
      grid.append(tile);
    }
  }
  function strip(time){
    const wave=$('wave'),ctx=wave.getContext('2d');
    const w=wave.width,h=wave.height,gap=w/track.length;
    ctx.clearRect(0,0,w,h);
    track.forEach(({matches},i)=>{
      const size=(h-6)*matches/32;
      ctx.fillStyle=i<=time?'#f4bd7e':'#568988';
      ctx.fillRect(i*gap+gap*.1,(h-size)/2,gap*.8,size);
    });
    ctx.fillStyle='#fff5dc';
    ctx.fillRect(Math.min(w-3,time/duration*w),0,3,h);
  }
  function trackFor(mode){
    if(!tracks.has(mode))tracks.set(mode,makeTrack(experiment(record,mode)));
    return tracks.get(mode);
  }
  function renderAt(time,exporting=false){
    const sample=signalAt(track,time,state.strength);
    let left;
    if(state.split&&state.against){
      left=signalAt(trackFor(state.against),time,state.strength);
    }
    if(!broken)engine.render(state,sample,exporting,left);
  }
  function draw(now=performance.now()){
    if(!active||(!visible&&!dirty))return;
    if(!dirty&&(!player.playing||now-lastTime<25))return;
    const time=state.position=player.time();
    const index=Math.floor(wrap(time));
    if(!broken)try{
      if(player.playing)engine.adapt(now);
      renderAt(time);
    }catch(e){failed(e)}
    if(current!==index){
      current=index;
      const left=state.against?trackFor(state.against)[current].matches:'off';
      const right=track[current].matches;
      $('live').textContent=!state.strength?'Fixed settings':state.split?
        'Left '+left+' · Right '+right:right+' matches in 256 pairs';
    }
    $('clock').textContent=clock(time);
    $('seek').value=time;
    strip(time);
    lastTime=now;dirty=false;
  }
  function reveal(){
    clearTimeout(idle);panel.classList.remove('quiet');
    if(panel.matches(':fullscreen,.immersive')&&player.playing)
      idle=setTimeout(()=>panel.classList.add('quiet'),2600);
  }
  function controls(){
    state.frozen=!player.playing;
    state.position=player.time();
    $('play').setAttribute('aria-label',player.playing?'Pause':'Play');
    $('play').querySelector('path').setAttribute('d',player.playing?'M6 5h4v14H6zm8 0h4v14h-4z':'M7 4.5v15l13-7.5z');
    press($('audio'),sound);
    $('audio').querySelector('span').textContent=sound?'Sound on':'Sound off';
    $('waves').setAttribute('d',sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m0-5-5 5');
    press($('loop'),player.loop);
    reveal();dirty=true;engine?.resetRate();
  }
  function pause(){
    player.pause();controls();
  }
  async function run(){
    if(player.position>=duration)player.seek(0);
    if(sound){
      await player.play();
      if(player.silent){
        sound=false;
        if(!broken)status('Sound is unavailable in this browser. The animation still works.');
      }
    }else{
      player.silent=true;
      if(!player.playing)player.start();
    }
    controls();
  }
  function seek(t){
    player.seek(t);controls();sync();
  }
  function trace(){
    pause();inspect(Math.min(duration-1,Math.floor(state.position)));sync();
  }
  function resize(){
    $('wave').width=Math.max(1,$('wave').clientWidth*2);
    $('wave').height=70;
    dirty=true;engine?.resetRate();
  }
  function parameters(params){
    setParams(params,state);
  }
  for(const button of scenic)button.onclick=()=>{scene(button.dataset.scene);sync()};
  $('against').onchange=e=>{
    if(e.target.value==='fixed')delete state.against;else state.against=e.target.value;
    comparisonLabels();dirty=true;sync();
  };
  $('source').onchange=e=>{source(e.target.value);sync()};
  $('mix').oninput=e=>input(e.target.value/100);
  $('mix').onchange=sync;
  click('show',toggleSplit);click('split',toggleSplit);click('sides',()=>{toggleSplit();panel.scrollIntoView()});
  $('divider').oninput=e=>divide(+e.target.value);
  $('divider').onchange=sync;
  click('compare',()=>{input(state.strength?0:lastStrength);sync()});
  click('play',async()=>{if(player.playing)pause();else await run();sync()});
  click('start',async()=>{player.seek(0);await run();sync()});
  click('loop',()=>{
    const t=player.time();
    player.loop=!player.loop;
    seek(t);
  });
  click('audio',async()=>{
    const resume=player.playing;
    pause();sound=!sound;
    if(resume||sound)await run();
    else controls();
    sync();
  });
  $('seek').oninput=e=>{pause();seek(+e.target.value)};
  $('seek').onchange=()=>inspect(Math.min(duration-1,Math.floor(player.position)));
  click('reset',()=>{state.drag=[0,0];dirty=true;sync()});
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    dragging=[e.clientX,e.clientY,...state.drag];
  };
  canvas.onpointermove=e=>{
    if(!dragging||!e.isPrimary)return;
    const [x,y,dx,dy]=dragging;
    const s=2.4/Math.min(canvas.clientWidth,canvas.clientHeight);
    state.drag=[limit(dx+(e.clientX-x)*s,-1,1),limit(dy+(e.clientY-y)*s,-1,1)];
    dirty=true;
  };
  canvas.onlostpointercapture=()=>{dragging=null;sync()};
  click('inspect',trace);
  click('prev',()=>inspect(reading-1));click('next',()=>inspect(reading+1));
  click('jump',()=>{
    pause();seek(reading);
    if(location.hash==='#fx-story')history.replaceState(null,'',location.href.split('#')[0]);
    panel.scrollIntoView();
  });
  click('twins',meet);
  click('save',()=>{
    if(broken)return;
    const name='quantum-'+state.scene+'-'+state.source+'-'+state.position.toFixed(2)+'s.png';
    try{
      renderAt(state.position,true);
      canvas.toBlob(blob=>{
        if(blob)save(blob,name,'image/png');
        else status('Couldn’t save this picture. Try a smaller browser window.');
      },'image/png');
    }catch{status('Couldn’t save this picture. Try a smaller browser window.')}
    finally{dirty=true}
  });
  click('share',async()=>{
    pause();sync();
    try{
      await navigator.clipboard.writeText(location.href.split('#')[0]);
      $('share').textContent='Frame link copied';
      setTimeout(()=>$('share').textContent='Copy a link to this frame',2600);
    }catch{$('share').textContent='Copy the address from your browser'}
  });
  $('share').hidden=location.protocol==='file:';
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
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible){dirty=true;engine?.resetRate()}
  }).observe(panel);
  $('credit').textContent='These 10-qubit walks come from IBM job '+record.job_id+' on '+record.backend+'. Playing 8,192 recorded finishes at 256 pairs a second makes a 32-second loop. Playing them again uses no extra quantum time.';
  reading=Math.min(duration-1,Math.floor(state.position));
  source(state.source);input(state.strength);scene(state.scene);divide(state.split);
  if(!state.frozen&&!reduced)run();else controls();
  resize();draw();
  return {parameters,draw,enter(){active=true;resize()},leave(){active=false;pause()},guide(){trace();$('story').scrollIntoView()}};
}
