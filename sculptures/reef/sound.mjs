import {duration,pitches,eventCount} from './data.mjs';

// AudioContext is the transport clock for both the score and the picture.
// The original order is preserved. Each 1/256 second is an artistic time unit.
export class Performance {
  constructor(score,onEnd) {
    this.score = score;
    this.onEnd = onEnd;
    this.events = [];
    this.loop = false;
    this.levels = {ambient:true, ghosts:true};
    this.volume = .65;
    this.position = 0;
    this.cycle = 0;
    this.version = 0;
    this.playing = false;
    this.silent = false;
  }
  // Stay on one clock even if the OS temporarily suspends the audio device.
  clock(){return this.ctx&&!this.silent ? this.ctx.currentTime : performance.now()/1000}
  time(){
    if(!this.playing)return this.position;
    const delta=Math.max(0,this.clock()-this.origin);
    return this.loop?delta%duration:Math.min(duration,delta);
  }
  async play() {
    if(this.playing)return;
    const version=++this.version;
    try{
      this.ctx ||= new AudioContext();
      await this.ctx.resume();
      if(this.ctx.state!=='running')throw Error('No audio');
      this.silent=false;
    }catch{this.silent=true}
    if(this.version!==version)return;
    if(this.position>=duration)this.position=0;
    this.start();
  }
  start(){
    this.playing=true;
    this.origin=this.clock()-this.position;
    this.cycle=0;
    if(!this.silent) {
      const ctx=this.ctx,master=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
      const delay=ctx.createDelay(),feedback=ctx.createGain();
      delay.delayTime.value=.34; feedback.gain.value=.26;
      master.gain.value=this.volume;limiter.threshold.value=-20;limiter.ratio.value=5;
      this.master=master;
      this.voices={ambient:ctx.createGain(),ghosts:ctx.createGain()};
      for(const [name,node] of Object.entries(this.voices)){
        node.gain.value=Number(this.levels[name]);node.connect(master);
      }
      master.connect(limiter).connect(ctx.destination);
      master.connect(delay).connect(feedback);feedback.connect(delay);feedback.connect(limiter);
      this.nodes=[master,limiter,delay,feedback,...Object.values(this.voices)];
    }
    this.rewind(this.position);
    this.timer=setInterval(()=>this.schedule(),25);
    this.schedule();
  }
  rewind(position) {
    this.next=eventCount(this.events,position-1e-8);
    this.note=0;
    while(this.note<this.score.length && this.score[this.note][0]<position){
      const [t,length,pitch,velocity]=this.score[this.note++];
      if(t+length>position)this.pad(this.origin+this.cycle*duration+position,t+length-position,pitch,velocity);
    }
  }
  schedule(){
    if(!this.playing)return;
    const now=this.clock(), end=now+.12;
    let base=this.origin+this.cycle*duration;
    if(!this.loop&&now-this.origin>=duration){this.pause();this.position=duration;this.onEnd();return}
    if(now-base>duration+.25 && this.loop){
      this.cycle=Math.floor((now-this.origin)/duration);
      base=this.origin+this.cycle*duration;this.rewind(now-base);
    }
    do {
      while(this.next<this.events.length&&base+this.events[this.next].time<end) {
        const e=this.events[this.next++];
        if(base+e.time>=now-.05)this.bell(e,Math.max(base+e.time,now+.002));
      }
      while(this.note<this.score.length&&base+this.score[this.note][0]<end){
        const [t,len,p,v]=this.score[this.note++];
        if(base+t+len>now)this.pad(Math.max(now,base+t),Math.min(len,base+t+len-now),p,v);
      }
      if(!this.loop||end<base+duration)break;
      this.cycle++;base+=duration;this.rewind(0);
    }while(base<end);
  }
  tone(channel,pitch,t,life,amp,pan,ratio,type,attack,release){
    if(this.silent)return;
    const ctx=this.ctx, osc=ctx.createOscillator(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    osc.type=type;osc.frequency.value=440*2**((pitch-69)/12)*ratio;
    stereo.pan.value=pan;
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(amp,t+attack);
    if(channel==='ambient')gain.gain.exponentialRampToValueAtTime(amp*.72,t+life);
    gain.gain.exponentialRampToValueAtTime(.00001,t+life+release);
    osc.connect(gain).connect(stereo).connect(this.voices[channel]);
    osc.start(t);osc.stop(t+life+release+.01);
    osc.onended=()=>{osc.disconnect();gain.disconnect();stereo.disconnect()};
  }
  pad(t,life,p,v){
    for(const ratio of [.998,1.002])this.tone('ambient',p,t,life,(p<54?.097:.048)*v/100,p<54?0:(ratio-1)*220,ratio,p<54?'triangle':'sine',Math.min(.29,life/3),.51);
  }
  bell(e,time){
    for(const [ratio,gain,len] of [[1,.065,.87],[2.006,.024,.39],[3.015,.009,.2]]){
      this.tone('ghosts',pitches[e.voice],time,len,gain,(e.voice-3.5)*.18,ratio,'sine',.008,.04);
    }
  }
  setLayer(name,enabled){
    this.levels[name]=enabled;
    if(this.voices)this.voices[name].gain.setTargetAtTime(Number(enabled),this.ctx.currentTime,.022);
  }
  setVolume(v){
    this.volume=v;
    if(this.master)this.master.gain.setTargetAtTime(v,this.ctx.currentTime,.018);
  }
  pause(){
    this.version++;
    if(!this.playing)return;
    this.position=this.time();this.playing=false;clearInterval(this.timer);
    if(this.master){
      const nodes=this.nodes;
      this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.009);
      setTimeout(()=>nodes.forEach(n=>n.disconnect()),80);
      this.master=this.voices=null;
    }
  }
  seek(t) {
    const resume=this.playing;
    this.pause();this.position=Math.min(duration,Math.max(0,t));
    if(resume&&this.position<duration)this.start();
  }
}
