// One note per column. The probability sets both the height and the peak gain.
// The small overtones, pitch scale and drifting threads are artistic choices.
export function instrument(canvas,play,bins,reduced){
  const ctx=canvas.getContext('2d');
  const notes=[0,5,7,10,12,14,17,19],beat=.39;
  let audio,bus,start,next,row,visible=true,dirty=true,last=0,playing=false;
  function chime(i,t){
    const pan=audio.createStereoPanner();
    pan.pan.value=(i-3.5)*.16;pan.connect(bus);
    for(const [ratio,weight,length] of [[1,1,1.4],[2.01,.32,.7],[3.98,.09,.26]]){
      const tone=audio.createOscillator(),env=audio.createGain();
      const gain=row.probs[i]*.72*weight;
      tone.frequency.value=164.81*2**(notes[i]/12)*ratio;
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(gain,t+.012);
      env.gain.exponentialRampToValueAtTime(.00001,t+length);
      tone.connect(env).connect(pan);
      tone.start(t);tone.stop(t+length+.01);
    }
  }
  function reset(){
    if(bus){
      const old=bus;
      old.gain.setTargetAtTime(0,audio.currentTime,.012);
      setTimeout(()=>old.disconnect(),100);bus=null;
    }
    if(playing){
      bus=audio.createGain();bus.connect(audio.destination);
      start=audio.currentTime+.03;next=0;
    }
    dirty=true;
  }
  function stop(){
    playing=false;reset();play.textContent='▶ Play the pattern';
    play.setAttribute('aria-pressed','false');
  }
  play.onclick=async()=>{
    if(playing){stop();return}
    try{
      audio??=new AudioContext();
      playing=true;
      await audio.resume();
      if(!playing)return;
      play.textContent='■ Stop the pattern';play.setAttribute('aria-pressed','true');
      reset();
    }catch{stop();play.textContent='Audio unavailable';play.disabled=true}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  new ResizeObserver(()=>{dirty=true}).observe(canvas);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true}).observe(canvas);

  function draw(){
    const now=performance.now();
    let current=-1,pulse=0;
    if(bus){
      const t=audio.currentTime;
      const elapsed=(t-start)/beat;
      if(next<elapsed-1)next=Math.ceil(elapsed);
      while(next<elapsed+.28){chime(next%8,start+next*beat);next++}
      current=elapsed<0?-1:Math.floor(elapsed)%8;
      pulse=reduced?1:Math.exp(-3*(elapsed%1));
    }
    if(!visible||!dirty&&((reduced&&!playing)||now-last<40))return;
    last=now;dirty=false;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const time=reduced?0:now*.001,base=h-8,unit=w/8,scale=(h-31)/.34;
    const {sin,cos,PI}=Math;
    for(let j=0;j<440;j++){
      const x=(j*73.814%101)/101*w,y=(j*j*1.497%103)/103*base;
      ctx.fillStyle='rgba(161,222,248,'+(.25+.18*sin(j*43+time))+')';
      ctx.fillRect(x,y,j%7?1:1.7,j%7?1:1.7);
    }
    for(const p of [.1,.2,.3]){
      ctx.fillStyle='#a5eafb11';ctx.fillRect(0,base-scale*p,w,1);
    }
    ctx.fillStyle='#97fff94f';ctx.fillRect(0,base,w,1);
    for(let i=0;i<8;i++){
      const x=unit*(i+.5),height=row.probs[i]*scale,y=base-height;
      const strength=i===current?pulse:0;
      bins.children[i].classList.toggle('sounding',i===current);
      const radius=unit*.32,phase=i*8.43+time;
      ctx.save();
      ctx.translate(x,base);
      ctx.scale(unit*.84,Math.max(10,height*.95));
      const halo=ctx.createRadialGradient(0,-.5,.05,0,-.5,1);
      halo.addColorStop(0,'rgba(28,209,205,'+(.25+.42*strength)+')');
      halo.addColorStop(1,'#238ad600');
      ctx.fillStyle=halo;ctx.fillRect(-1,-1.5,2,2);
      ctx.restore();
      const colour=ctx.createLinearGradient(0,y-1,0,base);
      colour.addColorStop(0,'#c1fffc');colour.addColorStop(.24,'#50f8e2');
      colour.addColorStop(.72,'#639bf9');colour.addColorStop(1,'#b782fd');
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=colour;
      const strands=44,points=Math.max(2,Math.ceil(height/4));
      for(let j=0;j<strands;j++){
        ctx.beginPath();
        ctx.lineWidth=j%6?.72:1.4;
        ctx.globalAlpha=(j%6?.22:.42)+strength*.21;
        const a=j/strands*2*PI;
        for(let k=0;k<=points;k++){
          const t=k/points;
          const twist=a+sin(phase*.6+t*4)*.7+t*4.9;
          const swell=.34+.62*sin(t*PI)**.7;
          const v=radius*(swell*cos(twist)+.12*sin(phase+t*10)*sin(t*PI));
          const dy=Math.min(height*.08,unit*.05)*sin(twist)*sin(t*PI);
          ctx.lineTo(x+v,y+height*t+dy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=.8;
      ctx.fillStyle='#abfff5';
      for(let j=0;j<height*.52;j++){
        const t=(j*.731+time*.08)%1;
        const size=1+(j%4===0?strength+1:0);
        ctx.fillRect(x+sin(j*7.42+phase)*radius*(.25+.92*sin(t*PI)),base-height*t,size,size);
      }
      ctx.restore();
      ctx.fillStyle='#defeff';ctx.fillRect(x-.15*unit,y-1,unit*.3,2);
      const idealY=base-row.ideal[i]*scale;
      ctx.fillStyle='#ffc17d';ctx.fillRect(x-.32*unit,idealY-1,unit*.15,2);
      ctx.fillRect(x+.17*unit,idealY-1,unit*.15,2);
      if(i===current){
        ctx.fillStyle='rgba(255,205,128,'+(.12*pulse)+')';
        ctx.fillRect(x-unit*.5,0,unit,base);
      }
    }
  }
  return {draw,stop,set(record){row=record;reset();draw()}};
}
