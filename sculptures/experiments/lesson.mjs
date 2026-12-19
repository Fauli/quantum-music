import {fire,fringe,depthSweep,pct,home,sites,turn,clamp,samples} from './data.mjs';

const $=id=>document.getElementById('ex-'+id);
const room={
  eraser:{
    question:'Can you find the <em>hidden stripes?</em>',
    intro:[
      'Choose Erase path and stop at column 25. Select Together, then Group A, then Group B. The same patch of light goes from half bright to almost dazzling to nearly dark. All three pictures use exactly the same 1,024 answers.',
      'Each shot gives two digits. One controls the light. A 0 means bright and a 1 means dark. The other digit comes from a second qubit called the marker. It puts the shot into group A or B. Each column uses a different angle between two quantum waves, called their phase difference.'],
    heading:'Sort the same <em>answers.</em>',
    detail:[
      'The first qubit has two possible routes to a bright result. The marker can tell them apart. Erase path adds an H gate to the marker before reading it. That mixes the two labels, so neither A nor B identifies a route. For A, the two waves add. For B, one wave changes sign. Where A is bright, B goes dark.',
      'Choose Keep path. This loads shots from a separate circuit that reads the marker directly. Now A and B identify the routes. The graph shows two nearly flat lines. Switching groups only sorts results. Switching the marker changes which circuit supplied them.'],
    takeaway:'Nothing travels <em>back in time.</em>',
    conclusion:'In Erase path, the two groups have opposite patterns. Put all the results back together and their peaks fill each other’s gaps. Sorting reveals a relationship that was already in the data. It can’t change an earlier answer. With just 1,024 tries per setting, even a perfect 50-50 chance rarely gives exactly 512 of each.',
    art:'The browser scatters one speck per bright answer across 48 columns and draws glowing ribbons through them. Ribbon brightness and the loudness of the glass notes follow the fraction of bright answers in the selected group. The curves and the placement of the specks within a column are artistic choices.',
    method:'A Hadamard gate splits the first qubit. A controlled X marks the paths. The phase runs from −540° through 517.5° in 22.5° steps. Another Hadamard recombines the paths. The marker is read in the X basis to erase the path or the Z basis to keep it. In the ideal eraser circuit, the bright fractions are (1 + cos φ) / 2 and (1 − cos φ) / 2. This two-qubit circuit illustrates conditional interference.',
    link:'https://arxiv.org/abs/2409.08053',title:'A more elaborate eraser experiment on quantum computers ↗'},
  wildfire:{
    question:'How far can one <em>spark</em> reach?',
    intro:[
      'Each of the 15 trees stands for one qubit. A spark means a qubit starts at 1 while all the others start at 0. Every round gives all the qubits the same small turn. Then each neighbouring pair changes the phase of their joint state.',
      'One shot ends with 15 digits. The same circuit runs 1,024 times. If tree 8 gives a 1 in 576 of those shots, its chance is about 56%. A tree that gives more ones glows hotter.'],
    heading:'Would it light up <em>anyway?</em>',
    detail:[
      'Yes, a little. Every tree gets nudged, even without a spark. Choose No spark and you’ll see some light. The useful comparison is the same tree at the same round with and without the initial flip.',
      'Read the grid from top to bottom. Each row adds one more round. Tap a square to compare that tree with and without the spark. Now move the spark to the left or right in the player and see where the warm patch goes.'],
    takeaway:'Is this a film of <em>one fire?</em>',
    conclusion:'The circuit for round 3 stops and reads the qubits after three rounds. The circuit for round 4 starts again and runs four rounds before reading. Measuring partway through could change the result. The animation fills in the motion between these separate experiments.',
    art:'Each tree has a fixed branching pattern and its own harp note. The measured fraction of ones sets the warmth, height and volume. The moon, mist, sparks and reflections are scenery. The timeline shows the average across all 15 trees.',
    method:'This is a kicked Ising chain with fixed outer neighbours. Each round applies a 30° X rotation to all 15 sites and a 90° ZZ interaction to each neighbouring pair. The fixed neighbours add a 90° Z rotation at either end. The recordings cover 0 through 16 rounds with a spark at site 4, 8, 12 or with every qubit at zero.',
    link:'https://quantum.cloud.ibm.com/docs/en/tutorials/dc-hex-ising',title:'IBM’s guide to the kicked Ising model ↗'},
  rewind:{
    question:'Can the spark find its <em>way home?</em>',
    intro:[
      'Imagine a scrambled puzzle. If you remember every twist, you can undo the last one first and work backwards. Here the puzzle is a row of 15 lights. Only the middle one starts on. After six rounds of Wildfire, the computer applies the inverse of each instruction in reverse order.',
      'There’s only one answer that counts as home. The middle qubit must be 1 and all fourteen others must be 0. Every attempt gets a triangle in the crystal. A perfect return fits its triangle back into place.'],
    heading:'Change one <em>invisible thing.</em>',
    detail:[
      'Picture two ripples. Where two crests meet, you get a bigger crest. Turn one ripple upside down and a crest meets a dip. They can cancel. That’s interference.',
      'A phase flip turns part of the quantum wave upside down. The odds of reading 0 or 1 right then stay the same. The difference shows up when the waves meet during the undo.',
      'Flip phase does this to the middle qubit at the halfway point. The two versions share the same opening. Try jumping straight to the finish, then switch between them.'],
    takeaway:'Does a longer rewind <em>always hurt?</em>',
    conclusion:'At six rounds the flip made it much harder to get home. At twelve, the flipped version won, 259 returns to 113. That’s surprising because a clean undo always works in the ideal model. On the chip even the starting pattern came back intact only 938 times out of 1,024. The results alone can’t pinpoint which errors changed the outcome.',
    art:'Each of the 1,024 attempts gets a glass triangle. If the answer differs from home, the number of wrong bits pushes its triangle farther out. Triangle 8 always shows shot 8 in the current list. Each snapshot uses fresh shots. The browser invents the movement between them. The melody runs backwards after the midpoint, and misses spread the pitches around it.',
    method:'The first six rounds use the Wildfire recording with the centre lit. Separate circuits stop after undoing one through six rounds, with and without a Z gate on site 8 at the turn. The depth chart also includes complete reversals of one through twelve rounds. The compiler kept the forward and inverse halves separate. Hardware errors can sometimes cancel in a mirror circuit.',
    link:'https://quantum.cloud.ibm.com/docs/en/tutorials/compilation-methods-for-hamiltonian-simulation-circuits',title:'IBM’s guide to mirror circuits ↗'}
};
const graphs={
  eraser:['Phase setting',48,'Bright answers by phase','A','B','All'],
  wildfire:['Round',17,'One row per round','Rarely 1','Often 1'],
  rewind:['Rounds before reversing',12,'Perfect returns by depth','Undo only','Flip phase']
};
const colors=['#64deda','#ff997b','#e8e7c5'];
function plot(piece,series,index){
  const n=series[0].length,w=430,h=192,dx=w/n;
  const cx=i=>(i+.5)*dx,cy=p=>h*(1-p);
  let html='';
  if(piece==='wildfire'){
    const cw=w/15,ch=h/n;
    series[0].forEach(({ones},j)=>ones.forEach((v,i)=>{
      const heat=clamp(v/.7);
      const color=[30+heat*225,65+heat*105,86-heat*54].map(Math.round);
      html+='<rect x="'+i*cw+'" y="'+j*ch+'" width="'+(cw-1.5)+'" height="'+(ch-1)+'" rx="1" fill="rgb('+color.join(',')+')"/>';
    }));
    html+='<rect x="0" y="'+index*ch+'" width="'+w+'" height="'+ch+'" fill="none" stroke="white" stroke-width="1.4"/>';
  }else{
    html+='<rect x="'+index*dx+'" width="'+dx+'" height="'+h+'" fill="#ffffff19"/>';
    for(let k=0;k<=4;k++)html+='<path d="M0 '+h*k/4+'h430" stroke="#77999e40"/>';
    series.forEach((data,j)=>{
      if(piece==='eraser'){
        const pts=data.map(({rate},i)=>cx(i)+','+cy(rate)).join(' ');
        html+='<polyline points="'+pts+'" fill="none" stroke="'+colors[j]+'" stroke-width="2.5"/>';
        html+='<circle cx="'+cx(index)+'" cy="'+cy(data[index].rate)+'" r="4" fill="'+colors[j]+'"/>';
      }else{
        data.forEach(({rate},i)=>{
          html+='<rect x="'+(cx(i)+(j?1:-13))+'" y="'+cy(rate)+'" width="12" height="'+h*rate+'" rx="2" fill="'+colors[j]+'"/>';
        });
      }
    });
  }
  $('chart').innerHTML=html;
}
function title(text){return '<p>'+text+'</p>'}

