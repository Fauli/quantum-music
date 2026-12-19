export const suites=['eraser','wildfire','rewind'];
export const exhibits=[...suites,'rsa'];
export const sites=15, home=128, turn=6, phases=48;
export const starts={left:3,centre:7,right:11,dark:-1};
export const samples=1024;
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const ease=t=>t*t*(3-2*t);
export const fmt=n=>n.toLocaleString('en-US');
export const pct=p=>(p*100).toFixed(1)+'%';

export function decodeWords(encoded,width){
  const bytes=atob(encoded),stride=width===2?1:2;
  if(bytes.length!==stride*samples)throw Error('Incomplete IBM recording');
  return Uint16Array.from({length:samples},(_,i)=>{
    const word=bytes.charCodeAt(i*stride)+(stride===2?256*bytes.charCodeAt(i*2+1):0);
    if(word>=2**width)throw Error('Invalid measurement width');
    return word;
  });
}

export function unpack(record){
  if(record.schema!=='studio-trilogy/v1'||record.shots!==samples)
    throw Error('Unexpected recording format');
  const eraser=record.suite==='eraser';
  if(record.layout.length!==(eraser?2:sites))throw Error('Unexpected qubit count');
  const map={};
  for(const [name,spec] of Object.entries(record.experiments)){
    const words=decodeWords(spec.words,record.layout.length);
    if(eraser){
      const counts=[0,0,0,0];
      for(const word of words)counts[word]++;
      map[name]={words,counts,ideal:spec.ideal};
    }else{
      const hits=Array(sites).fill(0);
      let returns=0;
      for(const word of words){
        if(word===home)returns++;
        for(let i=0;i<sites;i++)hits[i]+=(word>>i)&1;
      }
      map[name]={words,hits,ones:hits.map(n=>n/samples),returns,rate:returns/samples,ideal:spec.ideal};
    }
  }
  return map;
}

// Bit 0 is the screen, bit 1 is the marker. The denominator changes when visitors
// select a marker, including all shots for that tag, even the dark ones.
export function sortTag(frame,tag){
  const [a,b,c,d]=frame.counts;
  const lit=tag==='a'?a:tag==='b'?c:a+c;
  const total=tag==='a'?a+b:tag==='b'?c+d:a+b+c+d;
  const [aa,bb,cc,dd]=frame.ideal;
  const prediction=tag==='a'?aa/(aa+bb):tag==='b'?cc/(cc+dd):aa+cc;
  if(!total)throw Error('Empty marker group');
  return {lit,total,rate:lit/total,prediction};
}

export function fringe(map,basis,tag){
  return Array.from({length:phases},(_,i)=>sortTag(map[basis+'-'+i],tag));
}

export function fire(map,start){
  return Array.from({length:17},(_,k)=>map[start+'-'+k]);
}
export function mirror(map,condition){
  return [...fire(map,'centre').slice(0,turn+1),
    ...Array.from({length:turn},(_,j)=>map[condition+'-'+turn+'-'+(j+1)])];
}
export function depthSweep(map,condition){
  return Array.from({length:12},(_,j)=>map[condition+'-'+(j+1)+'-'+(j+1)]);
}

export const steps={eraser:phases,wildfire:17,rewind:13};
export const timeOf=(piece,i)=>i*32/steps[piece];
export function cursor(piece,t){
  const f=clamp(t/32)*steps[piece],last=steps[piece]-1;
  const i=Math.min(last,Math.floor(f+1e-8));
  return {i,j:Math.min(i+1,last),mix:ease(clamp((f-i-.22)/.75))};
}
export const choices={
  eraser:['all','a','b'],wildfire:['left','centre','right','dark'],rewind:['clean','flip']
};
export const defaults={eraser:'all',wildfire:'centre',rewind:'clean'};
export function initial(piece,params){
  const pick=params.get('mode'),t=Number(params.get('t'));
  return {piece,mode:choices[piece].includes(pick)?pick:defaults[piece],
    basis:params.get('basis')==='path'?'path':'erase',
    t:Number.isFinite(t)?clamp(t,0,32):0,paused:params.has('t'),
    angle:piece==='rewind'&&Number.isFinite(+params.get('angle'))?+params.get('angle')%(2*Math.PI):0};
}
export function paramsFor(params,state){
  for(const k of ['mode','basis','t','angle','n','read'])params.delete(k);
  if(!state)return;
  params.set('view',state.piece);
  if(state.mode!==defaults[state.piece])params.set('mode',state.mode);
  if(state.piece==='eraser'&&state.basis==='path')params.set('basis','path');
  if(state.paused)params.set('t',String(state.t));
}
