import {landingMaps,svg} from './story.mjs';

const $=id=>document.getElementById(id);
const pct=p=>(p*100).toFixed(1)+'%';
const TAU=2*Math.PI;
const target=2*8+4;

// Only two paths reach (4,2) on the second turn, both ending coin-down.
// From (2,4) take R,D,R,D. From (6,4) take L,D,L,D. The initial
// coin is (1,i)/sqrt(2). Factoring out the common phase of the first
// path leaves an extra quarter turn on the second, plus its source phase.
export function arrivals(angle,phase){
  const a=angle*TAU/360;
  const left=Math.sin(a)**3/2,right=Math.cos(a)**3/2,offset=(phase+90)*TAU/360;
  return combine(left,right,offset);
}

function combine(left,right,offset){
  const ordinary=left**2+right**2;
  return {left,right,offset,ordinary,quantum:ordinary+2*left*right*Math.cos(offset)};
}

const cx=x=>43+44*x,cy=y=>330-44*y;
function grid(id) {
  const board=$(id),cells=[],dots=svg('g',{'aria-hidden':true});
  for(let i=0;i<8;i++){
    board.append(svg('text',{x:cx(i),y:368},i),svg('text',{x:12,y:cy(i)+5},i));
  }
  const tiles=svg('g'),paths=svg('g',{class:'routes'}),labels=svg('g');
  board.append(tiles,paths,dots,labels);
  for(let i=0;i<64;i++){
    const x=cx(i%8),y=cy(i>>3);
    const tile=svg('rect',{x:x-20,y:y-20,width:40,height:40,rx:5});
    const value=svg('text',{x,y:y+4,class:'chance'});
    tiles.append(tile);labels.append(value);
    cells.push({tile,value});
  }
  function paint(map,turn,kind) {
    const desc=[];
    paths.replaceChildren();dots.replaceChildren();
    for(const [i,{tile,value}] of cells.entries()){
      const p=map[i];
      tile.setAttribute('fill',p>0?'currentColor':'#142930');
      tile.setAttribute('fill-opacity',p>0?Math.min(.81,.13+4.8*p):1);
      tile.classList.toggle('focus-cell',turn===1?(i===27||i===29):turn===2?i===target:turn===3&&(i===25||i===27));
      value.textContent=p>0?pct(p):'';
      value.classList.toggle('dark',p>.106);
      if(p>0)desc.push('row '+(i>>3)+' column '+(i%8)+' '+pct(p));
    }
    if(turn===2){
      for(const [x,dir] of [[2,1],[6,-1]]){
        const start=cx(x)+dir*16,via=cx(x+dir);
        const points=[[start,cy(4)+14],[via,cy(4)+14],[via,cy(3)],[cx(4),cy(3)],[cx(4),cy(2)-11]];
        paths.append(svg('polyline',{points:points.join(' ')}));
        paths.append(svg('circle',{cx:start,cy:cy(4)+14,r:3.5}));
      }
    }
    board.setAttribute('aria-label',kind+', turn '+turn+'. '+desc.join('. '));
  }
  // Show the two separate instructions in a turn. The dots mark candidate
  // paths, not independent particles. Clones cross the periodic left edge.
  function routes(map,turn){
    paths.replaceChildren();dots.replaceChildren();
    const markers=[];
    map.forEach((p,i)=>{
      if(!p)return;
      for(const dx of [-1,1])for(const dy of [-1,1]){
        const col=i%8;
        const offsets=col+dx<0?[0,8]:col+dx>7?[0,-8]:[0];
        for(const offset of offsets){
          const follow=dy===-1&&((turn===0&&col+dx===4-dx)||(turn===1&&col+dx===4&&(i>>3)===3));
          const dot=svg('circle',follow?{r:8,fill:'#ffd68d',stroke:'#091517','stroke-width':2}:{r:4.5,fill:'currentColor',opacity:.72});
          if(follow)dots.append(dot);else dots.prepend(dot);
          markers.push({dot,x:col+offset,y:i>>3,dx,dy});
        }
      }
    });
    return t=>{
      const ease=k=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,k)));
      labels.setAttribute('opacity',String(1-ease(4*t)));
      for(const {dot,x,y,dx,dy} of markers){
        const col=x+dx*ease(t*2);
        dot.setAttribute('visibility',col>=-.5&&col<=7.5?'visible':'hidden');
        dot.setAttribute('cx',cx(col));dot.setAttribute('cy',cy(y+dy*ease(t*2-1)));
      }
    };
  }
  return {paint(...args){labels.removeAttribute('opacity');paint(...args)},routes};
}

