#version 300 es
precision highp float;
layout(location=0) in float word;
uniform float t,unit,scan;
uniform vec2 extent;
uniform vec3 touch;
uniform vec4 fades;
out vec3 tint;
out float spark;
float hash(float p){
  vec3 a=fract(vec3(p)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
void main(){
  float n=float(gl_VertexID);
  float k=hash(n),j=hash(n+5324.12),m=hash(n+738.7);
  float idx=floor(n/3.);
  vec2 p=(vec2(mod(idx,160.),87.-floor(idx/160.))+vec2(k,j)-vec2(80.,44.))/88.;
  float wait=.26*m+.20*length(p);
  float f=(word<.5)?fades.x:fades.y;
  float g=(word<.5)?fades.z:fades.w;
  float weight=mix(f,g,smoothstep(wait,wait+.54,touch.z));
  if(mod(word,2.)>.5||weight<.007){
    gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;spark=0.;tint=vec3(0.);return;
  }
  float v=sin(t*3.+p.x*8.+k);
  float a=atan(p.y,p.x+.0001)+t*2.;
  vec2 curl=vec2(cos(a+j),sin(a+j));
  float spin=1.-weight;
  float twist=spin*(5.*j-1.4);
  p=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*p*(1.+.66*spin);
  p+=spin*(.35+.3*m)*curl;
  p+=vec2(sin(14.*p.y+t*3.),cos(p.x*9.+2.*t))*.0048;
  p+=.003*vec2(v,sin(j*6.28+t*4.));
  vec2 diff=p-touch.xy;
  float d=length(diff);
  p+=diff*(1.-smoothstep(.0,.184,d))*1.36;
  float sweep=exp(-1750.*(p.x-scan)*(p.x-scan));
  vec3 ice=vec3(.053,.76,.98),pink=vec3(.94,.17,.37),gold=vec3(1.,.54,.095);
  float pattern=sin(14.*abs(p.x)+p.y*11.+t*3.+j*1.6);
  vec3 base=mix(ice,pink,smoothstep(-.37,.83,pattern));
  float hot=.71*cos(p.y*8.-abs(p.x)*6.+t*2.)+.6*j;
  tint=mix(base,gold,smoothstep(.15,.83,hot));
  float glint=pow(m,7.)*(.5+.5*sin(7.*t+k*45.));
  spark=glint;
  float alpha=weight*weight*(.67+.32*sin(t*4.+k*6.28)+.29*j);
  tint*=alpha*(.74+glint*1.3+sweep*1.35+(1.-smoothstep(0.,.22,d)));
  gl_Position=vec4(p/extent,0.,1.);
  gl_PointSize=max(2.,unit*(.014+.014*m+.044*glint));
}
