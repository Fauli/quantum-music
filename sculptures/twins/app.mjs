import record from '../hardware/twins.json';
import {duration,bits,eventCount} from '../reef/data.mjs';
import {statistics,experiment,count} from './data.mjs';
import {lesson,percent,fmt} from './lesson.mjs';
import {TwinScene} from './scene.mjs';
import {printShape} from './shape.mjs';
import {Duet,score} from './music.mjs';

const $=id=>document.getElementById('duo-'+id);
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const click=(id,fn)=>$(id).onclick=fn;

export function mountTwins(save,reduced){
  const stats=statistics(record);
  let data=stats.linked, mixed=experiment(record,'shuffle');
  let scene,active=true,printing=false,whole=true,spin=false,job,mesh,idle;
  const player=new Duet(()=>{whole=true;last=-1;transport()});
  const status=message=>{$('status').textContent=message;$('status').hidden=!message};
  try{scene=new TwinScene($('scene'),reduced)}
  catch{status('3D is unavailable here. You can still listen, read the results and export an STL.')}
  const buttons=[...$('choices').children];
  const chart=lesson(record,stats,jump,()=>{
    change(mixed);$('player').scrollIntoView();
  });
  chart(mixed);

  function transport(){
    const running=player.playing;
    $('play').setAttribute('aria-label',running?'Pause':player.position>=duration?'Replay':'Play');
    $('play').querySelector('path').setAttribute('d',running?'M6 5h4v14H6zm8 0h4v14h-4z':'M7 4.5v15l13-7.5z');
    reveal();
  }
  function reveal(){
    clearTimeout(idle);$('player').classList.remove('quiet');
    if(player.playing&&($('player').matches(':fullscreen')||$('player').classList.contains('immersive')))
      idle=setTimeout(()=>$('player').classList.add('quiet'),3000);
  }
  function pause(){player.pause();transport()}
  async function play(restart=false){
    if(player.playing&&!restart){pause();return}
    if(restart||player.position>=duration)player.seek(0);
    whole=false;
    await player.play();
    transport();
    if(player.silent)status('Audio isn’t available here. The replay will keep going silently.');
  }
  function jump(i){
    pause();if(printing)print(false);
    if(data!==stats.linked)change(stats.linked);
    whole=false;last=-1;player.seek(i/256);transport();$('player').scrollIntoView();
  }
  let last=-1;
  function draw(){
    const time=player.time(),tick=whole?count:Math.min(count,Math.floor(time*256)+1);
    scene?.render(time,player.playing,whole,spin);
    if(last===tick)return;
    last=tick;
    const n=whole?data.matches.length:eventCount(data.matches,time);
    $('total').textContent=fmt(n)+(n===1?' thread':' threads');
    $('detail').textContent=whole?percent(n/count)+' of '+fmt(count)+' pairs':('Pair '+fmt(tick)+' of '+fmt(count));
    $('clock').textContent='0:'+String(Math.floor(time)).padStart(2,'0');
    $('seek').value=time;
    const canvas=$('score'),ctx=canvas.getContext('2d');
    const w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);
    const gap=w/player.events.length;
    player.events.forEach((e,i)=>{
      const size=3+Math.min(1,e.matches/12)*(h-4);
      ctx.fillStyle=e.time<time?'#ffc17d':e.together?'#65bcb8':'#915f5b';
      ctx.fillRect(i*gap,(h-size)/2,Math.max(1,gap*.65),size);
    });
    ctx.fillStyle='#fff';ctx.fillRect(time*w/duration-1,0,2,h);
  }
  function resize(){
    scene?.resize();
    $('score').width=$('score').clientWidth*2;
    $('score').height=76;last=-1;
  }
  function change(next){
    const resume=player.playing;
    pause();data=next;last=-1;
    player.events=score(data);
    scene?.set(data);
    $('label').textContent=data===mixed?'Local shuffle · Mix '+(data.seed-36):
      'IBM Kingston · '+(data===stats.linked?'Entangled':'Independent');
    $('source').textContent=fmt(data.matches.length)+' matches · '+percent(data.matches.length/count)+' of 8,192 pairs';
    $('tip').textContent=data===mixed?'Only the right answers switch partners. The creatures keep their shapes.':
      data===stats.linked?'Try Shuffled. Listen for the high chimes and watch the gold threads.':
      'This run starts with two independent coins. Some landings still match.';
    $('remix').hidden=data!==mixed;
    buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===data.mode));
    if(printing)makePrint();
    else if(resume)play();
    draw();
  }

  const printName=()=>'entangled-twins-'+record.job_id+'-'+data.mode+(data===mixed?'-'+data.seed:'');
  function makePrint(){
    job?.terminate();mesh=null;
    $('stl').disabled=true;
    $('size').textContent='Joining the two creatures and their bridges…';
    status('Building the finished sculpture…');
    const url=URL.createObjectURL(new Blob([PRINT_SOURCE],{type:'text/javascript'}));
    function failed(message){
      job?.terminate();job=null;mesh=null;
      status('Unable to build the sculpture. '+message);
      $('size').textContent='Try a smaller file in a desktop browser.';
    }
    try{
      const worker=job=new Worker(url);
      worker.onerror=e=>{if(job===worker)failed(e.message)};
      worker.onmessage=({data:result})=>{
        if(job!==worker)return;
        if(result.error){failed(result.error);return}
        worker.terminate();job=null;
        mesh=result;scene?.preview(mesh);
        const {x,y,z}=mesh.size;
        $('size').textContent=[x,z,y].map(v=>v.toFixed(1)).join(' × ')+' mm · width × depth × height';
        $('stl').disabled=false;status(scene?'':'3D unavailable. Your file is ready to save.');
      };
      worker.postMessage({shape:printShape(data),width:Number($('width').value)});
    }catch(e){failed(e.message)}
    finally{URL.revokeObjectURL(url)}
  }
  function print(on){
    if(printing===on)return;
    printing=on;pressed('live',!on);pressed('print',on);
    $('transport').hidden=on;$('printing').hidden=!on;
    $('player').querySelector('.water-note').hidden=on;
    if(on){pause();whole=true;player.seek(0);last=-1;makePrint()}
    else{
      job?.terminate();job=null;mesh=null;
      scene?.preview(null);status(scene?'':'3D unavailable here.');resize();
    }
  }
  function download(){
    const raw=source=>source.pairs.map(({a,b})=>bits(b)+bits(a));
    const result={...record,recordings:{twins:raw(stats.linked),independent:raw(stats.independent)},
      format:'Each ten-bit IBM string is right then left. Digests refer to the original two-symbol base-32 order, left then right.',
      selected:data.mode,totals:data.totals,coinCheck:stats.check,
      shuffle:data===mixed?{seed:data.seed,rightShots:data.pairs.map(p=>p.rightIndex+1)}:null,
      music:player.events,secondsPerBeat:.25};
    save(JSON.stringify(result,null,2),printName()+'.json','application/json');
  }

  buttons.forEach(b=>b.onclick=()=>{
    const next={twins:stats.linked,independent:stats.independent,shuffle:mixed}[b.dataset.mode];
    if(data!==next)change(next);
  });
  click('remix',()=>{mixed=experiment(record,'shuffle',mixed.seed+1);chart(mixed);change(mixed)});
  click('data',download);click('export',download);
  click('live',()=>print(false));click('print',()=>print(true));
  click('stl',()=>{if(mesh)save(mesh.stl,printName()+'-'+$('width').value+'mm.stl','model/stl')});
  $('width').onchange=makePrint;
  click('again',()=>{print(false);play(true);$('player').scrollIntoView()});
  click('play',()=>play());click('restart',()=>play(true));
  click('spin',()=>{spin=!spin;pressed('spin',spin)});
  click('reset',()=>{spin=false;pressed('spin',false);scene?.reset()});
  click('loop',()=>{player.loop=!player.loop;pressed('loop',player.loop);if(player.playing)player.seek(player.time())});
  $('volume').oninput=()=>player.setVolume(Number($('volume').value));
  $('seek').oninput=()=>{whole=false;last=-1;player.seek(Number($('seek').value));transport()};
  click('full',async()=>{
    const el=$('player');
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(el.classList.contains('immersive'))el.classList.remove('immersive');
    else try{await el.requestFullscreen()}catch{el.classList.add('immersive')}
    reveal();
  });
  for(const event of ['pointermove','pointerdown','focusin'])$('player').addEventListener(event,reveal);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$('player').classList.remove('immersive')});
  document.addEventListener('fullscreenchange',reveal);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide',pause);
  new ResizeObserver(()=>{if(active)resize()}).observe($('scene'));
  change(data);resize();draw();
  return {draw,enter(){active=true;resize()},leave(){active=false;pause()}};
}
