precision highp float;
varying vec2 uv;
uniform float t, aspect, focus, changed;
uniform float level[48];
const float TAU=6.28318531;
float sq(float x){return x*x;}
float glow(float d,float w){return 1./(1.+sq(d/w));}
float rand(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
  return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),
             mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
}
float clouds(vec2 p){
  mat2 a=mat2(1.77,1.14,-1.14,1.77);
  return .52*noise(p)+.27*noise(a*p)+.14*noise(a*a*p)+.07*noise(a*a*a*p);
}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 stars(vec2 p){
  vec2 v=p*38., id=floor(v);
  float k=rand(id);
  vec2 d=fract(v)-.5+.68*(vec2(rand(id+.4),rand(id+13.))-.5);
  float s=glow(length(d),.019)+.11*glow(length(d),.076);
  if(k>.989)s+=.42*glow(d.x,.01)*glow(d.y,.16)+.42*glow(d.y,.01)*glow(d.x,.16);
  return vec3(.67,.82,1.)*s*smoothstep(.59,1.,k)*(.84+.16*sin(t*5.+k*194.));
}
float sampleAt(float x,int n){
  float u=clamp(x*float(n)-.5,0.,float(n-1));
  int i=int(floor(u));
  return mix(level[i],level[min(n-1,i+1)],smoothstep(0.,1.,fract(u)));
}
#ifdef ERASER
uniform float filterA,filterB;
vec3 paint(vec2 p){
  float x=uv.x;
  float signal=sampleAt(x,48);
  float a=x*TAU;
  float y=uv.y-.51;
  vec2 flow=vec2(cos(t),sin(t));
  float air=clouds(vec2(p.x*2.,p.y*4.)+flow*.48);
  vec3 c=vec3(.002,.004,.018)+.4*stars(p)*(.35+air);
  float curtain=glow(y,.25)*(.27+1.33*air*air);
  float r=sin(a*1.75+t*2.)*.075;
  vec3 cyan=vec3(.015,.65,1.),rose=vec3(1.,.125,.37);
  vec3 palette=mix(cyan,rose,.5-.5*cos(1.5*a+t));
  c+=palette*curtain*signal*.21;
  // Three bundles of fine transparent fibres cross the recorded light field.
  for(int j=0;j<3;j++){
    float h=float(j);
    float f=a*(1.04+h*.33)+t*(h-2.)+h*2.1;
    float mid=.096*sin(f)+.044*cos(a*2.6+t*2.+h)+r;
    float w=.045+.106*sq(sin(f*.91+cos(t+h)));
    float q=(y-mid)/w;
    float ripple=.16*noise(vec2(x*6.+h,y*6.-sin(t)));
    q+=ripple;
    float filament=glow(fract(q*10.+.1*sin(f)+.5)-.5,.089);
    float shell=abs(q)-.88;
    float caustic=glow(shell,.035)+.21*glow(shell,.25);
    vec3 ink=mix(cyan,rose,.5+.50*sin(2.*a-h*2.15+t));
    ink=mix(ink,vec3(.06,.93,.99),filterA*.75);
    ink=mix(ink,vec3(1.,.19,.34),filterB*.75);
    float lace=filament*(.24+.74*noise(vec2(x*23.,q*43.+h)));
    float light=caustic*1.4+(.12+lace)*(1.-smoothstep(.55,1.,abs(q)));
    float envelope=.50+.50*sq(cos(x*9.+t+h));
    c+=(ink+.17*light)*light*signal*envelope;
    c+=ink*signal*.11*glow(y-mid,w*.85);
  }
  float beam=glow(x-focus,.003);
  c+=vec3(.99,.85,.53)*beam*curtain*.22;
  return c;
}
#endif
#ifdef WILDFIRE
vec3 paint(vec2 p){
  float x=uv.x,y=uv.y;
  float activity=sampleAt(x,15);
  float surface=.178;
  float below=1.-step(surface,y);
  float ripple=noise(vec2(p.x*26.+sin(t*3.),y*236.));
  float reflected=abs(y-surface)+surface+.018*below*(ripple-.5);
  vec2 q=vec2(p.x,reflected);
  vec2 f=q*vec2(2.2,4.5)+vec2(.28*sin(t),.16*cos(t));
  float v=clouds(f+.85*clouds(f*1.3+31.4));
  vec3 night=vec3(.009,.016,.05);
  float warmth=.25*sampleAt(x-.051,15)+.5*activity+.25*sampleAt(x+.051,15);
  vec3 fog=mix(vec3(.029,.24,.31),vec3(.69,.135,.028),smoothstep(.03,.65,warmth));
  vec3 c=night+fog*(.16+.93*v)*glow(reflected-.45,.24);
  c+=stars(p)*(1.-below)*smoothstep(.3,.83,y);
  vec2 moon=vec2((x-.70)*aspect,y-.802);
  float d=length(moon);
  float slit=length(moon+vec2(-.018,-.014));
  float edge=1.-smoothstep(.060,.062,d);
  c=mix(c,vec3(.76,1.,.91)*smoothstep(.055,.058,slit)+vec3(.011,.047,.080),edge);
  c+=vec3(.09,.32,.33)*glow(d,.106)*.61;
  // Successive crags and a band of mist anchor the forest.
  for(int j=0;j<3;j++){
    float h=float(j);
    float a=.28-h*.05+clouds(vec2(q.x*(3.+h)+h*19.,4.+h))*(.35-.05*h);
    vec3 hill=mix(night,fog,(.36-h*.15)*(.56+.70*v));
    c=mix(c,hill,1.-smoothstep(a-.003,a+.002,reflected));
  }
  float spark=smoothstep(.06,.76,mix(activity,warmth,.42));
  float flame=clouds(vec2(x*21.,reflected*3.4+sin(t)) + v + cos(t)*.53);
  c+=mix(vec3(.009,.21,.24),vec3(1.,.19,.023),spark)*
     (.27+flame*flame*1.8)*glow(reflected-.265,.071+.087*spark);
  c*=1.-below*(.83-.48*ripple);
  c+=vec3(.22,.34,.42)*glow(y-surface,.0014)*ripple;
  return c;
}
#endif
#ifdef REWIND
vec3 paint(vec2 p){
  vec2 q=rot(-.25)*p;
  float r=length(p);
  float dust=clouds(vec2(q.x*2.,q.y*5.)+vec2(cos(t),sin(t))*.26);
  float v=clouds(4.*q+2.*dust);
  vec3 warm=mix(vec3(.73,.24,.065),vec3(1.,.047,.19),changed);
  vec3 cold=vec3(.044,.25,.71);
  vec3 ink=mix(cold,warm,smoothstep(-.5,.5,q.x+.6*dust-.34));
  vec3 c=vec3(.003,.005,.019)+stars(p)*.88+stars(p*2.46)*.41;
  c+=ink*(.1+2.6*dust*dust)*v*v*glow(q.y,.20)*glow(r,.84);
  c+=ink*.18*glow(r-.31,.135);
  // Orbital dial and a scattering of slowly moving points.
  for(int j=0;j<4;j++){
    float k=float(j);
    vec2 o=rot(.27+.52*k+.062*sin(t))*p;
    float radius=.465+.073*k;
    float dist=length(o*vec2(1.,2.+k*.5))-radius;
    float angle=atan(o.y*(2.+k*.5),o.x+.00001)+t*(j==2?-1.:1.);
    float dash=smoothstep(.74,1.,cos(angle*112.));
    c+=(ink+.12)*(.11+.63*dash)*glow(dist,.0017)*(.55+.42*cos(3.*angle));
    c+=vec3(1.,.72,.32)*glow(dist,.009)*glow(sin(angle+k),.025);
  }
  c+=mix(cold,warm,.3)*glow(q.y,.0032)*glow(q.x,.48);
  return c;
}
#endif
void main(){
  vec2 p=(uv-.5)*vec2(aspect,1.);
  vec3 c=paint(p);
  c*=1.-.48*dot(uv-.5,uv-.5);
  c=pow(1.-exp(-max(c,0.)),vec3(.83));
  gl_FragColor=vec4(c+(rand(gl_FragCoord.xy)-.5)*.008,1.);
}
