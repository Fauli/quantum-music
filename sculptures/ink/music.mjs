import {Performance} from '../reef/sound.mjs';
const notes=[83,81,78,76,74,71,69,64];

export class Harp extends Performance{
  constructor(){
    const pad=[];
    for(const [i,chord] of [[40,47,54],[38,45,52],[35,42,50],[33,40,47]].entries()){
      for(const [j,pitch] of chord.entries())pad.push([8*i+.12*j,7.8,pitch,31]);
    }
    super(pad,()=>{});
    this.silent=true;this.loop=true;this.volume=.65;
  }
  read(beats){
    const position=this.time();
    this.events=Array.from({length:128},(_,i)=>({...beats[i%32],time:i*.25}));
    if(this.playing)this.seek(position);
  }
  bell({hits,band,column},time){
    if(!hits)return;
    const power=Math.min(1,hits/535);
    for(const [ratio,gain,len] of [[1,.133,1.44],[2.007,.036,.79],[3.01,.019,.33]]){
      this.tone('ghosts',notes[band],time,len,gain*power,(column-15.5)/21,ratio,'sine',.019,.11);
    }
  }
}
