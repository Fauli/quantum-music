import {relief,droplets} from './signal.mjs';
import common from './common.glsl';
import horizon from './horizon.glsl';
import bloom from './bloom.glsl';
import tide from './tide.glsl';
import {duration} from '../reef/data.mjs';

const fragments={horizon,bloom,tide};
const neutral=new Float32Array(16).fill(1);
const vertex=`#version 300 es
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
}`;
function pipeline(gl,key){
  const program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const msg=gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw Error(msg);
    }
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  try{
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,common+'\n'+fragments[key]);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  }catch(e){gl.deleteProgram(program);throw e}
  const loc=name=>gl.getUniformLocation(program,name);
  return {program,drops:loc('drops[0]'),lift:loc('lift'),size:loc('uSize'),phase:loc('phase'),drag:loc('drag'),signal:loc('signal'),cells:loc('bins[0]')};
}

// A single full-screen triangle. Scenes compile on demand and share a context.
export class ShaderRenderer{
  constructor(canvas){
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
    if(!this.gl)throw Error('WebGL 2 unavailable');
    this.cache=new Map();
    this.pixels=1300000;
    this.resetRate();
  }
  resetRate(){
    this.start=0;this.frames=0;
  }
  adapt(now){
    if(!this.start)this.start=now;
    if(++this.frames<32)return;
    const elapsed=(now-this.start)/(this.frames-1);
    if(elapsed>45)this.pixels=Math.max(240000,this.pixels*.72);
    else if(elapsed<30)this.pixels=Math.min(2100000,this.pixels*1.18);
    this.resetRate();
  }
  render(state,sample,exporting=false,left){
    const {canvas,gl}=this;
    if(gl.isContextLost())return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    if(!this.cache.has(state.scene))this.cache.set(state.scene,pipeline(gl,state.scene));
    const u=this.cache.get(state.scene);
    const factor=exporting?2560/Math.max(width,height):
      Math.min(devicePixelRatio,Math.sqrt((state.frozen?2300000:this.pixels)/(width*height)));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.useProgram(u.program);
    gl.uniform2f(u.size,w,h);
    gl.uniform1f(u.phase,state.position*Math.PI*2/duration);
    gl.uniform2fv(u.drag,state.drag);
    // Draw each half in the original projection, with exactly the same
    // time and camera. The scissor test limits the pixels shaded per pass.
    const paint=sample=>{
      if(u.drops&&sample)gl.uniform4fv(u.drops,droplets(sample,state.position*Math.PI*2/duration,state.drag));
      gl.uniform1f(u.lift,sample?relief(sample.cells):0);
      gl.uniform3fv(u.signal,sample?sample.signal:[0,0,0]);
      gl.uniform1fv(u.cells,sample?sample.cells:neutral);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    if(state.split){
      const stop=Math.round(w*state.split/100);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0,0,stop,h);
      paint(left);
      gl.scissor(stop,0,w-stop,h);
    }
    paint(sample);
    if(state.split)gl.disable(gl.SCISSOR_TEST);
  }
}
