import background from './sky.glsl';
import vertex from './dust.vert';
import {columns,rows,perPixel} from './data.mjs';
const plane=`#version 300 es
out vec2 pos;
void main(){
  pos=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(pos,0.,1.);
}`;
const star=`#version 300 es
precision highp float;
in vec3 tint;
in float spark;
out vec4 color;
void main(){
  vec2 p=(gl_PointCoord-.5)*2.;
  float dd=dot(p,p);
  float glow=.09*exp(-dd*3.8)+.31*exp(-dd*22.)+.96*exp(-dd*99.);
  float streak=exp(-abs(p.x)*29.-abs(p.y)*3.)+exp(-abs(p.y)*26.-abs(p.x)*4.);
  color=vec4(tint*(glow+.23*spark*streak)+tint*tint*.38*exp(-155.*dd),1.);
}`;
function link(gl,v,f){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return Object.fromEntries(['t','unit','scan','extent','touch','fades'].map(key=>[key,gl.getUniformLocation(program,key)]).concat([['program',program]]));
}

export function field(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl)return simple(canvas);
  const sky=link(gl,plane,background),stars=link(gl,vertex,star);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(0,1,gl.UNSIGNED_BYTE,false,0,0);gl.enableVertexAttribArray(0);
  gl.blendFunc(gl.ONE,gl.ONE);
  let saved;
  return ({codes,phase,progress,weights,cursor,scan},w,h,unit)=>{
    gl.viewport(0,0,w,h);
    if(saved!==codes){gl.bufferData(gl.ARRAY_BUFFER,codes,gl.STATIC_DRAW);saved=codes}
    for(const layer of [sky,stars]){
      gl.useProgram(layer.program);
      gl.uniform2f(layer.extent,w/(2*unit),h/(2*unit));gl.uniform1f(layer.t,phase);gl.uniform1f(layer.scan,scan);
      if(layer===sky){
        gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3);
      }else{
        gl.uniform1f(layer.unit,unit);gl.uniform3f(layer.touch,...cursor,progress);
        gl.uniform4fv(layer.fades,weights);
        gl.enable(gl.BLEND);gl.drawArrays(gl.POINTS,0,codes.length);
      }
    }
  };
}
// The comparison, editor and soundtrack also work without WebGL.
function simple(canvas){
  const c=canvas.getContext('2d');
  return ({codes,phase,progress,weights,scan},w,h,unit)=>{
    c.fillStyle='#080e25';c.fillRect(0,0,w,h);
    const size=unit/rows;
    const colors=['#6ee7ff','#ffb853','#ff7972','#bfaaff'];
    codes.forEach((code,i)=>{
      if(code&1)return;
      const group=code>>1;
      c.globalAlpha=(1-progress)*weights[group]+progress*weights[group+2];
      if(!c.globalAlpha)return;
      const k=Math.floor(i/perPixel),x=k%columns-columns/2,y=Math.floor(k/columns)-rows/2;
      c.fillStyle=colors[Math.floor(Math.abs(3*Math.sin(x*.11+y*.05+phase)))];
      c.fillRect(w/2+size*(x+.6*Math.cos(i*47+phase)),h/2+size*(y+.55*Math.sin(i*22+phase)),size*.62,size*.62);
    });
    c.globalAlpha=1;
    if(scan<2){c.fillStyle='#fff7';c.fillRect(w/2+scan*unit,0,1,h)}
  };
}
