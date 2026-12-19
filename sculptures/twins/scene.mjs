import * as T from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {eventCount} from '../reef/data.mjs';
import {anatomy,arm,bridge,sample,altitude,center} from './shape.mjs';

const tau=Math.PI*2;
const {sin,cos}=Math;
const v=p=>new T.Vector3(p[0],p[1],p[2]);
const color=x=>new T.Color(x);
const seed=i=>{const n=sin(i*167.31+41)*17314.24;return n-Math.floor(n)};

function clear(group){
  group.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();if(obj.isInstancedMesh)obj.dispose()});
  group.clear();
}

// One draw call per layer of tapered tubes, in a parallel-transport frame.
function tubes(paths,colors,sides=8){
  const [base,mid,tip]=colors.map(color);
  const positions=[],normals=[],shades=[],indices=[];
  for(const path of paths){
    const start=positions.length/3;
    let normal=new T.Vector3(0,0,1);
    for(const [i,p] of path.entries()){
      const t=i/(path.length-1);
      const direction=v(path[Math.min(i+1,path.length-1)]).sub(v(path[Math.max(i-1,0)])).normalize();
      const binormal=direction.clone().cross(normal).normalize();
      normal=binormal.clone().cross(direction).normalize();
      const c=t<.65?base.clone().lerp(mid,t/.65):mid.clone().lerp(tip,(t-.65)/.35);
      for(let k=0;k<sides;k++){
        const a=k*tau/sides;
        const n=normal.clone().multiplyScalar(cos(a)).addScaledVector(binormal,sin(a));
        positions.push(p[0]+p[3]*n.x,p[1]+p[3]*n.y,p[2]+p[3]*n.z);
        normals.push(...n.toArray());shades.push(...c.toArray());
        if(i){
          const j=start+(i-1)*sides+k,l=start+(i-1)*sides+(k+1)%sides;
          indices.push(j,l,j+sides,l,l+sides,j+sides);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,values] of [['position',positions],['color',shades],['normal',normals]])
    geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
  geo.setIndex(indices);
  return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.28,side:T.DoubleSide}));
}

