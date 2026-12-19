// The two organisms share the same growth rules. One spiral arm per square.
// World coordinates are in millimetres before the export's final rescaling.
const {PI,sin,cos,sqrt}=Math;
const tau=PI*2;
export const center=57, altitude=58;
export const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
export const sideOf=i=>i===0?-1:1;

export function arm(side,cell,hits,t){
  const q=cell*tau/16;
  const a=q+2.08*t+.14*sin(q*3+t*4);
  const radius=6+(23+hits/58)*t;
  return [side*(center+cos(a)*radius),altitude+radius*sin(a),
    7*cos(q*2+t*4)+7*sin(PI*t)-2*t,3.4-2.42*t];
}

export function socket(side,cell){
  const a=tau*cell/16;
  return [side*(center-6),altitude+10*sin(a),10*cos(a)];
}

// A bundle per shared square. The nth strand diverges slightly from its
// parent arc. The centre of the bundle is also the printable bridge.
export function bridge(cell,t,rank=-1){
  const a=tau*cell/16;
  const twist=sin(PI*t),spread=10+twist*(17+3*cos(3*a));
  const phi=a+1.55*twist+.28*sin(t*tau);
  const offset=rank<0?0:(.5+sqrt(rank+1)*.34)*twist;
  const b=rank*2.399963+cell+t*tau;
  return [(2*t-1)*(center-6),altitude+spread*sin(phi)+offset*sin(b),spread*cos(phi)+offset*cos(b)];
}

function body(side,hits){
  const ribs=[],fronds=[],veins=[],pearls=[];
  for(let cell=0;cell<16;cell++){
    const point=t=>arm(side,cell,hits[cell],t);
    const rib=sample(36,point);
    ribs.push(rib);
    // Fluted fans of curving barbs follow each growing rib.
    for(let j=0;j<23;j++){
      const u=.16+j*.036;
      const [x,y,z]=point(u), [nx,ny,nz]=point(u+.008);
      const length=Math.hypot(nx-x,ny-y,nz-z);
      const dx=(nx-x)/length,dy=(ny-y)/length;
      const size=(5.2+hits[cell]/120)*(1.2-.58*u)*(.86+.14*cos(j*2.3));
      const feather=sample(7,t=>{
        const across=size*(1.26*t-.5*t*t),along=size*(.3*t+1.12*t*t);
        return [x+side*dy*across+dx*along,y-side*dx*across+dy*along,
          z+size*t*(.34+.65*sin(u*5+cell*1.4))+.8*sin(t*PI),.47*(1-t)+.07];
      });
      veins.push(feather);
      if(j%3===0){
        fronds.push(feather);
        pearls.push([...feather.at(-1).slice(0,3),.38+.22*sin(j+cell)**2]);
      }
    }
    pearls.push([...rib.at(-1).slice(0,3),1.27]);
  }
  return {ribs,fronds,veins,pearls,side,hits};
}

export function anatomy(data){
  return [body(-1,data.left),body(1,data.right)];
}

export function printShape(data){
  const paths=[];
  const add=(path,r)=>paths.push(path.map((p,i)=>[...p.slice(0,3),typeof r==='function'?r(i/(path.length-1)):r]));
  for(const {side,ribs,fronds} of anatomy(data)){
    const cx=side*center;
    // A branching pair of curved stems and a common flat foot carry both heads.
    add(sample(30,t=>[side*(12+45*sin(PI*t/2)),3+(altitude-3)*t,-11*sin(PI*t)]),t=>5.6-2*t);
    add([[cx,altitude,-1],[cx,altitude,1]],10);
    add(sample(40,t=>socket(side,16*t)),2.1);
    for(const rib of ribs)add(rib,t=>3.25-1.65*t);
    for(let i=0;i<fronds.length;i+=2)add(fronds[i],t=>1.66-.52*t);
  }
  for(const [cell,n] of data.links.entries()){
    if(n)add(sample(36,t=>bridge(cell,t)),1.25+.102*sqrt(n));
  }
  const segments=[];
  for(const path of paths){
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i];
      segments.push({a:p.slice(0,3),b:q.slice(0,3),ra:p[3],rb:q[3]});
    }
  }
  return {segments,foot:{radius:28,height:5.5}};
}
