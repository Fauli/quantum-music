#version 300 es
precision highp float;
in vec2 pos;
out vec4 color;
uniform float t;
uniform vec2 extent;
uniform float scan;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float dust(vec2 p){
  vec2 q=floor(p),f=smoothstep(0.,1.,fract(p));
  return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
}
float haze(vec2 p){
  float v=.52*dust(p);
  mat2 m=mat2(1.8,1.2,-1.2,1.8);
  p=m*p+3.;v+=.27*dust(p);
  p=m*p+7.;v+=.14*dust(p);
  p=m*p+5.;return v+.07*dust(p);
}
float halo(float k,float size){float b=k/size;return 1./(1.+b*b);}
void main(){
  vec2 p=pos*extent;
  float r=length(p);
  float a=atan(p.y,p.x+.0001);
  float w=sin(t);
  vec2 ion=vec2(p.x*.81,p.y*2.4+.87*sin(p.x*2.25+.22*w));
  float cloud=haze(ion*1.7+.33*w);
  float gas=haze(ion*2.23+cloud*1.8+.12*cos(t*2.));
  vec3 c=vec3(.011,.016,.051);
  vec3 tint=mix(vec3(.18,.05,.32),vec3(.012,.29,.42),smoothstep(-.6,.5,p.x+p.y+.15*w));
  c+=tint*gas*cloud*halo(ion.y-.32,.97)*1.58;
  c+=vec3(.20,.09,.31)*halo(r,.43)*.64;
  c+=vec3(.16,.067,.022)*halo(r-.47,.14)*gas;
  // Engraved celestial scales surround the field of measured lights.
  float arc=halo(r-.487,.00094)+.67*halo(r-.513,.00053);
  float ticks=halo(fract(a*40.7437+.5)-.5,.112)*halo(r-.499,.005);
  c+=vec3(.26,.16,.094)*(arc+ticks)*(.57+.43*sin(4.*a+t));
  for(int j=0;j<3;j++){
    float i=float(j),turn=.21+.15*i+.046*sin(t+i);
    vec2 b=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p;
    vec2 radii=vec2(1.17-.058*i,.29+.03*i);
    float u=length(b/radii);
    float edge=halo(u-1.,.00138);
    float away=smoothstep(.41,.87,abs(p.x));
    c+=away*vec3(.38,.22,.105)*edge;
    vec2 sat=b-radii*vec2(cos(t+i*2.08),sin(t+i*2.08));
    c+=vec3(.96,.67,.32)*away*(halo(length(sat),.006)+.26*halo(length(sat),.029));
  }
  for(int j=0;j<2;j++){
    vec2 s=p*(j==0?28.:76.)+vec2(cos(t),sin(t))*.34;
    vec2 k=floor(s);
    float d=hash(k);
    vec2 v=fract(s)-.16-.68*vec2(hash(k+17.),hash(k+46.));
    float point=halo(length(v),j==0?.028:.048);
    float shine=halo(v.x,.012)*halo(v.y,.115)+halo(v.y,.01)*halo(v.x,.093);
    c+=vec3(.76,.82,1.)*smoothstep(.79,.99,d)*(.4+.3*sin(t*3.+d*156.))*(point+shine*step(.977,d));
  }
  c+=vec3(.055,.16,.17)*halo(p.x-scan,.011)*halo(p.y,.31);
  c*=1.-.48*smoothstep(.52,1.33,length(pos));
  color=vec4(c+(hash(gl_FragCoord.xy)-.5)*.016,1.);
}