function lights(points,hue,diameter,power){
  const geometry=new T.BufferGeometry().setFromPoints(points.map(v));
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:color(hue)},diameter:{value:diameter},power:{value:power}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float diameter;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;gl_PointSize=clamp(diameter*300./max(20.,-p.z),1.,330.);}`,
    fragmentShader:`uniform vec3 tint;uniform float power;
      void main(){float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(tint,power*pow(max(0.,1.-r),3.));}`
  });
  return new T.Points(geometry,material);
}

function strands(curves,shade,opacity){
  const vertices=[];
  for(const curve of curves)for(let i=1;i<curve.length;i++)
    vertices.push(...curve[i-1].slice(0,3),...curve[i].slice(0,3));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  return new T.LineSegments(geo,new T.LineBasicMaterial({color:shade,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
}

function organism({side,hits,ribs,veins,pearls}){
  const cyan=side<0;
  const palette=cyan?['#043e54','#15b6bf','#bcffe1']:['#76233b','#fa714b','#ffe195'];
  const glow=cyan?'#32f9fa':'#ff7a42';
  const group=new T.Group();
  group.add(tubes(ribs,palette,12),tubes(veins,palette,5));
  // Silky webbing between the barbs catches the backlight.
  const lace=[],plankton=[];
  for(let i=0;i<16;i++){
    for(let k=0;k<9;k++)lace.push(sample(25,t=>{
      const u=.1+.88*t;
      const p=arm(side,i,hits[i],u);
      const q=arm(side,(i+1)%16,hits[(i+1)%16],u*.96);
      const m=(k+1)/11;
      return [p[0]*(1-m)+m*q[0],p[1]*(1-m)+m*q[1],p[2]*(1-m)+m*q[2]+5*sin(Math.PI*m)*sin(t*5+i)];
    }));
    const p=ribs[i].at(-1);
    const d=ribs[i].at(-3);
    for(let k=0;k<5;k++){
      const length=7+seed(81*i+k)*13;
      const curve=sample(28,t=>{
        const a=Math.atan2(p[1]-d[1],p[0]-d[0])+side*(.9*t+.085*(k-2));
        return [p[0]+t*length*cos(a),p[1]+t*length*sin(a),p[2]+6*t*sin(t*4+k*.25+i)];
      });
      lace.push(curve);plankton.push(curve.at(-1));
    }
  }
  const core=[side*center,altitude,0],shell=[];
  for(let j=0;j<32;j++){
    const a=tau*j/32;
    shell.push(sample(25,t=>{
      const phi=a+1.6*t, r=11*sin(t*Math.PI);
      return [core[0]+r*cos(phi),altitude+r*sin(phi),10.8*cos(t*Math.PI),.28];
    }));
  }
  const bead=new T.InstancedMesh(new T.SphereGeometry(1,10,8),
    new T.MeshStandardMaterial({color:palette[2],emissive:glow,emissiveIntensity:.32,roughness:.21}),pearls.length);
  pearls.forEach(([x,y,z,r],i)=>bead.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z)));
  const pearl=new T.Mesh(new T.SphereGeometry(7.3,48,28),new T.MeshStandardMaterial({
    color:palette[2],emissive:glow,emissiveIntensity:.55,metalness:.43,roughness:.15}));
  pearl.position.set(...core);
  const pulse=lights([[core[0],altitude,10]],glow,132,1.7);
  pulse.material.depthTest=false;
  group.add(bead,pearl,pulse,tubes(shell,palette,5),strands(lace,glow,.16),
    lights(pearls,glow,16,.87),lights(plankton,glow,8,1.3));
  return {group,pulse,side};
}

export class TwinScene{
  constructor(canvas,reduced){
    this.reduced=reduced;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.13;
    this.stage=new T.Scene();
    this.camera=new T.PerspectiveCamera(30,1,.1,1500);
    canvas.addEventListener('wheel',e=>{
      if(!e.ctrlKey&&!e.metaKey&&!canvas.closest(':fullscreen'))e.stopImmediatePropagation();
    },{capture:true,passive:true});
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.enablePan=false;
    this.controls.autoRotateSpeed=.63;
    this.controls.addEventListener('change',()=>this.dirty=true);
    canvas.style.touchAction='pan-y';
    this.world=new T.Group();
    this.solid=new T.Group();
    this.solid.visible=false;
    const key=new T.DirectionalLight('#fff4df',2.65);key.position.set(-110,220,120);
    const rim=new T.DirectionalLight('#91cfff',3.9);rim.position.set(40,70,-120);
    const warm=new T.DirectionalLight('#ffc7b0',1.3);warm.position.set(110,-50,80);
    this.stage.add(this.world,this.solid,key,rim,warm,new T.HemisphereLight('#dbfaff','#86536d',1.1));
    this.resize();
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.renderer.domElement;
    if(!w||!h)return;
    this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;
    this.camera.updateProjectionMatrix();
    this.reset();
  }
  reset(){
    const distance=Math.max(122,221/this.camera.aspect)/.536;
    const y=this.solid.visible?altitude-9:altitude;
    this.controls.target.set(0,y,0);
    this.camera.position.set(0,y+distance*(this.solid.visible?.23:.065),distance);
    this.controls.minDistance=85;this.controls.maxDistance=distance*2.6;this.controls.update();
    this.dirty=true;
  }
  set(data){
    const bodyKey=data.mode==='independent'?'independent':'linked';
    if(this.key!==bodyKey){
      clear(this.world);
      this.key=bodyKey;
      this.bodies=anatomy(data).map(organism);
      this.sparks=lights(sample(1450,i=>[310*(seed(i*3001)-.5),altitude+170*(seed(i*1701)-.5),130*(seed(i*3851)-.6)]),'#aadfe4',5,.64);
      this.threads=new T.Group();
      this.world.add(this.sparks,this.threads,...this.bodies.map(b=>b.group));
    }
    clear(this.threads);
    this.matches=data.matches;
    const curves=this.matches.map(({cell,rank})=>sample(48,t=>bridge(cell,t,rank)));
    this.fibres=strands(curves,'#ffb65c',.14);
    this.bright=strands(curves,'#ffe6b2',.7);
    // One glint on each line, distributed along its span.
    this.tip=lights(curves.map((c,i)=>c[9+Math.floor(31*seed(i+1))]),'#ffbd64',10,1.55);
    this.hot=lights(Array.from({length:32},()=>[0,0,0]),'#ffe5b8',25,2.2);
    this.hot.frustumCulled=false;
    this.threads.add(this.fibres,this.bright,this.tip,this.hot);
    this.dirty=true;
  }
  preview(mesh){
    clear(this.solid);
    this.world.visible=!mesh;this.solid.visible=!!mesh;
    if(mesh){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(mesh.positions,3));geo.setIndex(new T.BufferAttribute(mesh.indices,1));geo.computeVertexNormals();
      const model=new T.Mesh(geo,new T.MeshStandardMaterial({color:'#f0e0c7',roughness:.48,metalness:.08}));
      model.scale.setScalar(1/mesh.scale);this.solid.add(model);
    }
    this.reset();
  }
  render(time,playing,whole,spin){
    this.controls.autoRotate=spin;this.controls.update();
    const n=whole?this.matches.length:eventCount(this.matches,time);
    if(!this.dirty&&!playing&&this.time===time&&this.n===n&&this.playing===playing&&this.whole===whole)return;
    this.time=time;this.n=n;this.playing=playing;this.whole=whole;
    // On a phone hundreds of strands share the same few pixels.
    const spread=Math.min(1,this.renderer.domElement.width/1040);
    this.fibres.material.opacity=.14*spread;
    this.tip.material.uniforms.power.value=1.55*spread;
    this.fibres.geometry.setDrawRange(0,96*n);
    this.tip.geometry.setDrawRange(0,n);
    const motion=playing&&!this.reduced;
    const selected=!whole&&!playing&&n>0&&this.matches[n-1].time===time;
    const first=motion?eventCount(this.matches,time-.48):selected?n-1:n;
    this.bright.material.opacity=selected?1:.7;
    this.bright.geometry.setDrawRange(96*first,96*(n-first));
    const pos=this.hot.geometry.attributes.position;
    for(let i=first;i<Math.min(n,first+pos.count);i++){
      const m=this.matches[i], t=selected?.5:(time-m.time)/.48;
      pos.setXYZ(i-first,...bridge(m.cell,t,m.rank));
    }
    pos.needsUpdate=true;this.hot.geometry.setDrawRange(0,Math.min(pos.count,n-first));
    for(const {group,pulse,side} of this.bodies){
      const scale=whole?1:.68+.32*Math.sqrt(time/32);
      const beat=motion?(1-(time*4%1))**3:0;
      const breath=motion?.015*sin(tau*time/4):0;
      group.scale.setScalar(scale+breath+beat*.007);
      group.position.set(side*center*(1-group.scale.x),altitude*(1-group.scale.y),0);
      pulse.material.uniforms.power.value=1.7+beat*.6;
    }
    this.sparks.position.y=this.reduced?0:4*sin(time*tau/32);
    this.renderer.render(this.stage,this.camera);
    this.dirty=false;
  }
}
