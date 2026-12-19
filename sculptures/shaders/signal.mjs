import {count} from '../twins/data.mjs';
import {duration} from '../reef/data.mjs';

export const blockSize=count/duration;
export const scenes=['horizon','bloom','tide'];
export const sources=['twins','independent','shuffle'];
export const limit=(x,min,max)=>Math.max(min,Math.min(max,x));
const unit=x=>limit(x,-1,1);
export const wrap=t=>((t%duration)+duration)%duration;

// One second per group of 256 *pairs*, in the order returned by the sampler.
// Every match contributes to one of sixteen channels shared by the shaders.
export function makeTrack({pairs}){
  if(pairs.length!==count)throw Error('Expected 8,192 paired walks');
  return Array.from({length:duration},(_,i)=>{
    const first=i*blockSize, cells=Array(16).fill(0);
    let matches=0,rows=0,moves=0;
    for(const {a,b} of pairs.slice(first,first+blockSize)){
      if((a>>1)===(b>>1)){matches++;cells[a>>1]++}
      if((a>>3)===(b>>3))rows++;
      if((a&1)===(b&1))moves++;
    }
    return {first,matches,rows,moves,cells};
  });
}

// RMS departure from a board with a single match per square.
// A moving, nonuniform recording supplies the relief in each world.
export const relief=cells=>Math.sqrt(cells.reduce((s,n)=>s+(n-1)**2,0)/16);

// Neutral is a deliberately fixed artwork. These ranges are visual choices.
// The last group eases towards the first to keep the loop continuous.
export function signalAt(track,seconds,strength=1){
  const t=wrap(seconds),i=Math.floor(t),u=t-i,w=u*u*(3-2*u);
  const a=track[i],b=track[(i+1)%duration];
  const blend=(x,y)=>x+w*(y-x);
  const scaled=(key,center,range)=>strength*unit((blend(a[key],b[key])-center)/range);
  return {
    index:i, weight:w,
    signal:[scaled('matches',20,12),scaled('rows',80,24),scaled('moves',135,35)],
    cells:a.cells.map((n,j)=>1+strength*(blend(n,b.cells[j])-1))
  };
}

// Opposing pairs of droplets drift through different planes around a common
// core. At the neutral input all sixteen sit completely inside that core.
export function droplets({cells,signal:[,rows,moves]},phase,[dx,dy]){
  const power=Math.min(1.16,relief(cells)*.84);
  const balls=new Float32Array(64);
  const yaw=phase*2+dx*2.6;
  const tilt=dy*2.3+.51*moves+.35*Math.sin(phase);
  for(let i=0;i<16;i++){
    const f=i/16,a=f*Math.PI*2,level=cells[i],w=phase*3+a*5;
    const r=power*(.284+.052*Math.sin(w)+.036*Math.min(5,level)+.048*moves*Math.cos(a*2));
    const orbit=a+phase+.25*Math.sin(w)+.3*rows;
    const x=r*Math.cos(orbit)*(1.13+.37*Math.sin(a*7+phase));
    const y=r*.77*Math.sin(orbit);
    const z=power*.226*Math.cos(3*a+phase*2);
    const tx=x*Math.cos(yaw)+z*Math.sin(yaw),tz=z*Math.cos(yaw)-x*Math.sin(yaw);
    const ty=y*Math.cos(tilt)-tz*Math.sin(tilt),depth=tz*Math.cos(tilt)+y*Math.sin(tilt);
    const radius=.036+.033*Math.min(4,level)+.012*Math.cos(phase*2+a*3);
    // Keep a drop inside the tracing volume, including at oblique angles.
    const scale=Math.min(1,(.716-radius)/(Math.hypot(tx,ty,depth)||1));
    const bound=.56*(1-depth*scale/1.68)-1.08*radius;
    const mx=bound*1.3;
    balls.set([mx*Math.tanh(tx*scale/mx),bound*Math.tanh(ty*scale/bound),depth*scale,radius],i*4);
  }
  return balls;
}

export function options(params){
  const read=(name,values)=>values.includes(params.get(name))?params.get(name):values[0];
  const number=(name,fallback,min,max)=>{
    const s=params.get(name);
    return s&&Number.isFinite(+s)?limit(+s,min,max):fallback;
  };
  const source=read('source',sources),against=params.get('against');
  const compare=params.has('split')&&sources.includes(against)&&against!==source;
  return {scene:read('scene',scenes),source,...(compare?{against}:{}),
    strength:number('signal',100,0,100)/100,
    position:number('frame',0,0,duration),frozen:params.has('frame'),
    split:params.has('split')?number('split',50,5,95):0,
    drag:[number('x',0,-1,1),number('y',0,-1,1)]};
}

export function setParams(params,state){
  for(const key of ['scene','source','signal','frame','x','y','split','against'])params.delete(key);
  if(!state)return;
  if(state.scene!==scenes[0])params.set('scene',state.scene);
  if(state.source!==sources[0])params.set('source',state.source);
  if(state.split)params.set('split',state.split);
  if(state.split&&state.against)params.set('against',state.against);
  if(state.strength!==1)params.set('signal',Math.round(state.strength*100));
  if(state.frozen)params.set('frame',state.position.toFixed(3));
  state.drag.forEach((n,i)=>{if(n)params.set(i?'y':'x',n.toFixed(4))});
}
