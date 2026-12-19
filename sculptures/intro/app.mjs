import {shotEvidence, notes} from '../reef/data.mjs';
import {Performance} from '../reef/sound.mjs';

const $=name=>document.getElementById('qi-'+name);
const percent=p=>Number((p*100).toFixed(2))+'%';
const rad=a=>a*Math.PI/180;
const pressed=(btn,on)=>btn.setAttribute('aria-pressed',String(on));
export function chances(phase,measured=false){
  const p=measured ? .5 : (1+Math.cos(rad(phase)))/2;
  return [p,1-p];
}
export function pairChances(rotated){
  const matching=[.5,0,0,.5];
  return {copy:rotated?[.25,.25,.25,.25]:matching,bell:matching};
}
export function sample(count,p,random=Math.random){
  return Array.from({length:count},()=>Number(random()>=p));
}
function wave(y,offsets){
  const path=[];
  for(let x=0;x<=480;x+=2){
    const z=offsets.reduce((total,a)=>total+Math.sin(x*Math.PI/80+rad(a)),0);
    path.push((x===0?'M':'L')+x+' '+(y-25*z).toFixed(2));
  }
  return path.join(' ');
}
function receipt(run,open){
  const first=8;
  let selected=first;
  const preview=new Performance([],()=>{});
  $('hear').onclick=async()=>{
    const {voice}=shotEvidence(run,selected);
    if(voice<0)return;
    try{
      preview.ctx??=new AudioContext();
      const ctx=preview.ctx;
      await ctx.resume();
      if($('hear').hidden||$('hear').closest('main').hidden)return;
      preview.voices={ghosts:ctx.destination};
      preview.bell({voice},ctx.currentTime+.01);
    }catch{
      $('audio-error').textContent='Audio is unavailable. The note and the original digits are still visible.';
    }
  };
  const shotButtons=Array.from(run.codes.subarray(0,12),(_,i)=>{
    const b=document.createElement('button');
    b.textContent=i+1;
    const bell=shotEvidence(run,i+1).ghost;
    b.classList.toggle('bell',bell);
    b.setAttribute('aria-label','Shot '+(i+1)+(bell?', bell':''));
    b.onclick=()=>display(i+1);
    return b;
  });
  $('strip').replaceChildren(...shotButtons);
  function display(n){
    selected=n;
    const {bits,y,x,coin,voice,ghost}=shotEvidence(run,n);
    shotButtons.forEach((b,i)=>pressed(b,i+1===n));
    $('number').textContent='Shot '+n+' of 8,192';
    $('hear').hidden=!ghost;
    $('hear').textContent=ghost?'▶ Hear '+notes[voice]:'';
    $('bits').innerHTML=[[bits.slice(0,2),'Row '+y],[bits.slice(2,4),'Column '+x],[bits[4],coin?'Down':'Up']]
      .map(([code,label])=>'<div><b>'+code+'</b>'+label+'</div>').join('');
    $('note').innerHTML=ghost?
      '<strong>Bell · '+notes[voice]+'</strong>From row 4, reaching row '+y+' takes three moves '+(y===7?'up':'down')+'. The last digit says '+(coin?'down':'up')+'. That mismatch gets a bell.':
      '<strong>No bell</strong>Finishing in row '+y+' with a final move '+(coin?'down':'up')+' fits the rules. This shot adds no gold bud.';
  }
  display(first);
  $('see').onclick=()=>open(run,selected);
  $('stats').textContent='IBM '+run.number+' returned '+run.events.length+' impossible combinations in '+run.codes.length.toLocaleString('en-US')+' shots ('+percent(run.events.length/run.codes.length)+'). Other mistakes could have landed on perfectly plausible answers.';
}
function lab(){
  let p,zeros,total,tail;
  function shots(n){
    if(!n){zeros=total=0;tail=[]}
    const batch=sample(n,p);
    total+=n;
    zeros+=batch.filter(bit=>bit===0).length;
    tail=tail.concat(batch).slice(-100);
    $('samples').innerHTML=tail.map(v=>'<i class="bit'+v+'"></i>').join('')+'<i></i>'.repeat(100-tail.length);
    const ones=total-zeros;
    $('count').textContent=total===0?'No shots yet. Try one.':total===1?'First shot gave '+tail[0]+'.':
      zeros+(zeros===1?' zero':' zeros')+' and '+ones+(ones===1?' one':' ones')+' in '+total+' shots. Last result was '+tail.at(-1)+'.';
  }
  function update(){
    const angle=+$('phase').value,measured=$('measure').checked;
    [p]=chances(angle,measured);
    $('gate').textContent=$('degrees').textContent=angle+'°';
    $('mid').hidden=!measured;
    $('angles').textContent=angle+'° apart';
    for(const b of $('presets').children)pressed(b,+b.dataset.angle===angle);
    $('one').setAttribute('d',wave(41,[0]));
    $('two').setAttribute('d',wave(41,[angle]));
    for(const id of ['sum','halo'])$(id).setAttribute('d',wave(138,[0,angle]));
    $('gap').style.display=measured?'':'none';
    $('result').style.display=measured?'none':'';
    $('waves').setAttribute('aria-label',measured?'The extra measurement separates the two alternatives.':'Two waves '+angle+' degrees apart. Their combined amplitude for zero is '+Math.sqrt(p).toFixed(3)+'.');
    $('wave-caption').textContent=measured?'The extra reading prevents the two contributions from combining at the second H.':
      'Gold wave height '+Number(Math.sqrt(p).toFixed(3))+' out of 1. Square the height to get the chance of 0.';
    $('zero').textContent=percent(p);
    $('other').textContent=percent(1-p);
    $('fill').style.width=percent(p);
    $('reason').textContent=measured?'The extra reading gives either 0 or 1. Starting from either of those, H gives equal odds. Try moving the slider. The final chances stay put.':
      angle===0?'The two waves line up. Their peaks add together, so 0 is certain.':
      angle===180?'A peak meets a dip of the same size. The gold wave goes flat. There’s no chance of 0, so every shot ends in 1.':
      angle===90?'A quarter turn apart, the two waves give equal chances for 0 and 1. The same odds as a coin toss.':
      'The two waves partly cancel. A bigger angle, up to 180°, makes a final 0 less likely.';
    $('insight').textContent=measured?'Taking a measurement is a physical operation. Simply hiding the result of that reading wouldn’t undo its effect.':'This is interference. The second H combines the amplitudes before their lengths get squared. For separate ways to the same result in a coin game, the chances add. Two amplitudes can cancel. Try measuring halfway to see what happens when the alternatives can’t interfere.';
    $('predict').textContent=percent(p)+' chance of 0';
    shots(0);
  }
  $('once').onclick=()=>shots(1);
  $('many').onclick=()=>shots(100);
  $('reset').onclick=()=>shots(0);
  $('phase').oninput=$('measure').onchange=update;
  for(const b of $('presets').children)b.onclick=()=>{$('phase').value=b.dataset.angle;update()};
  update();
}
function pairs(){
  const choices=Array.from($('basis').children);
  function show(rotated){
    choices.forEach((b,i)=>pressed(b,Boolean(i)===rotated));
    const {copy,bell}=pairChances(rotated);
    $('table').innerHTML='<span>Result</span><span>Copy</span><span>Bell pair</span>'+
      ['00','01','10','11'].map((label,i)=>'<code>'+label+'</code>'+
        [copy[i],bell[i]].map(p=>'<span style="--chance:'+percent(p*2)+'">'+percent(p)+'</span>').join('')).join('');
    $('why').textContent=rotated?'After H, the copies agree half the time. The Bell pair still agrees every time. Its two ways of giving 01 cancel, as do its two ways of giving 10.':'Both preparations give 00 half the time and 11 half the time. Direct readings alone can’t tell them apart.';
  }
  choices.forEach((b,i)=>b.onclick=()=>show(Boolean(i)));
  show(false);
}
export function mountIntro(runs,open,go){
  receipt(runs.find(r=>r.data.job_id==='dcejoqd97ukc738snkrg'),open);
  lab();
  pairs();
  $('start').onclick=()=>$('qubit').scrollIntoView();
  for(const b of document.querySelectorAll('#qi-tour [data-go], #qi-pair [data-go]'))
    b.onclick=()=>go(b.dataset.go);
}
