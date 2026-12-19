import {Performance} from '../reef/sound.mjs';
import {perBeat,count} from './data.mjs';

const scale=[50,53,55,57,60,62,65,67];
export function score(data){
  const beats=[];
  for(let i=0;i<count;i+=perBeat){
    const {a,b,together}=data.pairs[i];
    const matches=data.pairs.slice(i,i+perBeat).filter(p=>p.same).length;
    const pitch=scale[(a>>1)%8];
    beats.push({time:i/256,pitch,answer:together?pitch+7:scale[(b>>1)%8]+12,together,matches});
  }
  return beats;
}

export class Duet extends Performance{
  constructor(done){
    const pads=[];
    for(const [i,chord] of [[38,45,53],[34,41,50],[41,48,55],[36,43,52],
                             [38,45,53],[31,38,50],[34,41,53],[36,43,55]].entries()){
      chord.forEach((p,k)=>pads.push([i*4+k*.08,3.9,p,k?28:44]));
    }
    super(pads,done);
    this.volume=.55;
  }
  bell(e,t){
    // Stereo call and response. All pitched choices derive from the saved pair.
    const hit=(p,time,pan,volume,duration)=>{
      this.tone('ghosts',p,time,duration,volume,pan,1,'sine',.017,.2);
      this.tone('ghosts',p,time,duration*.62,volume*.24,pan,2.004,'sine',.01,.17);
    };
    hit(e.pitch,t,-.68,.064,.65);
    hit(e.answer,t+(e.together?0:.125),.68,.05,.79);
    if(e.matches>=7)hit(e.pitch+24,t,0,.023,1.38);
  }
}
