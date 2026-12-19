import job from '../hardware/periods.json';
import {examples,bits,percent,fmt,widths,recordings,comparisons,arithmetic,firstPaths} from './data.mjs';
import {instrument} from './instrument.mjs';

const $=id=>document.getElementById('rp-'+id);
function buttons(id,action){
  [...$(id).children].forEach((button,i)=>button.onclick=()=>action(i,button));
}
function press(id,index){
  [...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
}
function eight(id,action){
  $(id).replaceChildren(...Array.from({length:8},()=>document.createElement('button')));
  buttons(id,action);
}

export function mountPeriods({params,save,sync,reduced,eraser}){
  const rows=recordings(job);
  let n=params.get('n')==='21'?21:15,mode=params.get('read')==='direct'?'direct':'mix';
  let selected,step,solution,ranking;
  const key=()=>n+'-'+mode;
  const row=()=>rows[key()];
  const music=instrument($('glass'),$('play'),$('bins'),reduced);
  function inspect(i){
    selected=i;
    const {counts,probs,ideal}=row();
    press('bins',i);
    $('count').textContent='Column '+i+' ('+bits(i,3)+') · '+fmt(counts[i])+' of 4,096 shots · '+percent(probs[i])+' · ideal '+percent(ideal[i]);
  }
  eight('bins',inspect);
  function recording(){
    const mixed=mode==='mix';
    const {counts,probs,ideal}=row();
    press('number',n===15?0:1);press('mode',mixed?0:1);
    [...$('bins').children].forEach((b,i)=>{
      b.innerHTML='<strong>'+i+'</strong><span>'+percent(probs[i])+'</span>';
      b.setAttribute('aria-label','Column '+i+', '+fmt(counts[i])+' shots, '+percent(probs[i])+', ideal '+percent(ideal[i]));
    });
    inspect(selected);
    const peaks=n===15?[0,2,4,6]:[0,3,5];
    const total=peaks.reduce((a,i)=>a+counts[i],0);
    $('summary').textContent=mixed?
      fmt(total)+' of 4,096 shots ('+percent(total/job.shots)+') landed in columns '+(n===15?'0, 2, 4 and 6.':'0, 3 and 5.'):
      'The eight steps came up about equally often. The ideal share for each is 1 in 8 (12.5%).';
    $('compare').textContent=mixed?'Try it without the final mix ↑':'Try the final mix ↑';
    const spec=job.experiments[key()];
    $('meta').textContent='Showing '+n+(mixed?' with':' without')+' the final mix. IBM Kingston ran this circuit 4,096 times. Each run is called a shot. It used '+spec.qubits+' qubits ('+spec.active.join(', ')+') and '+spec.cz+' two-qubit gates. Job '+job.job_id+' on '+job.finished.slice(0,10)+' took '+job.seconds+' seconds of quantum time across all four settings.';
    shot();
    music.set(row());
  }
  function shot(){
    const i=$('index').valueAsNumber;
    if(!$('index').validity.valid){
      $('bits').textContent='';$('meaning').textContent='Choose a shot from 1 to 4,096.';return;
    }
    const word=row().data[i-1],right=word&7,left=word>>3;
    const {cycle,work,width}=examples[n];
    const remainder=cycle[work.indexOf(left)];
    $('bits').innerHTML=bits(left,width-3)+' <em>'+bits(right,3)+'</em>';
    const a=remainder===undefined?'The left bits give an unexpected code.':n===15?
      'The left four bits give the remainder '+remainder+'.':'The left two bits encode the remainder '+remainder+' (00 means 1, 01 means 4, 10 means 16).';
    const b=mode==='mix'?'After mixing, the right three bits give frequency column '+right+'. The original step can’t be read from this result.':
      'The right three bits give step '+right+'. The ideal remainder for that step is '+cycle[right%cycle.length]+'.';
    $('meaning').textContent=a+' '+b+' This shot adds one count to column '+right+'.';
  }
  function showStep(i){
    step=i;
    press('cycle',i);
    const {base,cycle}=examples[n];
    if(!i){$('equation').textContent='Step 0. Start at 1. No multiplication yet.';return}
    const last=cycle[(i-1)%cycle.length],product=last*base,rest=cycle[i%cycle.length],times=Math.floor(product/n);
    $('equation').textContent='Step '+i+'. '+last+' × '+base+' = '+product+'. '+
      (times?'Take away '+(times===1?'':times+' × ')+n+' and '+rest+' is left.':'That’s smaller than '+n+', so keep '+rest+'.')+
      (rest===1?' Back to the start!':'');
  }
  eight('cycle',showStep);
  $('step').onclick=()=>showStep((step+1)%8);
  function fit(period){
    const {ideal,gap}=ranking.find(r=>r.period===period);
    press('period',period-2);
    $('fit').innerHTML=rows[n+'-mix'].probs.map((p,i)=>
      '<span><i style="height:'+p*190+'%"></i><b style="bottom:'+ideal[i]*190+'%"></b><small>'+i+'</small></span>').join('');
    $('distance').textContent='Period '+period+' · '+percent(gap)+' gap.'+(period===ranking[0].period?' Closest of the three.':' Try another period for a closer match.');
  }
  buttons('period',i=>fit(i+2));
  $('best').onclick=()=>fit(ranking[0].period);
  eight('target',vectors);
  [...$('target').children].forEach((b,i)=>{
    b.textContent=i;b.setAttribute('aria-label','Test column '+i);
  });
  function vectors(column){
    press('target',column);
    const {arrows,chance}=firstPaths(n,column);
    const point=([x,y])=>[x*43,y*43];
    const [x,y]=point(arrows.at(-1).end);
    const marks=arrows.map(({start,end},i)=>{
      const [a,b]=point(start),[c,d]=point(end);
      const colour=['#88ebdc','#bcabff','#74bdff'][i];
      const angle=Math.atan2(d-b,c-a)*180/Math.PI;
      return '<g transform="translate('+a+' '+b+') rotate('+angle+')"><path d="M0 -3 H42 m-8 -5 l8 5 -8 5" fill="none" stroke="'+colour+'" stroke-width="2.6" stroke-linejoin="round"/></g>';
    }).join('');
    const coords=arrows.map(a=>point(a.end));
    const mid=i=>(Math.max(0,...coords.map(v=>v[i]))+Math.min(0,...coords.map(v=>v[i])))/2;
    const result=chance?'<path stroke="#ffc17d" stroke-dasharray="4 3" stroke-width="2" d="M0 0 L'+x+' '+y+'"/>':'';
    $('vectors').innerHTML='<svg viewBox="-100 -80 200 160"><g transform="translate('+(-mid(0))+' '+(-mid(1))+')">'+
      '<circle r="43" fill="none" stroke="#c9eeff1a"/>'+result+marks+
      '<circle r="4" fill="#ecf4ed"/><circle cx="'+x+'" cy="'+y+'" r="6" stroke="#ffc17d" stroke-width="2" fill="none"/></g></svg>'+
      '<div>'+arrows.map(a=>'<span>Step '+a.step+'</span>').join('')+'<span>End</span></div>';
    const observation=n===15?(chance?'The arrows line up.':'The second arrow takes you right back to the start. All four pairs cancel like this.') :
      column===0?'All three arrows line up.':chance>.08?'The arrows mostly point the same way.':'The arrows turn back on themselves. Only a short distance is left.';
    const total=rows[n+'-mix'].ideal[column];
    $('cancel').textContent='Column '+column+'. '+observation+(chance?
      ' The chance of this column with remainder 1 is '+percent(chance)+'. Counting all remainders gives '+percent(total)+'.':
      ' Ideally this column stays silent. The real chip landed here '+rows[n+'-mix'].counts[column]+' times out of 4,096.');
  }
  function lesson(){
    const {cycle,base,width}=examples[n];
    ranking=comparisons(rows,n);
    const period=ranking[0].period;
    solution=arithmetic(n,period);
    $('rule').textContent='Start at 1. Multiply by '+base+'. If the answer reaches '+n+' or more, divide by '+n+' and keep just the remainder. Repeat with that remainder. How many steps until 1 comes back?';
    $('shortcut').textContent='This circuit uses '+width+' qubits. Three label the step. '+(n===15?
      'Four hold a single 1 that moves left one place each time and wraps around at the end. That’s a shortcut for this particular multiplication.':
      'Two more label the three known remainders. That shortcut is why this example needs fewer qubits than 15.');
    [...$('cycle').children].forEach((b,i)=>{
      const r=cycle[i%cycle.length];
      b.innerHTML='<span>'+i+'</span><strong>'+r+'</strong>';
      b.setAttribute('aria-label','Step '+i+', remainder '+r);
      b.classList.toggle('rp-first',r===1);
    });
    showStep(0);fit(2);vectors(1);
    $('pairs').textContent='Follow just the steps that leave a remainder of 1. For '+n+', those are '+(n===15?'steps 0 and 4.':'steps 0, 3 and 6.')+' Try columns 1 and '+(n===15?'2':'3')+'. Each column turns the arrows by a different amount.';
    $('peaks').textContent=n===15?
      'For 15 the same remainder comes back every four steps. Divide eight columns by four and the peaks are two columns apart. Look at 0, 2, 4 and 6.':
      'For 21 the repeat takes three steps. Eight divided by three is about 2.67. The peaks sit near 0, 2.67 and 5.33. The chip can only report whole columns, so some of the light spills into neighbouring columns.';
    $('half').textContent='The closest match is a repeat every '+period+' steps. Returning to 1 means that '+base+' raised to the power '+period+' leaves remainder 1 when divided by '+n+'.';
    if(!solution)throw Error('Unexpected best fit for the recorded example');
    const {square,root,sides}=solution;
    $('square').textContent='That power is '+square+', a perfect square. '+(n===21?'Even with an odd period, this works because the starting multiplier 4 is itself a square. ':'')+
      'Subtract 1 and the result is a multiple of '+n+'. There’s a useful trick here. '+root+' × '+root+' minus 1 is exactly '+sides[0]+' × '+sides[1]+'.';
    $('work').innerHTML=base+'<sup>'+period+'</sup> = '+square+' = '+root+'²<br>'+square+' − 1 = '+(square-1)+' = '+((square-1)/n)+' × '+n+'<br>('+root+' − 1) × ('+root+' + 1) = '+sides.join(' × ');
    $('answer').replaceChildren();$('reveal').hidden=false;
  }
  $('reveal').onclick=()=>{
    const {sides,factors}=solution;
    $('answer').innerHTML=sides.map((v,i)=>'<p>Largest shared divisor of '+v+' and '+n+' → <strong>'+factors[i]+'</strong></p>').join('')+
      '<h3>'+factors.join(' × ')+' = <em>'+n+'</em></h3>';
    $('reveal').hidden=true;
  };
  function calculator(){
    const size=$('width').valueAsNumber,needed=widths(size);
    press('presets',[...$('presets').children].findIndex(b=>+b.textContent===size));
    $('width-result').textContent=needed===null?'Enter a whole number from 4 to 8,192.':
      '2 × '+fmt(size)+' + 3 = '+fmt(needed)+' ideal qubits';
  }
  $('width').oninput=calculator;
  buttons('presets',(_,b)=>{$('width').value=b.textContent;calculator()});
  buttons('number',i=>{
    n=i?21:15;selected=i?3:2;recording();lesson();sync();
  });
  function changeMode(i){mode=i?'direct':'mix';recording();sync()}
  buttons('mode',changeMode);
  $('compare').onclick=()=>{changeMode(mode==='mix'?1:0);window.scrollTo(0,0)};
  $('raw-link').onclick=()=>{$('raw').open=true;$('raw').scrollIntoView()};
  $('index').oninput=shot;
  function offset(d){
    const index=$('index');
    index.value=index.validity.valid?(index.valueAsNumber-1+d+job.shots)%job.shots+1:1;
    shot();
  }
  $('prev').onclick=()=>offset(-1);$('next').onclick=()=>offset(1);
  $('download').onclick=()=>{
    const experiments={};
    for(const [key,{words,...spec}] of Object.entries(job.experiments)){
      experiments[key]={...spec,bitstrings:Array.from(rows[key].data,x=>bits(x,spec.qubits))};
    }
    save(JSON.stringify({...job,experiments},null,2),'quantum-rsa-classroom.json','application/json');
  };
  $('again').onclick=()=>window.scrollTo(0,0);$('eraser').onclick=eraser;
  selected=n===15?2:3;
  lesson();calculator();
  return {
    parameters(p){p.set('view','rsa');if(n===21)p.set('n','21');if(mode==='direct')p.set('read','direct')},
    guide(){$('guide').scrollIntoView()},
    enter:recording,leave:music.stop,draw:music.draw
  };
}
