// All three strands follow the same paths on screen and in the STL. Core x
// runs from -72 to 72 mm. Short tails join the strands at two common tips.
const pi=Math.PI;
export const lanes=[[0,1,2],[0,2,1],[1,2,0],[0,2,1],[0,1,2]];
export function point(code,id,t){
  const i=Math.min(3,Math.max(0,Math.floor(4*t)));
  const a=lanes[i][id],b=lanes[i+1][id],u=t*4-i;
  let y,z,r;
  if(t<0||t>1){
    const edge=Math.min(1,Math.max(-t,t-1)*9);
    const fade=(1+Math.cos(edge*pi))/2;
    y=22*(1-id)*fade;z=0;
    r=4.3-1.2*Math.sin(pi*edge)**2;
  }else{
    const bell=Math.sin(pi*u)**2,side=(1-a);
    const sign=code[i]==='0'?1:-1;
    y=22*(side+(a-b)*(.5-.5*Math.cos(pi*u)));
    z=11*(b-a)*sign*bell;
    if(a===b){
      y+=side*6*bell;
      z-=5*bell;
    }
    r=4.3+bell*(a===b?-.85:.7);
  }
  return [144*t-72,y,z,r];
}
export function strandBeads(score){
  return score.beads.map(bead=>{
    const points=[0,1,2].map(j=>point(score.code,j,bead.t));
    const id=points.reduce((best,p,i)=>p[2]>points[best][2]?i:best,0);
    return {...bead,id,point:points[id]};
  });
}
export function crosses(code){
  return Array.from(code,(_,i)=>[36*i-54,(i===0||i===3)?-11:11,11]);
}
export const start=-1/9, end=1+1/9;
export function printShape(score){
  // Stand the braid on its first end. Fuse every bead and the foot in a
  // single signed distance field, so the slicer sees one continuous solid.
  const up=([x,y,z])=>[-y,x+95,z];
  const segments=[];
  for(let id=0;id<3;id++){
    let a=point(score.code,id,start);
    for(let i=1;i<=132;i++){
      const b=point(score.code,id,start+(end-start)*i/132);
      segments.push({a:up(a),b:up(b),ra:a[3],rb:b[3]});a=b;
    }
  }
  for(const bead of strandBeads(score)){
    const p=up(bead.point),r=bead.point[3]+2.3;
    segments.push({a:p,b:[p[0],p[1]+.1,p[2]],ra:r,rb:r});
  }
  segments.push({a:[0,3,0],b:[0,10,0],ra:11,rb:5},
    {a:[0,182,0],b:[0,184,0],ra:5.8,rb:5.1});
  return {form:'braid',segments,foot:{radius:27,height:7}};
}
