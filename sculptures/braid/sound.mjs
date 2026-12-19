import {duration,opening,rate} from './score.mjs';

// The first four plucks never change. One arpeggio note for the majority
// of each 128-shot block, plus an individually timed note for each exception.
const motifs=[[38,45,53,57,62,57,53,45],[74,81,86,90,93,90,86,81]];
export function music(score){
  const notes=[62,69,76,69].map((key,i)=>({key,time:.4+.8*i,pan:-.54+i*.36,level:.11,voice:2}));
  for(let i=0;i<score.bits.length;i+=128){
    const block=score.bits.slice(i,i+128);
    const voice=Number(Array.from(block).reduce((a,b)=>a+Number(b),0)>block.length/2);
    const j=i/128;
    notes.push({time:opening+i/rate,key:motifs[voice][j%8],pan:.35*Math.sin(j),level:voice?.052:.11,voice});
  }
  for(const b of score.beads)notes.push({time:b.time,key:(b.bit?[74,81,86,88]:[38,45,50,57])[b.shot%4],pan:b.t*1.4-.7,
    level:b.bit?.067:.14,voice:b.bit,shot:b.shot});
  return notes;
}

export class Instrument{
  constructor(){this.cache=new Map();this.volume=.7;this.token=0}
  stop(){
    this.token++;
    if(this.bus){
      const old=this.bus;
      old.gain.setTargetAtTime(0,this.ctx.currentTime,.012);
      for(const node of this.sources)node.stop(this.ctx.currentTime+.07);
      setTimeout(()=>old.disconnect(),100);this.bus=null;
    }
  }
  level(v){
    this.volume=v;
    this.bus?.gain.setTargetAtTime(v,this.ctx.currentTime,.01);
  }
  // Render reusable stereo samples in memory. The second copy of each
  // ending shares the same sample clock, even after a seek or pause.
  buffer(voice,key){
    const id=voice+'-'+key;
    if(this.cache.has(id))return this.cache.get(id);
    const sr=this.ctx.sampleRate,hz=440*2**((key-69)/12);
    const n=Math.floor(sr*[2.45,1.95,1.7][voice]);
    const buf=this.ctx.createBuffer(1,n,sr),out=buf.getChannelData(0);
    const parts=[
      [[1,1],[1.004,.5],[.996,.29],[2,.48],[3,.25],[4.002,.17],[5,.09],[6.02,.07]],
      [[1,1],[2.001,.4],[3.006,.17],[4.18,.075],[6.8,.042]],
      [[1,1],[.5,.48],[2,.3],[3.006,.16],[4,.04]]
    ][voice];
    for(let i=0;i<n;i++){
      const t=i/sr,p=2*Math.PI*hz*t+(voice===0?.085*Math.sin(32*t):0);
      let v=0;
      for(let k=0;k<parts.length;k++)v+=parts[k][1]*Math.sin(parts[k][0]*p)*Math.exp(-t*k*.47);
      out[i]=v*(1-Math.exp(-t*(voice?178:17)))*Math.exp(-t*[1.24,2.2,3.4][voice])*Math.min(1,(n-i)/(.26*sr));
    }
    this.cache.set(id,buf);return buf;
  }
  note({voice,key,time,pan,level},offset,gains=[1]){
    const start=time-offset,buffer=this.buffer(voice,key);
    if(start+buffer.duration<=0)return;
    const source=this.ctx.createBufferSource(),stereo=this.ctx.createStereoPanner();
    source.buffer=buffer;stereo.pan.value=pan;stereo.connect(this.bus);
    for(const g of gains){
      const amp=this.ctx.createGain();amp.gain.value=g*level;
      source.connect(amp).connect(stereo);
    }
    source.start(this.base+Math.max(0,start),Math.max(0,-start));this.sources.push(source);
  }
  async start(scores,offset=0,lesson=null){
    this.stop();
    const token=this.token;
    try{
      if(!this.ctx){
        this.ctx=new AudioContext();
        this.limit=this.ctx.createDynamicsCompressor();this.limit.threshold.value=-12;
        this.limit.ratio.value=4;this.limit.connect(this.ctx.destination);
      }
      await this.ctx.resume();
      if(this.token!==token)return false;
      const events=[];
      scores.forEach((s,i)=>{
        const origin=i*duration;
        if(!lesson)for(const n of music(s))events.push([{...n,time:origin+n.time}]);
        s.gains.forEach((gains,voice)=>{
          for(const [j,key] of motifs[voice].slice(0,5).entries()){
            events.push([{voice,key,level:voice?.074:.105,time:origin+(lesson?0:opening)+j*.047,pan:(j%2?1:-1)*.36},
              lesson==='solo'?gains.slice(0,1):gains]);
          }
        });
      });
      for(const [n] of events)this.buffer(n.voice,n.key);
      this.sources=[];this.bus=this.ctx.createGain();this.bus.connect(this.limit);
      this.base=this.ctx.currentTime+.05;this.bus.gain.setValueAtTime(0,this.base);
      this.bus.gain.linearRampToValueAtTime(this.volume,this.base+.014);
      for(const [n,gains] of events)this.note(n,offset,gains);
      return true;
    }catch{this.stop();return false}
  }
  get elapsed(){return Math.max(0,this.ctx.currentTime-this.base)}
}
