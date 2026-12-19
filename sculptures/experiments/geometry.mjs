// Deterministic art geometry. The q-th site in the circuit is tree q.
export const seed=k=>{const x=Math.sin(k*172.4+413.51)*19831.19;return x-Math.floor(x)};
const tau=2*Math.PI;
export function grove(){
  const branches=[],buds=[],embers=[];
  for(let site=0;site<15;site++){
    let n=17+site*45799;
    const random=()=>seed(n++);
    const altitude=.44+.19*random()+.041*Math.sin(site*4.2);
    function limb(x,y,a,length,depth){
      const count=depth<2?3:6;
      const spin=(random()-.5)*.7;
      let dx=x,dy=y;
      const point=()=>[dx,dy*altitude,site];
      for(let i=1;i<=count;i++){
        a+=spin/count;
        const from=point();
        dx+=Math.sin(a)*length/count;
        dy+=Math.cos(a)*length/count;
        const to=point();
        branches.push(...from,...to);
        // Taper the trunk and lower boughs without relying on wide GL lines.
        for(let k=1;k<depth-2;k++)for(const side of [-1,1]){
          for(const [x,y] of [from,to])branches.push(x+side*k*.009*(depth-2),y,site);
        }
      }
      if(depth>0){
        const m=.43+.45*random(),dir=a*.56;
        limb(dx,dy,dir-m,length*(.56+.19*random()),depth-1);
        limb(dx,dy,dir+m,length*(.56+.19*random()),depth-1);
        if(depth>2||random()<.34)limb(dx,dy,dir+(random()-.5)*.50,length*.68,depth-1);
      }else{
        buds.push(...point(),random());
      }
    }
    limb(0,0,(random()-.5)*.12,.33,5);
    for(let i=0;i<134;i++)embers.push(random()-.5,random(),site,random());
  }
  return {branches,buds,embers};
}

// 16 facets × 64 triangles. No sorting by success or postselection.
// Adjacent vertices are deformed identically so the complete shell fits.
export function crystal(){
  const points=[],centres=[],corners=[],ids=[];
  const rim=k=>[Math.cos(k*tau/8),0,Math.sin(k*tau/8)];
  for(const sign of [-1,1])for(let k=0;k<8;k++){
    const left=rim(k),right=rim((k+1)%8);
    function point(i,j){
      const s=i/8,t=j/8;
      const p=[s*left[0]+t*right[0],sign*(1-s-t),s*left[2]+t*right[2]];
      const scale=.46+.54/Math.hypot(...p);
      return [p[0]*.258*scale,p[1]*.378*scale,p[2]*.258*scale];
    }
    function triangle(a,b,c){
      const centre=a.map((v,i)=>(v+b[i]+c[i])/3);
      const id=ids.length/3;
      for(const [i,p] of [a,b,c].entries()){
        points.push(...p);
        centres.push(...centre);
        corners.push(+(i===0),+(i===1),+(i===2));
        ids.push(id);
      }
    }
    for(let i=0;i<8;i++)for(let j=0;j<8-i;j++){
      triangle(point(i,j),point(i+1,j),point(i,j+1));
      if(i+j<7)triangle(point(i+1,j),point(i+1,j+1),point(i,j+1));
    }
  }
  return {points,centres,corners,ids};
}
