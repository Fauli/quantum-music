import * as T from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';
import fibre from './fibre.glsl';
import {start,end,point,strandBeads,crosses} from './shape.mjs';
const tau=2*Math.PI;
const palette=[['#5ffbed','#023365'],['#ff6484','#650d36'],['#b696ff','#2b169e']];
const vec=p=>new T.Vector3(p[0],p[1],p[2]);
const rand=i=>{const v=Math.sin(i*34.76+.3)*5678.4;return v-Math.floor(v)};
const vertex=`varying vec3 vN,vEye;varying vec2 vUV;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vN=normalMatrix*normal;vEye=-p.xyz;vUV=uv;
  gl_Position=projectionMatrix*p;
}`;

// Cross sections twist along a smooth centreline. Small satellite wires
// catch thin highlights outside the main bundle.
function bundle(code,id,wire=0){
  const pos=[],norm=[],uv=[],idx=[];
  const sides=wire?6:56,n=352;
  for(let j=0;j<=n;j++){
    const t=start+(end-start)*j/n;
    const p=point(code,id,t),mid=vec(p);
    const f=vec(point(code,id,t+.0001)).sub(vec(point(code,id,t-.0001))).normalize();
    const a=new T.Vector3(-f.y,f.x,0).normalize(),b=new T.Vector3().crossVectors(f,a);
    const twist=13*t+.45*Math.sin(19*t+id*3);
    if(wire){
      const w=wire*2.095-twist,r=p[3]+.55+.9*Math.sin(8*t+id)**2;
      mid.addScaledVector(a,r*Math.cos(w)).addScaledVector(b,r*Math.sin(w));
    }
    for(let k=0;k<=sides;k++){
      const theta=k*tau/sides;
      const r=wire?.128:p[3]*(.95+.053*Math.cos(7*(theta+twist))+.075*Math.sin(3*(theta+twist)));
      const axis=a.clone().multiplyScalar(Math.cos(theta)).addScaledVector(b,Math.sin(theta));
      pos.push(...mid.clone().addScaledVector(axis,r).toArray());
      norm.push(...axis.toArray());uv.push(t,theta);
      if(j&&k){
        const i=j*(sides+1)+k;
        idx.push(i-sides-2,i-sides-1,i-1,i-sides-1,i,i-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);return g;
}

function sparks(positions,tones,sizes,opacity){
  const g=new T.BufferGeometry();
  for(const [name,array,num] of [['position',positions,3],['tone',tones,3],['diameter',sizes,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,num));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{opacity:{value:opacity},pixel:{value:1}},
    vertexShader:`attribute vec3 tone;attribute float diameter;uniform float pixel;varying vec3 v;
    void main(){v=tone;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(diameter*pixel*210./-p.z,1.,210.);}`,
    fragmentShader:`uniform float opacity;varying vec3 v;
    void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);
      gl_FragColor=vec4(v,opacity*a*a*a);}`});
  return new T.Points(g,mat);
}
function clear(group){
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  group.clear();
}
function jewel(p,r,terminal=false){
  const mesh=new T.Mesh(new T.SphereGeometry(r,36,26),
    new T.ShaderMaterial({vertexShader:vertex,fragmentShader:`
      varying vec3 vN,vEye;
      void main(){
        vec3 n=normalize(vN),v=normalize(vEye),r=reflect(-v,n);
        float edge=pow(1.-max(dot(n,v),0.),2.);
        vec3 c=mix(vec3(.36,.12,.035),vec3(1.,.7,.25),.5+.5*n.y);
        c+=vec3(.83,.46,.21)*smoothstep(.36,.91,abs(r.y+.23*r.x));
        c+=vec3(1.,.9,.77)*pow(max(0.,dot(r,normalize(vec3(-.53,.72,.62)))),14.);
        c+=vec3(.6,.33,.06)*edge;
        gl_FragColor=vec4(c,1.);
      }`}));
  mesh.position.copy(vec(p));if(terminal)mesh.scale.x=1.22;return mesh;
}

export class BraidScene{
  constructor(canvas,reduced,flip,inspect){
    this.canvas=canvas;this.reduced=reduced;
    this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    this.r.setPixelRatio(Math.min(2,devicePixelRatio));this.r.setClearColor(0,0);
    this.scene=new T.Scene();this.main=new T.Group();this.scene.add(this.main);
    this.camera=new T.PerspectiveCamera(32,1,1,850);
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.enablePan=false;this.controls.enableZoom=false;
    this.controls.enableDamping=!reduced;this.controls.rotateSpeed=.72;
    this.scene.add(new T.HemisphereLight(0xfff1d6,0x365071,1.35));
    for(const [v,c,a] of [[[-65,150,90],0xffedce,2.3],[[45,-12,-40],0x62cee6,3]]){
      const l=new T.DirectionalLight(c,a);l.position.set(...v);this.scene.add(l);
    }
    const pos=[],tones=[],sizes=[];
    for(let i=0;i<1250;i++){
      pos.push((rand(i)-.5)*415,(rand(i+30)-.5)*195,-115+rand(i+3000)*166);
      tones.push(.65,.86,1);sizes.push(.35+rand(i+2000)**6*3.4);
    }
    this.stars=sparks(pos,tones,sizes,.95);this.scene.add(this.stars);
    this.uniforms={clock:{value:0},head:{value:-2},hit:{value:0}};
    this.printing=false;this.zoom=1;
    this.resize();
    new ResizeObserver(()=>this.resize()).observe(canvas);
    let down;
    const coords=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
    const pick=(x,y,list,radius)=>list.map((v,i)=>{const [a,b]=this.project(v);return {i,d:Math.hypot(a-x,b-y)}})
      .sort((a,b)=>a.d-b.d).find(p=>p.d<radius)?.i;
    canvas.addEventListener('pointerdown',e=>{
      if(this.printing||!e.isPrimary||e.button!==0)return;
      const [x,y]=coords(e),cross=pick(x,y,this.centres,Math.min(32,this.w*.054));
      const bead=pick(x,y,this.beads.map(b=>b.point),Math.min(27,this.w*.035));
      down={x,y,cross,bead};
      if(cross!=null){this.controls.enabled=false;canvas.setPointerCapture(e.pointerId)}
    },true);
    canvas.addEventListener('pointerup',e=>{
      if(!e.isPrimary||!down)return;
      const {x,y,cross,bead}=down;down=null;this.controls.enabled=true;
      const [a,b]=coords(e),d=Math.hypot(a-x,b-y);
      if(cross!=null&&d>10){flip(cross);return}
      if(d>7)return;
      if(bead!=null)inspect(this.beads[bead].shot);
      else if(cross!=null)flip(cross);
    });
    canvas.addEventListener('pointercancel',()=>{this.controls.enabled=true;down=null});
  }
  project(p){
    const v=vec(p).applyMatrix4(this.main.matrixWorld).project(this.camera);
    return [(v.x+1)*this.w/2,(1-v.y)*this.h/2];
  }
  reset(){
    this.zoom=1;
    this.controls.autoRotate=false;
    this.controls.enableDamping=false;this.controls.update();
    this.controls.enableDamping=!this.reduced;
    this.camera.position.set(this.printing?90:0,this.printing?40:0,this.distance);
    this.controls.target.set(0,0,0);this.controls.update();this.resize();
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return;
    this.w=w;this.h=h;this.r.setSize(w,h,false);
    const aspect=w/h;this.camera.aspect=aspect;
    const span=this.printing?Math.max(225,110/aspect):Math.max(90,215/aspect);
    this.distance=span/(2*Math.tan(16*Math.PI/180))/this.zoom;
    if(!this.camera.position.length())this.camera.position.z=1;
    this.camera.position.setLength(this.distance);
    this.camera.far=this.distance+550;
    this.camera.updateProjectionMatrix();
    this.pixel=h/span*this.r.getPixelRatio();
    this.stars.material.uniforms.pixel.value=this.r.getPixelRatio();
  }
  changeZoom(factor){
    this.zoom=Math.min(3,Math.max(.38,this.zoom*factor));this.resize();
  }
  set(score){
    clear(this.main);
    if(this.printing){this.printing=false;this.reset()}
    this.stars.visible=true;
    const {code}=score;
    this.bounds=[];
    for(let k=0;k<=44;k++)for(let i=0;i<3;i++)
      this.bounds.push(vec(point(code,i,start+(end-start)*k/44)));
    this.centres=crosses(code);this.beads=strandBeads(score);
    const positions=[],tones=[],sizes=[];
    for(let i=0;i<3;i++){
      const [hue,deep]=palette[i].map(c=>new T.Color(c).convertLinearToSRGB());
      const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fibre,
        uniforms:{...this.uniforms,hue:{value:hue},deep:{value:deep},seed:{value:i*3}}});
      this.main.add(new T.Mesh(bundle(code,i),mat));
      for(let j=1;j<=3;j++)this.main.add(new T.Mesh(bundle(code,i,j),
        new T.MeshBasicMaterial({color:j===1?0xffe8bd:palette[i][0],transparent:true,opacity:.76})));
      for(let j=0;j<=94;j++){
        const t=start+(end-start)*j/94,p=point(code,i,t);
        positions.push(...p.slice(0,3));tones.push(...hue.toArray());sizes.push(27);
      }
    }
    this.glow=sparks(positions,tones,sizes,.16);this.main.add(this.glow);
    this.pearls=this.beads.map(({point:p})=>{
      const m=jewel(p,p[3]+2.3);this.main.add(m);return m;
    });
    for(const side of [-1,1]){
      const m=jewel([side*88,0,0],5.7,true);this.main.add(m);
      for(let k=0;k<3;k++){
        const band=new T.Mesh(new T.TorusGeometry(5.65-.13*k,.38,8,42),new T.MeshBasicMaterial({color:0xffdf96}));
        band.rotation.y=Math.PI/2;band.position.x=side*(88-k*1.15);this.main.add(band);
      }
    }
    this.flash=sparks([0,0,0],[1,.63,.17],[35],1.9);this.main.add(this.flash);
    this.resize();
  }
  print(file){
    clear(this.main);
    this.printing=true;this.main.rotation.set(0,0,0);this.stars.visible=false;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(file.positions,3));g.setIndex(new T.BufferAttribute(file.indices,1));
    g.computeVertexNormals();g.center();
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xe5c59d,roughness:.38,metalness:.24}));
    mesh.scale.setScalar(180/file.size.y);this.main.add(mesh);this.reset();
  }
  fit(){
    // Solve the camera distance needed to keep each strand inside the
    // frustum when dragging the long axis towards the camera or upright.
    // Manual zoom is applied afterwards, so close-ups are still possible.
    this.main.updateMatrix();
    this.camera.updateMatrixWorld();
    const tan=Math.tan(16*Math.PI/180),aspect=this.camera.aspect;
    const v=new T.Vector3();
    const axes=new T.Matrix4().extractRotation(this.camera.matrixWorldInverse).multiply(this.main.matrix);
    let d=this.distance*this.zoom;
    for(const p of this.bounds){
      v.copy(p).applyMatrix4(axes);
      const vertical=(Math.abs(v.y)+7.6)/.77;
      const horizontal=(Math.abs(v.x)+7.6)/(.93*aspect);
      d=Math.max(d,v.z+Math.max(vertical,horizontal)/tan);
    }
    this.camera.position.setLength(d/this.zoom);
    this.pixel=this.h*this.r.getPixelRatio()/(2*tan*d/this.zoom);
  }
  render({head=-2,selected,spin,active}){
    if(!this.w)return;
    const time=performance.now()*.001;
    this.controls.autoRotate=spin;this.controls.autoRotateSpeed=1.6;this.controls.update();
    if(!this.printing){
      const clock=this.reduced?0:time;
      this.uniforms.clock.value=clock;this.uniforms.head.value=head;
      this.main.rotation.set(.14+.1*Math.sin(clock*.48),.06*Math.sin(clock*.28),.035);
      this.fit();
      this.stars.rotation.z=clock*.012;
      this.glow.material.uniforms.pixel.value=this.pixel;
      this.flash.material.uniforms.pixel.value=this.pixel;
      this.flash.visible=false;
      this.pearls.forEach((m,i)=>{
        const on=this.beads[i].shot===selected;
        m.scale.setScalar(on?1.16:1);
        if(on){this.flash.visible=true;this.flash.position.copy(m.position);this.flash.position.z+=7}
      });
      this.uniforms.hit.value=active&&this.flash.visible?1:0;
    }
    this.r.render(this.scene,this.camera);
  }
}
