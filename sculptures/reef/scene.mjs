import * as T from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {along} from './shape.mjs';
import {eventCount} from './data.mjs';

const color = hex => new T.Color(hex);
const vec = p => new T.Vector3(...p);
const tau = Math.PI*2;
const fraction = x => x - Math.floor(x);
const noise = n => fraction(Math.sin(n*142.57+3.07)*34866.63);
const clamp = x => Math.min(1,Math.max(0,x));

// Join all of the tapered tubes in a layer into one buffer. The spines are
// appended in shot order, so arbitrary seeking only changes the draw range.
function tubes(paths,segments,sides,warm=false) {
  const pos=[],norm=[],col=[],faces=[];
  const colors = warm ? ['#481f42','#e05c3c','#ffb562'] : ['#152354','#15688b','#68eece'];
  const [low,mid,high]=colors.map(color);
  const geo=new T.BufferGeometry();
  for(const path of paths){
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(p.slice(0,3))));
    const frames=curve.computeFrenetFrames(segments,false);
    const start=pos.length/3;
    for(let j=0;j<=segments;j++){
      const t=j/segments,p=curve.getPointAt(t),radius=along(path,t)[3];
      const h=clamp((p.y+.14*Math.abs(p.x)+.16*p.z)/108);
      const shade=h<.56?low.clone().lerp(mid,h/.56):mid.clone().lerp(high,(h-.56)/.44);
      for(let k=0;k<sides;k++){
        const a=tau*k/sides;
        const n=frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j],Math.sin(a));
        const v=p.clone().addScaledVector(n,radius);
        pos.push(...v.toArray());norm.push(...n.toArray());col.push(...shade.toArray());
        if(j){
          const i=start+(j-1)*sides+k,next=start+(j-1)*sides+(k+1)%sides;
          faces.push(i,next,i+sides,next,next+sides,i+sides);
        }
      }
    }
    const last=start+segments*sides;
    for(let k=1;k<sides-1;k++)faces.push(last,last+k,last+k+1,start,start+k+1,start+k);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(faces);
  const mat=new T.MeshPhysicalMaterial({vertexColors:true,metalness:.26,roughness:.34,clearcoat:.43,iridescence:.25,side:T.DoubleSide});
  const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
}

function dispose(group) {
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.instanceMatrix&&o.dispose()});
  group.clear();
}

