// A flight through a stack of luminous gates. The aperture, cross section
// and bend of the tunnel are independent of the camera on the two passes.
float fold(float x){return abs(fract(x+.5)-.5);}
vec3 shade(vec2 p){
  float force=min(1.3,lift*.73);
  vec2 centre=.24*drag*vec2(1.,-1.);
  vec2 yaw=vec2(.24*cos(phase)+.12*signal.z,.12*sin(2.*phase));
  vec2 ray=p-centre-yaw*force;
  float r=length(ray)+.0001;
  float phi=atan(ray.y,ray.x+.000001);
  float depth=-log(r+.002);
  float twist=phase+force*(depth*.59+.26*sin(depth*3.+phase)+signal.z*.52);
  float a=phi+twist;
  float sectors=a*8./PI;
  float visits=channel(sectors);
  float bevel=abs(fract(sectors*.5)-.5);
  float curl=force*(.15*cos(5.*a+phase)+.18*sin(a*2.-phase)+.045*visits);
  float z=depth+curl-force*bevel*.42;
  float road=z*2.65+phase*8./TAU;
  float u=fract(road),lane=fract(sectors);
  float planes=hash(vec2(mod(floor(sectors),16.),mod(floor(road),8.)));
  float line=fold(sectors);
  vec3 cyan=vec3(.01,1.08,1.62);
  vec3 fire=vec3(1.9,.12,.026);
  vec3 pink=vec3(1.25,.028,.35);
  vec3 light=mix(cyan,mix(pink,fire,.5+.5*cos(phase+a*2.)),smoothstep(-.41,.53,cos(3.*a+z*3.+signal.y*2.)));
  light=mix(vec3(.24,.34,.51),light,sat(force*1.4));
  float aa=.85/min(uSize.x,uSize.y)/max(.07,r);
  float wall=.075+.095*cos(6.28*u);
  wall+=.35*glow(line,.06)+.32*glow(line-.105,.023)+.18*glow(line-.39,.045);
  wall+=.48*glow(u-.46,.056)*glow(line-.27,.15);
  float facets=wall*(.25+1.4*planes)*(.23+.29*min(visits,4.));
  vec3 col=vec3(.003,.005,.019)+light*facets*force;
  col+=vec3(.23,.18,.53)*glow(u-.7,.18)*(.13+.86*planes)*force;
  // Edge lights, recessed panes and short electrical traces.
  float seam=fold(road);
  col+=light*(.28*glow(seam,.12)+1.45*glow(seam,.009+aa)*.012/(.012+aa));
  col+=force*light*(.28*glow(seam-.07,.006+aa)+.81*glow(line,.009+aa)*(.35+planes));
  float sparks=glow(fold(sectors*7.),.045+aa)*glow(u-.31,.022);
  col+=vec3(2.5,1.,.37)*sparks*force*planes;
  col+=force*vec3(.77,.91,1.)*glow(line-.26,.011+aa)*smoothstep(.61,.88,planes)*smoothstep(.22,.27,u)*(1.-smoothstep(.61,.66,u))*1.6;
  col*=smoothstep(.008,.25,r);
  // Each projected gate reads its own cell. Draw the distant ones first.
  float travel=phase*8./TAU;
  for(int j=10;j>=-2;j--){
    float k=float(j)-fract(travel);
    float id=mod(float(j)+floor(travel),8.);
    float count=bins[int(id)*2],alt=bins[int(id)*2+1];
    float size=.86*exp(-.379*k);
    vec2 offset=yaw*(1.-exp(-k*.58))+.08*vec2(cos(id*1.57+phase),sin(id*1.57+phase));
    vec2 q=(p-centre-force*offset)/size;
    float rad=length(q);
    if(rad>1.85||rad<.33)continue;
    float angle=atan(q.y,q.x+.00001)+phase+k*(.12+.16*force)+.34*signal.z;
    float pet=abs(fract(angle*6./TAU+.5)-.5)*TAU/6.;
    float wave=sin(angle*3.+phase+id*.7854);
    float rib=cos(pet)*rad;
    float t=mix(rad,rib,sat(force));
    float aperture=1.+.18*signal.x+.06*(count-1.)+force*(.13*wave-.13*pet+.036*sin(12.*angle+alt));
    float d=t-aperture;
    float w=.0015+1./(size*uSize.y);
    float fade=smoothstep(-1.45,.2,k)*(1.-smoothstep(7.8,9.95,k));
    vec3 heat=mix(cyan,fire,smoothstep(-.55,.67,wave+signal.y*.8));
    heat=mix(vec3(.3,.53,.86),heat,sat(force*1.7));
    float tooth=smoothstep(.5,.6,cos(48.*angle+alt));
    float edge=.048+.045*force*tooth;
    float mantle=smoothstep(-w,w,d)*(1.-smoothstep(edge-w,edge+w,d));
    col=mix(col,heat*(.035+.09*tooth),mantle*sat(force)*fade);
    float lamp=glow(d,w)*(.95+.45*alt)+.55*glow(d,.018)+.28*glow(d,.067);
    lamp+=force*(.43*glow(d-edge,w)+.6*glow(d-.031,.0034)*tooth);
    col+=fade*(heat*lamp+vec3(1.,.91,.72)*glow(d,w)*(.37+force*.86));
    col+=fade*force*vec3(1.,.74,.28)*glow(pet,.015)*glow(d+.013,.027)*4.;
  }
  col+=vec3(.54,.14,1.)*glow(r,.092)*force*.52+vec3(.86,1.26,1.9)*glow(r,.023)*force*2.;
  return col;
}
