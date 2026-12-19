import {bits} from '../reef/data.mjs';
import {count,describe} from './data.mjs';

const $=id=>document.getElementById(id);
export const fmt=n=>n.toLocaleString('en-US');
export const percent=p=>(100*p).toFixed(2)+'%';

function row(table,values){
  const tr=document.createElement('tr');
  for(const value of values)tr.insertCell().textContent=value;
  document.querySelector('#'+table+' tbody').append(tr);
}

function bar(id,label,value,ratio,style=''){
  const line=document.createElement('div');
  line.className='pair-line';
  for(const s of [label,value]){
    const span=document.createElement('span');span.textContent=s;line.append(span);
  }
  const track=document.createElement('div'),fill=document.createElement('i');
  track.className='duo-bar '+style;
  fill.style.width=ratio*100+'%';
  track.append(fill);$(id).append(line,track);
}

export function planResults(plan){
  return [0,1,2,3].map(i=>{
    const left=plan[i>>1],right=plan[2+i%2];
    return {left,right,win:(left===right)===(i!==3)};
  });
}

function game(){
  const plan=[0,0,0,0],buttons=[...$('pair-plan').querySelectorAll('button')];
  function update(){
    buttons.forEach((b,i)=>{
      b.textContent=plan[i];b.dataset.one=plan[i]===1;
      b.setAttribute('aria-label',(i<2?'Your':'Your friend’s')+' answer to '+(i%2?'B':'A')+' is '+plan[i]+'. Flip answer.');
    });
    const result=planResults(plan);
    $('pair-trials').replaceChildren();
    result.forEach(({left,right,win},i)=>{
      const trial=document.createElement('div');
      trial.className='trial';
      for(const label of [['A A','A B','B A','B B'][i],i===3?'Differ':'Match',left+' & '+right,win?'✓ Win':'× Miss']){
        const span=document.createElement('span');span.textContent=label;trial.append(span);
      }
      trial.lastChild.className=win?'win':'miss';
      $('pair-trials').append(trial);
    });
    const wins=result.filter(r=>r.win).length;
    $('pair-score').textContent=wins+' of 4 wins. '+(wins===3?'That’s the best any fixed plan can do.':'Flip an answer and try for three.');
  }
  buttons.forEach((b,i)=>b.onclick=()=>{plan[i]^=1;update()});
  update();
}

export function lesson(record,{linked,independent,check},jump,shuffle){
  let index=linked.matches[0].index;
  const number=$('pair-number');
  function show(i){
    index=(i+count)%count;number.value=index+1;
    const p=linked.pairs[index];
    for(const [code,side,key] of [[p.a,'left','a'],[p.b,'right','b']]){
      const word=bits(code);
      $('pair-'+key).textContent=word.slice(0,2)+' '+word.slice(2,4)+' '+word[4];
      $('pair-'+side).textContent=describe(code);
    }
    $('pair-result').textContent=p.same?'Same square. One gold thread.':'Different squares. No thread this time.';
  }
  number.onchange=()=>{if(number.value&&number.reportValidity())show(Number(number.value)-1);else number.value=index+1};
  $('pair-prev').onclick=()=>show(index-1);
  $('pair-next').onclick=()=>show(index+1);
  $('pair-match').onclick=()=>show((linked.matches.find(e=>e.index>index)??linked.matches[0]).index);
  $('pair-jump').onclick=()=>jump(index);
  $('pair-try').onclick=shuffle;
  show(index);
  game();
  bar('check-bars','Best advance plan','75%',.75,'muted');
  bar('check-bars','IBM coin check',percent(check.fraction),check.fraction,'highlight');
  bar('check-bars','Ideal quantum pair',percent(.5+Math.SQRT2/4),.5+Math.SQRT2/4);
  $('check-count').textContent=fmt(check.wins)+' wins in '+fmt(check.total)+' rounds on the chip.';
  $('check-text').textContent='The chip won '+percent(check.fraction)+' of the rounds. That’s above the 75% ceiling for an advance plan. The score comes from a separate test of the starting coins. The threads count matches at the end of the walks.';
  check.trials.forEach(({wins,sum},i)=>{
    row('check-table',[['A + A','A + B','B + A','B + B'][i],...record.axes_degrees[i].map(n=>n+'°'),i===3?'Different':'Same',fmt(wins),fmt(sum)]);
  });
  $('check-math').textContent='The usual CHSH score is 8 times the fraction of wins, minus 4. This test scored '+check.S.toFixed(3)+'. An advance plan can reach 2. An ideal Bell pair can reach 2.828.';
  $('duo-credit').textContent='IBM job '+record.job_id+' on '+record.backend+' finished '+new Date(record.finished).toLocaleDateString('en-GB',{timeZone:'Europe/Zurich',year:'numeric',month:'long',day:'numeric'})+'. It used '+record.seconds+' seconds of quantum time. The job contained two 10-qubit walks and four 2-qubit checks, each with 8,192 shots. The coins started on physical qubits '+record.circuits[2].initial.join(' and ')+'.';
  return mixed=>{
    $('pair-bars').replaceChildren();
    document.querySelector('#duo-table tbody').replaceChildren();
    const max=Math.max(...[linked,independent,mixed].map(d=>d.totals.square));
    for(const [d,name,cls] of [[linked,'Entangled · IBM','highlight'],[independent,'Independent · IBM',''],[mixed,'Shuffled · local','muted']]){
      const n=d.totals.square;
      bar('pair-bars',name,fmt(n)+' · '+percent(n/count),n/max,cls);
    }
    $('pair-diff').textContent='The entangled recording has '+(linked.totals.square-independent.totals.square)+' more matches than the independent one. The shuffled count changes each time you mix the answers.';
    for(const [key,label] of [['square','Square'],['row','Row'],['direction','Last move']]){
      row('duo-table',[label,...[record.ideal.twins[key],linked.totals[key]/count,record.ideal.independent[key],independent.totals[key]/count,mixed.totals[key]/count].map(percent)]);
    }
  };
}