function waveDiagram(){
  const paths=[],root=$('waves');
  let last,frame;
  for(const [i,text] of ['From the left','From the right','Together'].entries()){
    const y=35+[0,69,151][i];
    const path=svg('path',{class:'wave-'+i});
    root.append(svg('text',{x:0,y:y+5},text),svg('line',{x1:112,x2:435,y1:y,y2:y}),path);
    paths.push({y,path});
  }
  function draw({left,right,offset,ordinary,quantum}){
    last=offset;
    const curves=['','',''];
    for(let i=0;i<=172;i++){
      const t=TAU*2*i/172,a=left*Math.sin(t),b=right*Math.sin(t+offset);
      [a,b,a+b].forEach((v,k)=>{curves[k]+=(i?' L':'M')+(112+i*1.87).toFixed(1)+' '+(paths[k].y-140*v).toFixed(2)});
    }
    paths.forEach(({path},k)=>path.setAttribute('d',curves[k]));
    const max=(left+right)**2;
    for(const [key,p] of [['ordinary',ordinary],['quantum',quantum]]){
      $(key+'-bar').style.width=(100*p/max)+'%';
      $(key+'-odds').textContent=pct(p);
    }
  }
  // Slide the second wave through its actual phase, recomputing its sum and
  // the probability throughout. Interpolating SVG shapes would change its height.
  return (arrival,reduced)=>{
    cancelAnimationFrame(frame);
    if(reduced||last==null||last===arrival.offset){draw(arrival);return}
    const start=performance.now(),from=last;
    function slide(now){
      const t=Math.min(1,Math.max(0,(now-start)/700));
      const offset=from+(arrival.offset-from)*(.5-.5*Math.cos(Math.PI*t));
      draw(combine(arrival.left,arrival.right,offset));
      if(t<1)frame=requestAnimationFrame(slide);
    }
    frame=requestAnimationFrame(slide);
  };
}

