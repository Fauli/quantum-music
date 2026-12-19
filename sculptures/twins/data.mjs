import {decode} from '../reef/data.mjs';

export const count=8192;
export const perBeat=64;
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUV';

export function readOrder(entry) {
  if(!entry||entry.order.length!==count*2||/[^0-9A-V]/.test(entry.order))throw Error('Incomplete twin recording');
  return Uint8Array.from(entry.order,c=>alphabet.indexOf(c));
}

// Fisher-Yates on the right column only. A seed keeps each new mix replayable.
export function shuffleIndex(seed) {
  const index=Uint16Array.from({length:count},(_,i)=>i);
  let state=seed>>>0;
  for(let i=count-1;i>0;i--){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    const j=Math.floor((state/4294967296)*(i+1));
    [index[i],index[j]]=[index[j],index[i]];
  }
  return index;
}

export function experiment(record,mode='twins',seed=37){
  const order=readOrder(record.recordings[mode==='shuffle'?'twins':mode]);
  const shuffled=mode==='shuffle'?shuffleIndex(seed):null;
  const hits=()=>Array(16).fill(0);
  const left=hits(),right=hits(),links=hits(),matches=[],pairs=[];
  let rows=0,directions=0;
  for(let i=0;i<count;i++){
    const j=shuffled?shuffled[i]:i;
    const a=order[i*2], b=order[j*2+1], cell=a>>1;
    const same=cell===(b>>1), together=(a&1)===(b&1);
    left[cell]++;right[b>>1]++;
    if(same){
      matches.push({time:i/256,index:i,cell,rank:links[cell]++});
    }
    if((a>>3)===(b>>3))rows++;
    if(together)directions++;
    pairs.push({a,b,same,together,rightIndex:j});
  }
  const totals={square:matches.length,row:rows,direction:directions};
  return {mode,seed,left,right,links,matches,pairs,totals};
}

export function bellTest(record){
  const trials=record.checks.map((counts,i)=>{
    const sum=Object.values(counts).reduce((a,b)=>a+b,0);
    if(Object.keys(counts).some(k=>!/^[01]{2}$/.test(k))||sum!==record.circuits[i+2].shots)
      throw Error('Incomplete coin check');
    const equal=(counts['00']||0)+(counts['11']||0);
    return {sum,wins:i===3?sum-equal:equal};
  });
  if(trials.length!==4||trials.some(t=>t.sum!==trials[0].sum))throw Error('Expected four equally sized coin checks');
  const wins=trials.reduce((n,t)=>n+t.wins,0),total=trials[0].sum*4;
  return {trials,wins,total,fraction:wins/total,S:8*wins/total-4};
}

export function describe(code) {
  const {x,y,coin}=decode(code);
  return 'Row '+y+' · Column '+x+' · '+(coin?'Down':'Up');
}

export function statistics(record) {
  const linked=experiment(record),independent=experiment(record,'independent');
  return {linked,independent,check:bellTest(record)};
}
