// Reflective liquid, traced as a smooth union of a core and sixteen drops.
// Offsets and radii are constant across a frame, so JS computes them once.
uniform vec4 drops[16];
float fluid(vec3 p){
  float k=.076+.026*signal.x;
  float d=length(p)-(.254+.035*signal.x);
  if(lift<.0001)return d;
  for(int i=0;i<16;i++){
    vec4 b=drops[i];
    float e=length(p-b.xyz)-b.w;
    float h=max(0.,k-abs(d-e));
    d=min(e,d)-h*h*.25/k;
  }
  return d;
}
vec3 normalAt(vec3 p){
  const vec2 e=vec2(.00115,-.00115);
  return normalize(e.xyy*fluid(p+e.xyy)+e.yyx*fluid(p+e.yyx)+e.yxy*fluid(p+e.yxy)+e.xxx*fluid(p+e.xxx));
}
vec3 studio(vec3 v){
  // Long softboxes, black flags and a warm floor reflected in the metal.
  float y=v.y+.18*v.x-.13*v.z;
  vec3 c=mix(vec3(1.3,.28,.086),vec3(.016,.01,.052),smoothstep(-.9,-.22,y));
  c=mix(c,vec3(.04,.23,.72),smoothstep(.01,.8,y));
  c+=vec3(.67,.88,1.25)*glow(y-.22,.134);
  c*=.09+.91*smoothstep(.07,.104,abs(y+.032));
  c+=vec3(1.5,.98,.47)*glow(y+.18,.036);
  c+=vec3(2.1,2.42,2.9)*smoothstep(.55,.6,y)*(1.-smoothstep(.84,.89,y));
  c+=vec3(3.,.13,.02)*glow(y+.46,.079)*smoothstep(-.3,.45,v.x);
  float frame=abs(v.x+.25*v.y-.13*v.z);
  c*=.11+.89*smoothstep(.017,.045,abs(frame-.62));
  c+=vec3(.8,1.9,2.3)*glow(frame-.82,.025);
  c+=vec3(1.45,1.,.73)*glow(frame-.37,.05)*smoothstep(-.1,-.02,v.z);
  return c;
}
vec3 shade(vec2 p){
  float t=phase;
  float narrow=1.-smoothstep(1.,1.58,uSize.x/uSize.y);
  p*=1.31+.24*narrow+.025*sin(t*2.);
  vec2 q=p-vec2(.065*drag.x,.045*sin(t*2.)-.065*drag.y);
  float haze=smoothstep(-.32,.48,p.y+.23*p.x+.12*signal.y);
  vec3 bg=mix(vec3(.93,.41,.31),vec3(.15,.25,.57),haze);
  bg=mix(bg,vec3(.025,.023,.085),smoothstep(.23,.9,length(p*vec2(.71,.88))+.29*p.y));
  bg+=vec3(1.3,.66,.28)*glow(p.y+.16*p.x+.16,.17);
  bg+=vec3(.17,.36,.86)*glow(p.x-.4,.38)*glow(p.y-.07,.43);
  bg*=1.-.82*glow(q.y+.465,.043)*glow(q.x,.43);
  vec3 eye=vec3(0.,0.,1.68),v=normalize(vec3(q,-1.68));
  float near=-dot(eye,v);
  float disc=near*near-dot(eye,eye)+.82*.82;
  if(disc<0.)return bg;
  float dist=near-sqrt(disc),end=near+sqrt(disc);
  float err=.001;
  vec3 pos;
  for(int i=0;i<58;i++){
    pos=eye+v*dist;
    err=fluid(pos);
    if(err<.00045||dist>end)break;
    dist+=err;
  }
  if(err>.0012||dist>end)return bg;
  vec3 norm=normalAt(pos);
  vec3 reflected=reflect(v,norm);
  float fresnel=pow(1.-sat(-dot(norm,v)),3.);
  float occ=sat(fluid(pos+norm*.087)/.087);
  vec3 metal=studio(reflected);
  // Thin oxide film. Hue changes with view angle and matching rows.
  float thick=dot(norm,vec3(.3,.6,.7))+dot(pos,vec3(2.1,.1,2.))+signal.y*.86;
  vec3 film=.58+.42*cos(vec3(.4,2.5,4.7)+5.*thick+2.*phase);
  metal*=mix(vec3(1.),film*1.25,sat(lift*.56));
  metal+=vec3(.066,.018,.116)*lift;
  metal*=.38+.62*occ;
  metal+=fresnel*(vec3(.36,.48,.84)+bg*.93);
  metal+=vec3(2.1,1.83,1.57)*pow(sat(dot(reflected,normalize(vec3(-.6,.48,.72)))),48.);
  return metal;
}
