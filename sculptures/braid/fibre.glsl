varying vec3 vN, vEye;
varying vec2 vUV;
uniform float clock,head,hit;
uniform vec3 hue,deep;
uniform float seed;

void main(){
  vec3 N=normalize(vN), V=normalize(vEye);
  vec3 R=reflect(-V,N);
  float x=vUV.x, angle=vUV.y;
  float rim=pow(1.-max(dot(N,V),0.),2.2);
  float twist=angle+13.*x+.45*sin(19.*x+seed);
  float line=pow(.5+.5*cos(7.*twist),6.);
  float grain=.5+.5*cos(50.*twist+sin(5.*twist)*1.8);
  float bands=smoothstep(.03,.95,sin(twist*3.+x*6.));
  float lift=clamp(N.y*.4+N.z*.29+.39,0.,1.);
  vec3 tint=mix(deep,hue,clamp(.19+lift*.6+.15*bands,0.,1.));
  float caustic=pow(1.-abs(sin(R.y*3.4+R.x*1.7+sin(12.*x+clock*.3))),3.);
  float gleam=pow(max(0.,dot(R,normalize(vec3(-.25,.82,.51)))),11.);
  float back=pow(max(0.,dot(R,normalize(vec3(.4,-.84,-.2)))),14.);
  float stripe=pow(max(.0,1.-abs(R.y-.63+.21*R.x)),16.);
  float edge=pow(.5+.5*cos(3.*twist-.2),19.);
  float core=pow(max(dot(N,V),.0),3.);
  vec3 c=tint*(.34+.47*bands+.29*grain+.3*line);
  c+=tint*(caustic*.49+rim*.74+.11*sin(x*97.+twist*4.-clock*.8));
  c+=mix(hue,vec3(1.),.54)*(.14*line+gleam*.73+back*.4+stripe*.5+.38*rim);
  c+=vec3(1.,.79,.52)*edge*(.17+.37*lift);
  c+=hue*.17*core;
  c*=.71+.29*smoothstep(-12.,9.,(length(cameraPosition)-vEye.z));
  float ray=exp(-abs(head-x)*39.);
  float spark=pow(.5+.5*sin(9.*twist-6.*clock),6.);
  c+=ray*(vec3(1.,.91,.74)*(.5+spark)+hue*.52);
  c+=hit*.14*hue;
  c*=.82+.21*clamp((vEye.z-210.)/(-32.)+.6,0.,1.);
  gl_FragColor=vec4(c,1.);
}
