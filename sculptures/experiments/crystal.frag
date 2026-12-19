precision highp float;
varying vec3 xyz,bary;
varying float seed,heat;
uniform float changed,t;
float sq(float v){return v*v;}
void main(){
  vec3 n=normalize(cross(dFdx(xyz),dFdy(xyz)));
  float edge=min(min(bary.x,bary.y),bary.z);
  float wire=1.-smoothstep(0.,.90*max(.001,fwidth(edge)),edge);
  vec3 dir=reflect(normalize(vec3(xyz.xy*.32,-1.)),n);
  float incidence=min(1.,abs(n.z));
  vec3 aqua=vec3(.043,.93,1.2),violet=vec3(.36,.079,.86);
  vec3 neon=mix(violet,aqua,.5+.5*sin(4.1*dir.y+7.2*dir.x+.7*t+seed));
  neon=mix(neon,vec3(1.,.17,.055),smoothstep(.05,.35,xyz.x+.17*dir.y+.12*changed));
  float flare=1./(1.+sq((dir.y+.31*dir.x-.25)/.13));
  float spec=pow(max(0.,dot(dir,normalize(vec3(.42,.75,.35)))),19.);
  float facets=.5+.5*sin(42.*dir.x-51.*dir.y+54.*edge+47.*xyz.z);
  vec3 color=neon*(.096+.42*seed*seed+flare*1.61+facets*.143+.64*(1.-incidence));
  color+=vec3(1.,.84,.65)*(spec*2.2+.35*flare*flare);
  color+=wire*(.15+seed*.5+.18*heat)*(.48+neon);
  color+=vec3(.65,.87,1.)*pow(1.-incidence,3.);
  color*=mix(1.32,.75,heat);
  gl_FragColor=vec4(pow(1.-exp(-color),vec3(.85)),1.);
}