function particles(points,opacity,size,shade){
  const geometry=new T.BufferGeometry().setFromPoints(points.map(vec));
  const material=new T.ShaderMaterial({
    uniforms:{opacity:{value:opacity},size:{value:size},tone:{value:color(shade)}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float size;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=min(140.,size*280./max(25.,-p.z));}`,
    fragmentShader:`uniform vec3 tone;uniform float opacity;
      void main(){float falloff=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(tone,opacity*falloff*falloff*falloff);}`
  });
  return new T.Points(geometry,material);
}

export class ReefScene{
  constructor(canvas,reduced=false) {
    this.reduced=reduced;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
    const renderer=this.renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(33,1,.1,1500);
    // Let visitors scroll from the artwork into the story. A trackpad pinch
    // arrives as a Ctrl-wheel event. Keep normal zoom in full screen.
    canvas.addEventListener('wheel',event=>{
      if(!event.ctrlKey&&!event.metaKey&&!canvas.closest(':fullscreen,.immersive'))event.stopImmediatePropagation();
    },{capture:true,passive:true});
    this.controls=new OrbitControls(this.camera,canvas);
    canvas.style.touchAction='pan-y';
    this.controls.enablePan=false;this.controls.minDistance=110;this.controls.maxDistance=620;
    this.controls.maxPolarAngle=Math.PI*.498;this.controls.autoRotateSpeed=.47;
    this.controls.addEventListener('change',()=>{this.dirty=true});
    this.reef=new T.Group();this.print=new T.Group();scene.add(this.reef,this.print);
    const key=new T.DirectionalLight('#ffe9cc',2.55);key.position.set(-130,210,140);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-150,right:150,top:182,bottom:-100,near:10,far:620});
    key.shadow.normalBias=.35;key.shadow.bias=-.0003;
    const rim=new T.DirectionalLight('#8ffdf1',3.25);rim.position.set(20,120,-115);
    const side=new T.DirectionalLight('#ffa787',1.15);side.position.set(158,55,78);
    scene.add(key,rim,side,new T.HemisphereLight('#bceaff','#6b5475',1.11));
    const floor=new T.Mesh(new T.PlaneGeometry(1600,1600),new T.ShadowMaterial({color:'#020811',opacity:.45}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.1;scene.add(floor);
    this.motes=particles(Array.from({length:550},(_,i)=>[(noise(i)-.5)*525,noise(i+889)*235-24,(noise(i*4+321)-.65)*260]),.60,4.5,'#78e6da');
    scene.add(this.motes);
    this.reset();
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);this.resize();
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.renderer.domElement;
    if(!w||!h)return;
    this.renderer.setSize(w,h,false);
    const a=this.camera.aspect=w/h;
    this.camera.fov=2*Math.atan(Math.max(.282,.472/a))*180/Math.PI;
    this.camera.updateProjectionMatrix();this.dirty=true;
  }
  reset(){
    this.controls.target.set(0,62,2);this.camera.position.set(36,114,269);
    this.controls.update();this.dirty=true;
  }
  set(shape,events){
    dispose(this.reef);dispose(this.print);this.events=events;
    this.shape=shape;this.lastCount=-1;
    const {base,plumes,buds,foot}=shape;
    const mound=new T.Mesh(new T.CylinderGeometry(foot.radius-2,foot.radius,foot.height,96),
      new T.MeshStandardMaterial({color:'#1f5d69',roughness:.34,metalness:.32}));
    mound.position.y=foot.height/2;mound.receiveShadow=true;
    this.reef.add(mound,tubes(base,22,9));
    const caps=new T.InstancedMesh(new T.SphereGeometry(1,10,8),
      new T.MeshStandardMaterial({metalness:.18,roughness:.35}),base.length);
    base.forEach((path,i)=>{
      const [x,y,z,r]=path.at(-1);
      caps.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z));
      const h=clamp((y+.14*Math.abs(x)+.16*z)/108);
      caps.setColorAt(i,h<.56?color('#152354').lerp(color('#15688b'),h/.56):color('#15688b').lerp(color('#68eece'),(h-.56)/.44));
    });
    this.reef.add(caps);
    this.stalks=plumes.map(({stem,voice})=>{
      const mesh=tubes([stem],60,10,true);
      this.reef.add(mesh);
      return {mesh,voice,events:buds.filter(b=>b.voice===voice)};
    });
    this.fingers=this.beads=null;
    if(buds.length){
      this.fingers=tubes(buds.map(b=>b.path),4,7,true);
      this.beads=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({
        color:'#ffad54',metalness:.14,roughness:.26,emissive:'#ff6419',emissiveIntensity:.7
      }),buds.length);
      const transform=new T.Matrix4();
      buds.forEach((b,i)=>this.beads.setMatrixAt(i,transform.makeScale(b.radius,b.radius,b.radius).setPosition(...b.tip)));
      this.beads.instanceMatrix.needsUpdate=true;
      this.aura=particles(buds.map(b=>b.tip),.68,33,'#ff862c');
      this.flashes=particles(buds.map(b=>b.tip),1.82,77,'#ffda84');
      this.flashes.material.depthTest=false;
      this.reef.add(this.fingers,this.beads,this.aura,this.flashes);
    }
    this.dirty=true;
  }
  pick(x,y){
    if(!this.reef.visible||!this.beads?.count)return -1;
    const rect=this.renderer.domElement.getBoundingClientRect();
    const cast=new T.Raycaster();
    cast.setFromCamera(new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height),this.camera);
    const exact=cast.intersectObject(this.beads,false)[0];
    if(exact)return exact.instanceId;
    // A larger screen-space target also makes the tiny buds usable by touch.
    let best=10**2,chosen=-1;
    for(let i=0;i<this.beads.count;i++){
      const p=vec(this.shape.buds[i].tip).project(this.camera);
      const d=((p.x+1)*rect.width/2+rect.left-x)**2+((1-p.y)*rect.height/2+rect.top-y)**2;
      if(d<best){best=d;chosen=i}
    }
    return chosen;
  }
  showPrint(result){
    dispose(this.print);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(result.positions,3));geo.setIndex(new T.BufferAttribute(result.indices,1));geo.computeVertexNormals();
    const model=new T.Mesh(geo,new T.MeshStandardMaterial({color:'#dbd6c6',roughness:.68,metalness:0}));
    model.scale.setScalar(1/result.scale);model.castShadow=true;model.receiveShadow=true;this.print.add(model);
    this.dirty=true;
  }
  printMode(active){
    this.print.visible=active;this.reef.visible=!active;this.motes.visible=!active;this.dirty=true;
  }
  render(time,playing,whole,rotate,focus=-1){
    this.controls.autoRotate=rotate;this.controls.update();
    if(this.reef.visible&&this.fingers){
      const n=whole?this.events.length:eventCount(this.events,time);
      if(n!==this.lastCount){
        this.lastCount=n;
        this.fingers.geometry.setDrawRange(0,n*this.fingers.geometry.index.count/this.events.length);
        this.beads.count=n;this.aura.geometry.setDrawRange(0,n);
        for(const {mesh,events} of this.stalks){
          const k=events.findLastIndex(b=>b.index<n);
          mesh.visible=k>=0;
          if(k>=0)mesh.geometry.setDrawRange(0,k===events.length-1?mesh.geometry.index.count:Math.ceil(events[k].t*60)*60);
        }
        this.dirty=true;
      }
      const flash=playing&&!this.reduced;
      const first=flash?eventCount(this.events,time-.36):focus;
      this.flashes.geometry.setDrawRange(Math.max(0,first),flash?Math.max(0,n-first):Number(focus>=0));
      if(flash||this.focus!==focus||this.wasPlaying!==playing)this.dirty=true;
      this.focus=focus;this.wasPlaying=playing;
    }
    if(!this.reduced&&this.motes.visible&&time!==this.lastTime) {
      this.lastTime=time;
      this.motes.position.y=4*Math.sin(tau*time/32);this.motes.rotation.y=.08*Math.sin(tau*time/32);this.dirty=true;
    }
    if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false}
  }
}
