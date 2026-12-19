import record from '../hardware/braid.json';
import {codes,score,flip,voices,duration,opening,rate} from './score.mjs';
import {BraidScene} from './scene.mjs';
import {Instrument} from './sound.mjs';

const $=id=>document.getElementById('br-'+id);
const press=(el,value)=>el.setAttribute('aria-pressed',String(value));
const fmt=n=>n.toLocaleString('en-US');
const pad=n=>String(n).padStart(2,'0');
const stamp=t=>Math.floor(t/60)+':'+pad(Math.floor(t%60));
const percent=n=>(100*n/record.shots).toFixed(2)+'%';
const label=code=>'Braid '+pad(codes.indexOf(code)+1);
const direction=d=>d==='0'?'Over':'Under';
const total=codes.reduce((n,c)=>n+score(record,c).beads.length,0);

export function mountBraid({save,reduced,params,sync}){
  let code=codes.includes(params.get('braid'))?params.get('braid'):'0000';
  let ideal=params.get('take')==='ideal',printing=params.get('printBraid')==='1';
  let song,actual,scene,active=true,spin=false,step=3,selected=1;
  const sound=new Instrument();
  let pairScores=[],pair=false,part=0,pos=0,offset=0,playing=false,busy=false,generation=0,visualBase;
  let worker,file,solo=false,marker=0,previous='';
  const buttons=[],stepButtons=[];
  const heightParam=params.get('height');
  if(['120','150','180','210'].includes(heightParam))$('height').value=heightParam+' mm';
  const get=c=>score(record,c,ideal);
  const length=()=>duration*(pair?2:1);
  function parameters(p){
    p.set('braid',code);
    if(ideal)p.set('take','ideal');
    if(printing){p.set('printBraid','1');p.set('height',String(parseInt($('height').value)))}
  }
  function selectCross(i){
    const next=flip(song.code,i);
    step=i===2?3:4;choose(next);
  }
  for(const c of codes){
    const opt=document.createElement('option');opt.value=c;opt.textContent=label(c);
    $('code').append(opt);
  }
  for(let i=0;i<4;i++){
    const btn=document.createElement('button');
    btn.innerHTML='<b>'+(i+1)+'</b><svg viewBox="0 0 20 18" aria-hidden="true"><path d="M2 3 18 15M2 15 7 11.25M13 6.75 18 3"/></svg><span></span>';
    btn.onclick=()=>selectCross(i);buttons.push(btn);$('crossings').append(btn);
  }
  for(let i=0;i<=4;i++){
    const b=document.createElement('button');b.textContent=i||'Start';
    b.onclick=()=>{step=i;lesson()};stepButtons.push(b);$('steps').append(b);
  }
  $('stat').textContent='Across all 16 braids, '+fmt(total)+' out of '+fmt(record.shots*16)+' answers differed from the prediction. That’s '+(100*total/(16*record.shots)).toFixed(2)+'%. This describes one recording on one chip.';
  $('provenance').textContent=record.backend+' · physical qubit '+record.qubit+' · '+record.finished.slice(0,10)+' UTC. One job ran 16 circuits, each with '+fmt(record.shots)+' shots. IBM charged '+record.seconds+' seconds of quantum time. Job ID '+record.job_id+'.';
  $('json').onclick=()=>save(JSON.stringify(record,null,2),'singing-braid-'+record.job_id+'.json','application/json');

  function waves(){
    $('waves').replaceChildren();
    $('mix-code').textContent=label(song.code);
    song.gains.forEach(([a,b],voice)=>{
      const sum=a+(solo?0:b),block=document.createElement('div');
      block.innerHTML='<div class="br-chord"><span>'+voices[voice]+'</span><span>'+(solo?'One copy':sum?'Reinforced':'Cancelled')+'</span></div>';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 350 74');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
      for(const [j,amp] of [a,solo?0:b,sum].entries()){
        const p=document.createElementNS(svg.namespaceURI,'path');
        let d='';
        for(let x=0;x<=350;x++){
          const v=amp*30*Math.sin(x/350*Math.PI)*Math.sin(x/350*Math.PI*(voice?24:10));
          d+=(x?'L':'M')+x+' '+(37-v).toFixed(2);
        }
        p.setAttribute('d',d);p.setAttribute('stroke',voice?'#ffc27b':'#70e1d7');p.setAttribute('fill','none');
        p.setAttribute('stroke-width',j===2?2.6:1.6);p.setAttribute('opacity',j===2?1:.37);svg.append(p);
      }
      block.append(svg);$('waves').append(block);
    });
    press($('solo'),solo);press($('together'),!solo);
  }
  function lesson(){
    const p=song.steps[step-1]??{x:0,y:0,z:1,p1:0};
    const dx=p.x*78+p.y*32,dy=-78*p.z+p.y*23;
    const dir=Math.atan2(dy,dx),end=[160+dx,102+dy];
    const wing=d=>[end[0]-11*Math.cos(dir+d),end[1]-11*Math.sin(dir+d)];
    $('arrow').setAttribute('d','M160 102L'+end+'M'+wing(.5)+'L'+end+'L'+wing(-.5));
    $('step-name').textContent=step?'After crossing '+step:'Before the braid';
    $('hint').textContent=step===0?'At the start the qubit points straight up. A reading here would give 0.':
      step===4?'The arrow points '+(p.z>0?'up':'down')+'. The ideal answer is '+p.p1+' every time.':
      'The arrow points '+(p.x?(p.x>0?'right':'left'):(p.y>0?'toward you':'away from you'))+' along the equator. A reading here would give 0 or 1 with equal odds.';
    stepButtons.forEach((b,i)=>press(b,i===step));
    $('gates').textContent='For '+song.code+', the four turns are '+Array.from(song.code,(b,i)=>
      (i===1||i===2?'Rz':'Rx')+'('+(b==='1'?'−':'+')+'90°)').join(' → ')+'. The ideal readout is '+song.ideal+'.';
  }
  function inspect(n,focus=false){
    selected=n;
    const bit=Number(actual.bits[n-1]),rare=actual.ideal!==bit;
    $('shot').value=n;$('label').textContent='Shot '+fmt(n)+' of '+fmt(record.shots);
    $('detail').innerHTML='Ideal '+actual.ideal+' · IBM <strong>'+bit+'</strong>. '+(rare?'Gold bead. An extra '+(bit?'bell':'low note')+' at '+(opening+(n-1)/rate).toFixed(3)+' seconds.':'This answer matches. It counts towards the note for its group of 128.');
    const c=$('tape').getContext('2d');
    c.clearRect(0,0,768,96);
    for(let i=0;i<record.shots;i++){
      const x=i%128*6,y=Math.floor(i/128)*6;
      c.fillStyle=Number(actual.bits[i])===actual.ideal?'#42747a':'#ffc376';c.fillRect(x,y,4.5,4.5);
    }
    c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect((n-1)%128*6-2,Math.floor((n-1)/128)*6-2,9,9);
    if(focus){
      marker=rare&&!ideal?n:0;
      if(!playing)previous='';
    }
  }
  $('shot').oninput=()=>inspect(+$('shot').value,true);
  $('skip').onclick=()=>inspect((actual.beads.find(b=>b.shot>selected)??actual.beads[0]).shot,true);
  $('hear').onclick=()=>{
    const n=selected,c=actual.code;
    ideal=false;printing=false;choose(c);inspect(n,true);
    pos=opening+(n-1)/rate-.18;top();start();
  };
  function top(){window.scrollTo(0,0)}
  function lessonAudio(single){
    pause();solo=single;waves();
    const token=generation;
    sound.start([song],0,solo?'solo':'together').then(ok=>{if(!ok&&token===generation&&active)audioError()});
  }
  $('solo').onclick=()=>lessonAudio(true);$('together').onclick=()=>lessonAudio(false);
  $('flip-three').onclick=()=>{selectCross(2);step=3;lesson()};
  function audioError(){$('error').textContent='Sound is unavailable. The animation still follows the recording.';$('error').hidden=false}
  function setSong(s){
    song=s;actual=score(record,s.code);previous='';marker=0;solo=false;
    $('code').value=s.code;
    const second=flip(code,2);
    $('cue').textContent=pair
      ? 'A · '+label(code)+'  →  B · '+label(second)+'    /    Crossing 3 changes from '+direction(code[2]).toLowerCase()+' to '+direction(second[2]).toLowerCase()+'.'
      :'Play both compares '+label(code)+' with '+label(second)+'. Only crossing 3 flips.';
    $('cue').hidden=printing;
    buttons.forEach((btn,i)=>{
      const state=direction(s.code[i]);btn.querySelector('span').textContent=state;
      btn.setAttribute('aria-label','Flip crossing '+(i+1)+', currently '+state.toLowerCase());press(btn,s.code[i]==='1');
    });
    $('counts').textContent=fmt(actual.zeros)+' zeros · '+fmt(actual.ones)+' ones';
    $('shot-code').textContent=label(s.code)+' · '+s.code;
    inspect(actual.beads[0]?.shot??1);lesson();waves();scene?.set(s);
    $('summary').innerHTML=printing?'Print '+label(code)+' · '+(ideal?'Ideal shape':'IBM recording')+' · First crossing at the base.':
      pair?'<strong>'+(part?'B · Crossing 3 flipped':'A · Original braid')+'</strong> · Two performances, one after the other. Listen for the ending.':
      ideal?'Perfect prediction · Always '+s.ideal+'. Switch to IBM replay to hear the '+actual.beads.length+' extra notes.':
      '<strong>'+s.beads.length+' gold beads</strong> · '+s.beads.length+' of '+fmt(record.shots)+' answers differed ('+percent(s.beads.length)+'). Tap a bead or drag to turn.';
  }
  function transport(){
    const p=$('play');p.setAttribute('aria-label',playing?'Pause braid':'Play braid');
    p.querySelector('path').setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4.5v15l13-7.5z');
    press($('pair'),pair);$('pair').textContent=pair?'Exit pair':'Play both';
    $('time').max=length();$('time').value=pos;
    $('stamp').textContent=stamp(pos)+' / '+stamp(length());
  }
  function pause(){
    generation++;playing=busy=false;sound.stop();transport();
  }
  function choose(c){
    pause();pos=offset=0;pair=false;part=0;code=c;
    worker?.terminate();worker=null;file=null;resume=false;
    $('stage').classList.toggle('br-solid',printing);
    $('audio').hidden=$('crossings').hidden=printing;
    $('print-info').hidden=$('print-bar').hidden=!printing;
    press($('print'),printing);press($('ideal'),ideal&&!printing);press($('ibm'),!ideal&&!printing);
    setSong(get(code));transport();
    if(printing)prepare();
    sync();draw();
  }
  function prepare(){
    worker?.terminate();file=null;$('download').disabled=true;
    $('size').textContent='Joining the three strands and the base…';
    const height=parseInt($('height').value);
    const fail=()=>{$('size').textContent='Could not build the model. Try reopening the print view.';worker?.terminate();worker=null};
    try{
      const url=URL.createObjectURL(new Blob([BRAID_WORKER],{type:'text/javascript'}));
      worker=new Worker(url);URL.revokeObjectURL(url);
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(data.error){fail();return}
        worker.terminate();worker=null;file=data;scene?.print(file);
        const {x,y,z}=file.size;
        $('size').textContent=[x,z,y].map(n=>n.toFixed(1)).join(' × ')+' mm · '+fmt(file.indices.length/3)+' triangles';
        $('download').disabled=false;
      };
      worker.postMessage({score:song,height});
    }catch{fail()}
  }
  $('height').onchange=()=>{prepare();sync()};
  $('download').onclick=()=>{if(file)save(file.stl,'singing-braid-'+code+'-'+(ideal?'ideal':record.job_id)+'-'+parseInt($('height').value)+'mm.stl','model/stl')};
  function showPart(){
    const next=Number(pair&&pos>=duration);
    if(part!==next){part=next;setSong(pairScores[part])}
  }
  async function start(){
    if(busy||printing)return;
    if(pos>=length())pos=0;
    busy=true;marker=0;$('error').hidden=true;
    const token=++generation;showPart();offset=pos;
    const ok=await sound.start(pair?pairScores:[song],pos);
    if(token!==generation)return;
    visualBase=ok?null:performance.now();if(!ok)audioError();
    busy=false;playing=true;transport();
  }
  function compare(){
    printing=false;choose(code);pair=true;
    pairScores=[song,get(flip(code,2))];setSong(song);transport();start();
  }
  $('pair').onclick=()=>pair?choose(code):compare();
  $('demo').onclick=()=>{top();compare()};
  $('play').onclick=()=>playing||busy?pause():start();
  $('restart').onclick=()=>{pause();pos=0;start()};
  $('level').oninput=()=>sound.level(+$('level').value);
  let resume=false;
  $('time').oninput=()=>{
    const t=+$('time').value;resume=resume||playing;pause();pos=t;marker=0;showPart();transport();draw();
  };
  $('time').onchange=()=>{if(resume)start();resume=false};
  $('code').onchange=()=>choose($('code').value);
  $('next').onclick=()=>choose(codes[(codes.indexOf(song.code)+1)%16]);
  $('prev').onclick=()=>choose(codes[(codes.indexOf(song.code)+15)%16]);
  $('ibm').onclick=()=>{ideal=false;printing=false;choose(song.code)};
  $('ideal').onclick=()=>{ideal=true;printing=false;choose(song.code)};
  $('print').onclick=()=>{printing=true;choose(song.code)};
  $('spin').onclick=()=>press($('spin'),spin=!spin);
  $('reset').onclick=()=>{press($('spin'),spin=false);scene?.reset()};
  $('more').onclick=()=>scene?.changeZoom(1.2);
  $('less').onclick=()=>scene?.changeZoom(1/1.2);
  $('share').onclick=async()=>{
    const url=new URL(location.href);
    if(url.protocol==='file:'){url.href='https://i-am-the-snail.ch/quantum/'}
    url.hash='';url.search='';url.searchParams.set('view','braid');parameters(url.searchParams);
    url.searchParams.set('braid',song.code);
    try{await navigator.clipboard.writeText(url.href);$('share').textContent='Copied ✓';setTimeout(()=>$('share').textContent='Copy link',1700)}
    catch{window.prompt('Copy this braid link',url.href)}
  };
  function timeline(){
    const canvas=$('wave'),w=canvas.clientWidth*2,h=90;
    if(!w)return;
    if(canvas.width!==w){canvas.width=w;canvas.height=h}
    const g=canvas.getContext('2d'),scale=w/length();g.clearRect(0,0,w,h);
    for(let j=0;j<=(pair?1:0);j++){
      const s=pair?pairScores[j]:song;
      for(let x=0;x<duration*scale;x+=6){
        const t=x/scale,k=t<opening?(t+.4)%.8:(t-opening)%.5;
        const amp=t>opening+8?Math.exp(-(t-opening-8)*3):(.14+.82*Math.exp(-k*5))*(.7+.26*Math.sin(x*1.8));
        g.fillStyle=t+duration*j<=pos?'#a2ebdf':t<opening?'#79989f':'#437378';
        g.fillRect(x+duration*j*scale,h/2-amp*36,3,amp*72);
      }
      g.fillStyle='#ffc47e';
      for(const b of s.beads)g.fillRect((b.time+duration*j)*scale,12,3.4,66);
      if(j)g.fillRect(duration*scale,0,2,90);
    }
    g.fillStyle='#fff6d9';g.fillRect(Math.min(w-3,pos*scale),0,3,h);
  }
  function draw(){
    if(!active||!song)return;
    if(playing){
      pos=Math.min(length(),offset+(visualBase==null?sound.elapsed:(performance.now()-visualBase)/1000));
      showPart();
      if(pos>=length())pause();
    }
    const t=pos-part*duration;
    const reading=t>=opening&&t<opening+8;
    const shot=Math.min(record.shots,Math.max(1,Math.floor((t-opening)*rate)+1));
    const current=reading?song.beads.findLast(b=>b.shot<=shot&&shot-b.shot<54):null;
    const stage=t<opening?Math.floor(t/.8):-1;
    const highlight=playing||pos>0&&pos<length();
    const status=printing?'Print preview':marker?'Shot '+fmt(marker):
      highlight&&stage>=0?'Crossing '+(stage+1)+' · '+direction(song.code[stage]):voices[song.ideal];
    const detail=printing?(file?'Solid STL · Base down':'Preparing model…'):
      marker?'IBM '+song.bits[marker-1]+' · Ideal '+song.ideal:
      reading?(ideal?'Ideal answer '+song.ideal:current?'Gold bead · Shot '+fmt(current.shot):'Shot '+fmt(shot)+' / 2,048'):
      pair?(part?'Third crossing reversed':'Original crossings'):
      ideal?'Predicted answer '+song.ideal:fmt(record.shots-song.beads.length)+' of 2,048 matched';
    const key=status+detail+song.code;
    if(previous!==key){
      $('chip').textContent=(pair?(part?'B · 2 of 2':'A · 1 of 2'):(ideal?'Ideal model':'IBM Kingston'))+'  /  '+song.code;
      $('now').textContent=status;$('counter').textContent=detail;
      buttons.forEach((b,i)=>b.classList.toggle('br-lit',highlight&&stage===i));
      previous=key;
    }
    if(!printing){
      if(playing){$('time').value=pos;$('stamp').textContent=stamp(pos)+' / '+stamp(length())}
      if(playing||lastPos!==pos||lastSong!==song||lastWidth!==$('wave').clientWidth){
        lastPos=pos;lastSong=song;lastWidth=$('wave').clientWidth;timeline();
      }
    }
    if(inFrame)scene?.render({spin,active:playing,selected:marker||current?.shot,head:!highlight||reduced?-2:t<opening?t/opening:(t-opening)/8});
  }
  let lastPos,lastSong,lastWidth,inFrame=true;
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{inFrame=entry.isIntersecting}).observe($('canvas'));
  }
  try{
    scene=new BraidScene($('canvas'),reduced,selectCross,n=>{pause();inspect(n,true)});
  }catch(e){$('fallback').hidden=false;console.warn('Braid WebGL unavailable',e)}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide',pause);
  choose(code);
  return {parameters,draw,guide:()=>$('guide').scrollIntoView(),
    enter(){active=true;scene?.resize();draw()},
    leave(){active=false;pause()}};
}