// <start|U† Z U|start> = P(middle=0) - P(middle=1) at the turn.
// The two weights here are ideal amplitudes for the full mirror, not
// measurements partway through it. The IBM bars above stay independent.
function explainEcho(depth,p,rate){
  const diff=Math.abs(1-2*p);
  for(const b of $('presets').children)b.setAttribute('aria-pressed',String(Number(b.dataset.depth)===depth));
  $('echo').innerHTML='<span class="micro">Ideal simulation · '+depth+(depth===1?' round':' rounds')+' out</span>'+
    '<p>In the simulation, the middle qubit has a '+pct(p)+' chance of reading 1 at the turn. Here’s how that predicts the ending.</p>'+
    '<div class="ex-wave"><span style="width:'+pct(1-p)+'"></span><span style="width:'+pct(p)+'"></span></div>'+
    '<p>Undo only. Both parts of the wave add together. '+pct(1-p)+' plus '+pct(p)+' gives a full wave.</p>'+
    '<div class="ex-wave cancel"><span style="width:'+pct(diff)+'"></span></div>'+
    '<p>Flip phase. Now the two parts pull against each other. Just '+pct(diff)+' of the wave is left. Multiply that fraction by itself to get the chance of a perfect return, '+pct(rate)+'.</p>';
}

export function lesson(piece,map,record,read,jump){
  const item=room[piece],isFire=piece==='wildfire',isLight=piece==='eraser';
  const [label,n,description,...keys]=graphs[piece];
  const toIndex=i=>i+(isFire?0:1);
  const legend=isFire?['#7eafc8','#ffaa20']:colors;
  $('lesson').innerHTML='<div class="opening"><h2>'+item.question+'</h2>'+item.intro.map(title).join('')+'</div>'+
    '<div class="lesson"><article><h3>'+item.heading+'</h3>'+item.detail.map(title).join('')+'</article>'+
    '<div class="duo-card ex-graph"><span class="micro">'+description+'</span>'+
    '<svg role="img" id="ex-chart" viewBox="0 0 430 192" aria-label="'+description+'"></svg>'+
    '<div class="ex-key">'+keys.map((k,i)=>'<span style="color:'+legend[i]+'">'+k+'</span>').join('')+'</div>'+
    '<label>'+label+' <output id="ex-index"></output><input id="ex-step" aria-label="'+label+'" type="range" min="0" max="'+(n-1)+'"></label>'+
    (isFire?'<label>Tree <output id="ex-tree"></output><input type="range" aria-label="Tree" id="ex-site" min="0" max="14" value="7"></label>':'')+
    '<p id="ex-compare" aria-live="polite"></p><p id="ex-ideal" class="pair-note"></p>'+
    '<button class="text" id="ex-jump">'+(piece==='rewind'?'See the six-round finish ↑':'Show this moment ↑')+'</button></div></div>'+
    (piece==='rewind'?'<div class="lesson"><article><h3>Why does the <em>flip matter?</em></h3><p>During the undo, two parts of the wave can bring the spark home. One comes from all the patterns where the middle light was off at the turn. The other comes from all the patterns where it was on.</p><p>Try two rounds, then six. When those two parts are nearly equal, flipping one wipes out almost the whole wave.</p></article><div class="duo-card"><div class="tabs" id="ex-presets" role="group" aria-label="Compare depth"><button data-depth="2">2 rounds</button><button data-depth="6">6 rounds</button><button data-depth="12">12 rounds</button></div><div id="ex-echo" aria-live="polite"></div></div></div>':'')+
    '<div class="lesson ex-take"><article><h3>'+item.takeaway+'</h3><p>'+item.conclusion+'</p></article>'+
    '<article><h3>How does it become <em>art?</em></h3><p>'+item.art+'</p></article></div>';
  $('method').textContent=item.method;
  $('reference').textContent=item.title;$('reference').href=item.link;
  $('credit').textContent='IBM job '+record.job_id+' ran on '+record.backend+' on '+new Date(record.finished).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Zurich'})+'. '+(isLight?'The two-qubit experiment':'Wildfire and Rewind together')+' used '+record.seconds+' seconds of quantum time. The job contains '+Object.keys(record.experiments).length+' circuits.';
  let idx=isLight?24:isFire?12:5;
  let series,shot=0,frame;
  function select(index){
    idx=clamp(index,0,n-1);
    $('step').value=idx;$('index').textContent=toIndex(idx);
    const {mode,basis}=read();
    plot(piece,isFire&&mode==='dark'?[series[1]]:series,idx);
    const [a,b,c]=series.map(line=>line[idx]);
    if(isLight){
      $('compare').textContent='A lit up '+a.lit+' of '+a.total+' times ('+pct(a.rate)+'). B lit up '+b.lit+' of '+b.total+' times ('+pct(b.rate)+'). Together that’s '+c.lit+' of 1,024 ('+pct(c.rate)+').';
      $('ideal').textContent=(basis==='erase'?'Erase path':'Keep path')+' · '+(idx-24)*22.5+'°. The ideal prediction is '+pct(a.prediction)+' for A and '+pct(b.prediction)+' for B.';
    }else if(isFire){
      const k=+$('site').value;
      $('tree').textContent=k+1;
      const source=mode==='dark'?'the centre':'the '+mode;
      $('compare').textContent='At round '+idx+', tree '+(k+1)+' read 1 in '+a.hits[k]+' of 1,024 attempts ('+pct(a.ones[k])+') with a spark at '+source+'. With no spark it did so '+b.hits[k]+' times ('+pct(b.ones[k])+').';
      $('ideal').textContent='The grid shows '+(mode==='dark'?'no spark':'the selected spark')+'. Ideal predictions for this tree are '+pct(a.ideal.ones[k])+' with the spark and '+pct(b.ideal.ones[k])+' without.';
    }else{
      $('compare').textContent='After '+(idx+1)+(idx?' rounds':' round')+' out and back, '+a.returns+' of 1,024 attempts returned home ('+pct(a.rate)+'). With the flip, '+b.returns+' returned ('+pct(b.rate)+').';
      $('ideal').textContent='A perfect chip would return home '+pct(a.ideal.home)+' of the time without a flip and '+pct(b.ideal.home)+' with it. The player follows the six-round experiment.';
      explainEcho(idx+1,map['centre-'+(idx+1)].ideal.ones[7],b.ideal.home);
    }
  }
  function shotAt(k){
    shot=(k+samples)%samples;
    $('shot').value=shot+1;
    const word=frame.words[shot];
    $('bits').textContent=word.toString(2).padStart(isLight?2:sites,'0');
    if(isLight){
      $('meaning').textContent='The first digit is the marker, '+(word&2?'B':'A')+'. The second digit is the screen. A zero lights it up. This attempt was '+(word&1?'dark.':'bright.');
    }else{
      const on=Array.from({length:sites},(_,q)=>q+1).filter(q=>(word>>(q-1))&1);
      $('meaning').textContent='Read right to left, starting with site 1. '+(on.length?'A 1 appears at '+on.join(', ')+'.':'Every site showed 0.')+(isFire?'':word===home?' This triangle fits.':' This triangle drifts away.');
    }
  }
  function update(i,inspect=false){
    const {mode,basis}=read();
    let key;
    if(isLight){
      series=['a','b','all'].map(tag=>fringe(map,basis,tag));
      key=basis+'-'+i;
      $('source').textContent='Setting '+(i+1)+' · '+(basis==='erase'?'Erase path':'Keep path')+'. Both marker groups are here. Each shot is a fresh pair of answers.';
    }else if(isFire){
      series=[fire(map,mode==='dark'?'centre':mode),fire(map,'dark')];
      key=mode+'-'+i;
      $('source').textContent='Round '+i+' · '+(mode==='dark'?'No spark':'Spark at the '+mode)+'. One shot gives the result for all 15 trees.';
    }else{
      series=['clean','flip'].map(label=>depthSweep(map,label));
      key=i<=turn?'centre-'+i:mode+'-6-'+(i-turn);
      $('source').textContent=(i<=turn?'Forward round '+i:'Reverse round '+(i-turn)+(mode==='flip'?' after the phase flip':' without the flip'))+'. The home pattern is 000000010000000.';
    }
    frame=map[key];
    $('find').textContent=isLight?'Find a bright shot →':isFire?'Find a shot with the centre lit →':'Find a perfect return →';
    $('find').hidden=!frame.words.some(match);
    shotAt(0);
    select(inspect&&(isLight||isFire)?i:idx);
  }
  function match(x){return isLight?!(x&1):isFire?!!(x&home):x===home}
  if(piece==='rewind')for(const b of $('presets').children)b.onclick=()=>select(Number(b.dataset.depth)-1);
  $('step').oninput=e=>select(+e.target.value);
  if(isFire)$('site').oninput=()=>select(idx);
  $('chart').onclick=e=>{
    const r=$('chart').getBoundingClientRect();
    if(isFire)$('site').value=clamp(Math.floor((e.clientX-r.left)/r.width*15),0,14);
    select(Math.floor(n*(isFire?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width)));
  };
  $('jump').onclick=()=>jump(isLight||isFire?idx:12);
  $('prev').onclick=()=>shotAt(shot-1);
  $('next').onclick=()=>shotAt(shot+1);
  $('shot').onchange=e=>shotAt(e.target.value&&e.target.reportValidity()?Number(e.target.value)-1:shot);
  $('find').onclick=()=>{
    for(let j=1;j<=samples;j++){
      const next=(shot+j)%samples;
      if(match(frame.words[next])){shotAt(next);return}
    }
  };
  return update;
}
