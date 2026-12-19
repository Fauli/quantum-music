import {Performance} from '../reef/sound.mjs';
import {timeOf,sites} from './data.mjs';

const scale=[0,2,3,7,10,12,14,15,19,22,24,26,27,31,34];
export function composition(piece,track){
  const events=[],pads=[];
  const roots={eraser:[38,34,41,36],wildfire:[26,29,34,31],rewind:[38,33,33,38]}[piece];
  for(let i=0;i<8;i++){
    const bass=roots[Math.floor(i/2)];
    for(const [k,interval] of [0,12,19].entries())pads.push([4*i+.085*k,3.78,bass+interval,k?20:33]);
  }
  function note(time,pitch,level,pan,length,timbre){
    events.push({time,pitch,level,pan,length,timbre});
  }
  track.forEach((row,i)=>{
    const t=timeOf(piece,i);
    if(piece==='eraser'){
      const pitch=[62,69,74,77,72,69,65,60][i%8];
      note(t,pitch,.006+.092*row.rate,(i/47-.5)*1.56,1.45,'glass');
      note(t+1/3,pitch+12,.042*row.rate,Math.cos(i)*.61,.89,'glass');
    }else if(piece==='wildfire'){
      // Scan from the centre to the ends like a strummed harp.
      for(let j=0;j<sites;j++){
        const p=row.ones[j];
        note(t+Math.abs(j-7)*.18+(j>7?.06:0),38+scale[j],.052*p,(j-7)/8,1.18,'wood');
      }
    }else{
      const step=Math.min(12-i,i);
      const pitch=[62,65,69,72,74,77,81][step];
      const dust=1-row.rate;
      note(t,pitch,.045+.057*row.rate,0,1.83,'glass');
      for(let j=0;j<7;j++)
        note(t+.16*(j+1),pitch+12+(j%2?-1:1)*dust*(.4+j*.63),.026*dust,Math.sin(j*4)*.78,.79,'shard');
    }
  });
  return {pads,events:events.sort((a,b)=>a.time-b.time)};
}

export class Music extends Performance{
  constructor(end){super([],end);this.volume=.55;this.silent=true}
  setPiece(piece,data){
    const {pads,events}=composition(piece,data);
    this.score=pads;this.events=events;
    if(this.playing)this.seek(this.time());
  }
  bell({pitch,level,pan,length,timbre},time){
    const soft=timbre==='wood';
    const partials=soft?[[1,1],[2,.33],[3,.11]]:[[1,1],[2.003,.19],[3.98,.075]];
    for(const [ratio,gain] of partials){
      this.tone('ghosts',pitch,time,length/ratio,level*gain,pan,ratio,
        'sine',soft?.041:.014,soft?.18:.35);
    }
  }
}
