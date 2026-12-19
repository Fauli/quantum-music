import * as T from 'three';
import sky from './sky.glsl';
import crystalVert from './crystal.vert';
import crystalFrag from './crystal.frag';
import {seed,grove,crystal} from './geometry.mjs';
import {samples,sites,phases,home,lerp} from './data.mjs';

const flat=`precision highp float;
attribute vec3 position;
varying vec2 uv;
void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`;
const dot=`precision highp float;
varying vec3 tint;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  gl_FragColor=vec4(tint*(.7*exp(-6.*d*d)+.3*pow(max(0.,1.-d),2.)),1.);
}`;
const stream=`precision highp float;
attribute vec3 position;
attribute float label;
uniform float t,filterA,filterB,dpr;
varying vec3 tint;
void main(){
  float x=position.x,a=x*6.2831853;
  float h=position.y;
  float f=a*(1.04+h*.33)+t*(h-2.)+h*2.1;
  float mid=.096*sin(f)+.044*cos(a*2.6+t*2.+h)+.075*sin(a*1.75+t*2.);
  float w=.045+.106*pow(abs(sin(f*.91+cos(t+h))),2.);
  float u=position.z;
  float y=.51+mid+w*(.8*sin(u*142.+2.*t)+.45*sin(u*37.+t))+.42*pow(u,8.)*cos(532.*u+t);
  float power=1.-(label>0.?filterA:filterB);
  tint=mix(vec3(.15,.9,1.),vec3(1.,.32,.56),label)*power*(.29+u*.38);
  gl_Position=vec4(x*2.-1.,y*2.-1.,0.,1.);
  gl_PointSize=dpr*(1.8+pow(u,9.)*4.2);
}`;
const trees=`precision highp float;
attribute vec3 position;
attribute float aSeed;
uniform float t,level[48],dpr;
varying vec3 tint;
void main(){
  float site=position.z;
  float v=level[int(site)],y=position.y;
  float heat=smoothstep(.055,.62,v);
  vec3 cool=vec3(.038,.65,.83);
  vec3 fire=mix(vec3(1.,.12,.02),vec3(1.7,.97,.21),smoothstep(.31,.89,v));
  float x=(site+.5+position.x*1.18)/15.;
  float wind=sin(t*2.+site*1.72+y*4.5);
  x+=wind*.011*y;
  tint=mix(cool,fire,heat)*(.32+v*1.14);
  #ifdef EMBER
    y=fract(y+t*.159155*(1.+floor(aSeed*3.)));
    x+=(sin(y*13.+t*3.+aSeed*3.)*.014+.025*wind)*y;
    tint*=sin(y*3.14159)*(.22+aSeed)*(.04+heat);
    gl_PointSize=dpr*(1.7+aSeed*4.);
  #else
    y*=.83+.39*v;
    #ifdef LEAF
      tint*=.47+aSeed*.94+.26*sin(t*3.+aSeed*30.);
      gl_PointSize=dpr*(2.1+aSeed*5.6+v*3.);
    #else
      tint*=.59+.23*cos(site*11.+y*13.);
    #endif
    #ifdef LAKE
      y=-y*.53;
      x+=.004*sin(y*489.+t*5.+site);
      tint*=.18;
    #endif
  #endif
  gl_Position=vec4(2.*x-1.,2.*(.178+y)-1.,0.,1.);
}`;
const twig=`precision highp float;
varying vec3 tint;
void main(){gl_FragColor=vec4(tint,1.);}`;

