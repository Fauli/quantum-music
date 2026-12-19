#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 drag;
uniform float phase;
uniform float lift;
uniform vec3 signal;
uniform float bins[16];
out vec4 fragColor;

const float PI=3.14159265;
const float TAU=6.28318531;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float glow(float d,float w){return 1./(1.+sq(d/w));}
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float n=0.;
  mat2 m=mat2(1.68,1.17,-1.17,1.68);
  n+=.52*noise(p);p=m*p+17.7;
  n+=.26*noise(p);p=m*p+27.2;
  n+=.135*noise(p);p=m*p+6.5;
  n+=.075*noise(p);
  return n;
}
float channel(float coord){
  float x=mod(coord,16.);
  int i=int(floor(x))%16;
  return mix(bins[i],bins[(i+1)%16],smoothstep(0.,1.,fract(x)));
}
vec3 stars(vec2 uv,float density,float threshold){
  vec2 c=uv*density, id=floor(c);
  float k=hash(id);
  vec2 o=vec2(hash(id+2.5),hash(id+18.6))-.5;
  vec2 p=fract(c)-.5-o*.68;
  float f=smoothstep(threshold,1.,k);
  float glint=.72+.28*cos(TAU*k*18.+phase*3.);
  float d=length(p);
  float w=max(.010,density/min(uSize.x,uSize.y)*.43);
  float s=glow(d,w)*.92+glow(d,.054)*.09;
  if(k>.996)s+=glow(p.x,.006)*glow(p.y,.060)+glow(p.y,.006)*glow(p.x,.060)+.26*glow(d,.10);
  return mix(vec3(.46,.71,1.),vec3(1.,.78,.53),o.x+.5)*s*f*glint*1.45;
}
// Filmic shoulder, gentle vignette and subpixel dither.
vec3 shade(vec2 p);
void main(){
  vec2 uv=gl_FragCoord.xy/uSize;
  vec2 p=(gl_FragCoord.xy-.5*uSize)/min(uSize.y,uSize.x*1.02);
  vec3 c=max(vec3(0.),shade(p));
  c*=1.-.26*dot(uv-.5,uv-.5);
  c=1.-exp(-c);
  c=pow(c,vec3(.78));
  c+=(hash(gl_FragCoord.xy)-.5)*.011;
  fragColor=vec4(c,1.);
}
