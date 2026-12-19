// Both the performance and the print use these exact centre lines, in mm.
// The fixed layout keeps the ideal fan identical when the recording changes.
export const foot = {radius:25, height:6};
const tau=Math.PI*2;
const wave = (a,b,t) => a + (b-a)*t;
export function along(path,u) {
  const at = u*(path.length-1), i=Math.min(path.length-2,Math.floor(at));
  return path[i].map((v,k)=>wave(v,path[i+1][k],at-i));
}
function arc(start, angle, length, depth, curl, radius, tip, count=16) {
  const path=[[...start.slice(0,3),radius]];
  for(let j=1;j<=count;j++){
    const t=(j-.5)/count;
    const a=angle+curl*(t*t-.18)+.12*Math.sin(5*t+angle*6);
    const [x,y,z]=path[j-1], step=length/count;
    path.push([x+Math.sin(a)*step,y+Math.cos(a)*step,z+depth*step*(.55+.44*Math.cos(t*5)),wave(radius,tip,j/count)]);
  }
  return path;
}
export function blueprint(weights, groups) {
  const base=[], plumes=[], buds=[];
  // Sixteen probability-weighted boughs form the pale permanent skeleton.
  for(let i=0;i<16;i++){
    const rank=[1,14,3,12,5,10,7,8,6,9,4,11,2,13,0,15][i];
    const a=(rank-7.5)*.154, q=weights[i], side=Math.sign(a);
    const stem=arc([Math.sin(a)*9,5,(rank%2?1:-1)*4], a, 45+q*511,
      (rank%2?1:-1)*(.41+.14*Math.cos(i)), side*(.46*Math.sin(i*7.5)-.17),4.2+q*9,1.52);
    base.push(stem);
    for(let j=0;j<3;j++){
      const t=.37+j*.19, turn=(j+rank)%2?-1:1;
      const fork=arc(along(stem,t),a+turn*(.42+.12*j), (31+q*110)*(1-j*.14),
        .41*Math.sin(i*4+j*6.9),turn*.44,2.9-j*.29,1.43,9);
      base.push(fork);
      base.push(arc(along(fork,.58),a-turn*.12,11+q*59,turn*.39,turn*.7,1.95,1.34,6));
    }
  }
  // One plume per ideal-zero bit pattern, one tipped spine per actual occurrence.
  for(let i=0;i<groups.length;i++){
    const group=groups[i];
    if(!group.length)continue;
    const a=(i-3.5)*.29,side=Math.sign(a);
    const stem=arc([Math.sin(a)*10,5,7],a,78+.79*group.length,
      .22+.22*Math.sin(i*7.68),side*(.26*Math.cos(i*8.3)-.12),4.25,1.81,30);
    plumes.push({stem,voice:i});
    group.forEach((event,k)=>{
      const u=(k+.5)/group.length, t=.30+u*.69;
      const root=along(stem,t),before=along(stem,t-.01),after=along(stem,t+.01);
      const tilt=Math.atan2(after[0]-before[0],after[1]-before[1]);
      // Phyllotaxis separates consecutive buds around each stalk.
      const az=k*2.39996322973+i*tau/8;
      const reach=(6.6+6.7*Math.sin(u*Math.PI))*(.91+.15*Math.cos(k*2.18));
      const path=[0,.49,1].map(v=>{
        const rise=reach*(.60*v+.4*v*v), lateral=reach*(v*1.42-.48*v*v);
        return [root[0]+Math.sin(tilt)*rise+Math.cos(tilt)*Math.cos(az)*lateral,
          root[1]+Math.cos(tilt)*rise-Math.sin(tilt)*Math.cos(az)*lateral,
          root[2]+Math.sin(az)*lateral, 1.53-.35*v];
      });
      buds.push({index:event.index,voice:i,t,path,tip:path[2].slice(0,3),radius:1.85});
    });
  }
  buds.sort((a,b)=>a.index-b.index);
  return {base,plumes,buds,foot};
}

export function capsules(shape) {
  const segments=[];
  function add(path){
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j];
      segments.push({a:a.slice(0,3),b:b.slice(0,3),ra:a[3],rb:b[3]});
    }
  }
  for(const path of shape.base)add(path);
  for(const {stem} of shape.plumes)add(stem);
  for(const {path,tip,radius} of shape.buds){
    add(path);
    const end=[...tip];end[1]+=.05;
    segments.push({a:tip,b:end,ra:radius,rb:radius});
  }
  return segments;
}