const attr=(g,name,data,size)=>g.setAttribute(name,new T.Float32BufferAttribute(data,size));
const uniform=value=>({value});
const scatter={transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending};
function object(group,primitive,uniforms,vertexShader,fragmentShader,defines={},flags=scatter){
  const g=new T.BufferGeometry();
  const mat=new T.RawShaderMaterial({uniforms,glslVersion:T.GLSL3,defines,...flags,
    vertexShader:vertexShader.replaceAll('attribute ','in ').replaceAll('varying ','out '),
    fragmentShader:'out highp vec4 result;\n'+fragmentShader.replaceAll('varying ','in ').replaceAll('gl_FragColor','result')});
  const mesh=new primitive(g,mat);
  mesh.frustumCulled=false;group.add(mesh);
  return g;
}
function background(group,uniforms,piece){
  const g=object(group,T.Mesh,uniforms,flat,sky,{[piece.toUpperCase()]:1},{depthTest:false,depthWrite:false});
  attr(g,'position',[-1,-1,0,3,-1,0,-1,3,0],3);
  group.children[0].renderOrder=-10;
}
function forest(group,u){
  const {branches,buds,embers}=grove();
  const split=(g,points)=>{
    const xyz=[],weights=[];
    for(let i=0;i<points.length;i+=4){
      xyz.push(points[i],points[i+1],points[i+2]);weights.push(points[i+3]);
    }
    attr(g,'position',xyz,3);attr(g,'aSeed',weights,1);
  };
  for(const layer of [{LAKE:1},{}]){
    const g=object(group,T.LineSegments,u,trees,twig,layer);
    attr(g,'position',branches,3);
    split(object(group,T.Points,u,trees,dot,{...layer,LEAF:1}),buds);
  }
  split(object(group,T.Points,u,trees,dot,{EMBER:1}),embers);
}
function dust(group,u,map,basis){
  const xyz=[],tag=[];
  for(let x=0;x<phases;x++){
    map[basis+'-'+x].words.forEach((word,i)=>{
      if(word&1)return;
      const k=3*(x*samples+i);
      xyz.push((x+seed(k))/phases,Math.floor(3*seed(k+1)),seed(k+2));
      tag.push(word>>1);
    });
  }
  const g=object(group,T.Points,u,stream,dot);
  attr(g,'position',xyz,3);attr(g,'label',tag,1);
  return group.children.at(-1);
}
function shards(group,u){
  const {points,centres,corners,ids}=crystal();
  const g=object(group,T.Mesh,u,crystalVert,crystalFrag,{},{side:T.DoubleSide});
  attr(g,'position',points,3);attr(g,'centre',centres,3);attr(g,'corner',corners,3);
  const flight=[];
  for(const id of ids)flight.push(seed(id*4),seed(id*4+1),seed(id*4+2),seed(id*4+3));
  attr(g,'flight',flight,4);
  attr(g,'miss',new Float32Array(ids.length*2),2);
  return g.attributes.miss;
}
const travel=word=>{
  let x=word^home,n=0;
  while(x){n++;x&=x-1}
  return n?.41+.21*Math.sqrt(n):0;
};

export class Gallery{
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    this.renderer.debug.onShaderError=(gl,p,v,f)=>{
      throw Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' '));
    };
    this.camera=new T.Camera();
    this.cache={};
    this.u={aspect:uniform(1),dpr:uniform(1),level:uniform(new Float32Array(48)),t:uniform(0),
      filterA:uniform(0),filterB:uniform(0),focus:uniform(0),changed:uniform(0),turn:uniform(0)};
  }
  prepare(piece,map){
    const u=this.u;
    const group=this.cache[piece]=new T.Scene();
    background(group,u,piece);
    if(piece==='eraser'){
      this.erase=dust(group,u,map,'erase');
      this.path=dust(group,u,map,'path');
    }else if(piece==='wildfire')forest(group,u);
    else this.miss=shards(group,u);
    return group;
  }
  render(state,track,map,cursor,turn,large=false){
    const {piece,mode,basis,t}=state;
    const {i,j,mix}=cursor;
    const group=this.cache[piece]??this.prepare(piece,map);
    const canvas=this.renderer.domElement;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=large?2560/Math.max(w,h):Math.min(1.7,devicePixelRatio,Math.sqrt(1350000/(w*h)));
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height)this.renderer.setSize(width,height,false);
    const u=this.u;
    u.aspect.value=w/h;u.t.value=t/32*Math.PI*2;
    u.turn.value=turn;
    u.dpr.value=Math.max(.56,Math.min(scale,width/1010,Math.sqrt(width*height/480000)));
    if(piece==='eraser'){
      this.erase.visible=basis==='erase';this.path.visible=!this.erase.visible;
      u.filterA.value=+(mode==='a');u.filterB.value=+(mode==='b');
      u.focus.value=t/32;
      track.forEach((d,k)=>u.level.value[k]=d.rate);
    }else if(piece==='wildfire'){
      for(let q=0;q<sites;q++)u.level.value[q]=lerp(track[i].ones[q],track[j].ones[q],mix);
    }else{
      u.changed.value=mode==='flip'&&i>=6?1:0;
      for(let k=0;k<samples;k++){
        const a=track[i].words[k],b=track[j].words[k];
        const f=lerp(+(a!==home),+(b!==home),mix),d=lerp(travel(a),travel(b),mix);
        for(let s=0;s<3;s++)this.miss.setXY(3*k+s,f,d);
      }
      this.miss.needsUpdate=true;
    }
    this.renderer.render(group,this.camera);
  }
}