export function setupBoard(){
  const boards=[grid('normal-grid'),grid('quantum-grid')],wave=waveDiagram();
  const steps=[...$('walk-steps').children],phases=[...$('phases').children];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let turn=0,phase=90,run,maps,comparison=false,playing=false,frame,wait,transition,pausedAt,started,stopAt=3,paused=false;
  const source=()=> 'IBM '+run.number;
  function refresh(){
    maps=Array.from({length:4},(_,i)=>landingMaps(run,i,phase));
    const contributions=arrivals(run.data.recipe.angle,phase);
    wave(contributions,reduced.matches);
    const description=phase===90?'A crest meets a dip. The waves nearly cancel.':phase===270?'The crests line up. The waves build each other up.':'The two waves arrive a quarter cycle apart. The odds match the ordinary walk here.';
    $('wave-result').textContent=description+' On turn 2 the chance of landing here is '+pct(contributions.quantum)+'.';
    phases.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.phase)===phase)));
  }
  function paint(){
    const data=maps[turn],a=comparison?data.ideal:data.ordinary,b=comparison?data.recorded:data.ideal;
    const caption=$('walk-caption');
    const left=comparison?'Reef prediction':'Ordinary walk',right=comparison?source():'Quantum walk';
    $('left-kind').textContent=left;$('right-kind').textContent=right;
    $('compare-walk').textContent=comparison?'Back to both walks':'Compare with '+source();
    boards[0].paint(a,turn,left);boards[1].paint(b,turn,right);
    steps.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===turn)));
    for(const [key,map] of [['left-read',a],['right-read',b]]){
      $(key).textContent=turn===0?(key==='left-read'?'One of two starts, chosen at random':'One walker, waves from both starts'):
        turn===1?'Eight possible squares':turn===2?'Gold square · '+pct(map[target]):'Row 3 · '+pct(map[25])+' and '+pct(map[27]);
    }
    caption.textContent=comparison?
      'Here’s where the '+run.data.shots.toLocaleString('en-US')+' walks on the chip actually ended. This comparison uses the original reef setting. The gaps here include sampling variation and hardware effects.':
      turn===0?'Start on row 4, at column 2 or 6. On the left a coin picks one start and one route. On the right both starts send out waves. Watch the gold dots.':
      turn===1?'So far the boards match. The two highlighted routes are still apart. Next they’ll both move inwards and down.':
      turn===2?(phase===90?'Two routes meet at the gold square. In the quantum walk they almost cancel. See how the square above it on row 6 gets brighter?':
        phase===270?'The waves arrive together this time. The gold square is almost twice as likely as it is with ordinary coins.':
        'The waves arrive a quarter cycle apart. The odds still match at every square. One more turn changes that.'):
        'Look at the two outlined squares in row 3. They’re equally likely in the ordinary walk. In the quantum walk one becomes more likely and the other less likely.';
    $('walk-setting').textContent=comparison?'Recorded finish':phase===180?'Reef settings · Simulation':phase===90?'Demo simulation · Waves nearly cancel':'Demo simulation · Waves line up';
    buttonLabel();
  }
  function buttonLabel(){
    $('walk-play').textContent=playing?'Ⅱ Pause walks':paused?'▶ Resume walks':turn===3?'↻ Replay walks':'▶ Play both walks';
  }
  function stop(){
    cancelAnimationFrame(frame);clearTimeout(wait);
    playing=false;paused=false;transition=null;buttonLabel();
  }
  function pause(){
    if(!playing)return;
    playing=false;paused=true;pausedAt=performance.now();cancelAnimationFrame(frame);clearTimeout(wait);buttonLabel();
  }
  function animate(now){
    if(!playing||!transition)return;
    const t=reduced.matches?1:Math.min(1,Math.max(0,(now-started)/1150));
    transition.forEach(update=>update(t));
    if(t<1){frame=requestAnimationFrame(animate);return}
    transition=null;turn++;
    if(turn===stopAt)playing=false;
    paint();
    if(playing)wait=setTimeout(next,turn===2?4700:2200);
  }
  function next(){
    const data=maps[turn];
    transition=[boards[0].routes(data.ordinary,turn),boards[1].routes(data.ideal,turn)];
    started=performance.now();animate(started);
  }
  function frameBoards(){
    const controls=$('walk-play').parentElement;
    if(controls.getBoundingClientRect().top<70||$('walk-caption').getBoundingClientRect().bottom>innerHeight)
      controls.scrollIntoView({block:'start'});
  }
  $('walk-play').onclick=()=>{
    if(playing){pause();return}
    frameBoards();
    if(paused){
      paused=false;playing=true;buttonLabel();
      if(transition){
        started+=performance.now()-pausedAt;
        frame=requestAnimationFrame(animate);
      }else next();
      return;
    }
    comparison=false;turn=0;stopAt=3;playing=true;paint();next();
  };
  steps.forEach((b,i)=>b.onclick=()=>{
    stop();comparison=false;
    // Advance one turn at a time or jump straight to another snapshot.
    if(i===turn+1){
      paint();frameBoards();stopAt=i;playing=true;buttonLabel();next();
    }else{
      turn=i;paint();frameBoards();
    }
  });
  $('see-waves').onclick=()=>{
    stop();comparison=false;turn=2;paint();
    $('phases').parentElement.scrollIntoView({block:'center'});
    phases.find(b=>Number(b.dataset.phase)===phase).focus({preventScroll:true});
  };
  phases.forEach(b=>b.onclick=()=>{
    stop();phase=Number(b.dataset.phase);comparison=false;turn=2;refresh();paint();
  });
  $('compare-walk').onclick=()=>{
    stop();comparison=!comparison;phase=180;turn=3;refresh();paint();frameBoards();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  return {pause,setRun(nextRun){stop();run=nextRun;refresh();paint()}};
}
