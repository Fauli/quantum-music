// Ink on warm paper. Shape the profile at each depth, then lay a new
// transparent wash over it. The reflected sky lives below the waterline.
float slope(float x,float seed,float power){
  float t=x*2.+seed;
  float a=noise(vec2(t,seed));
  float b=noise(vec2(t*2.65+6.,seed));
  float c=noise(vec2(t*8.9,seed));
  float h=.68*a+.32*b+.16*c;
  return power*(h*h+.078*noise(vec2(t*24.,seed))+.024*noise(vec2(t*76.,seed)));
}
float pine(vec2 p,float seed){
  float h=p.y;
  if(h<0.||h>1.)return 0.;
  float x=abs(p.x+.045*h*sin(seed*21.));
  float width=(1.-h)*(.13+.13*fract(h*7.+seed)+.11*noise(p*vec2(23.,67.)));
  return 1.-smoothstep(width,width+.022,x);
}
vec3 shade(vec2 p){
  vec2 uv=gl_FragCoord.xy/uSize;
  float width=uSize.x/uSize.y;
  float power=min(1.24,lift*.71);
  float x=p.x+drag.x*.29;
  float y=p.y+.213+drag.y*.115;
  vec2 wind=vec2(cos(phase),sin(phase));
  vec2 paper=p*vec2(420.,700.);
  float grain=noise(paper)*.55+.30*noise(paper*2.8)+.15*noise(paper*.35);
  float fleck=noise(vec2(92.*p.y,p.x*.9+4.*grain));
  float fog=fbm(p*vec2(3.,17.)+wind*.33);
  vec3 ivory=vec3(2.56,1.95,1.21);
  vec3 celadon=vec3(.39,.66,.75);
  vec3 soot=vec3(.009,.021,.034);
  vec3 mist=mix(ivory,vec3(.96,1.36,1.19),.35+.31*signal.y);
  vec3 sky=mix(ivory,celadon,smoothstep(.19,.93,y+fog*.17));
  sky+=vec3(.6,.28,.105)*fog;
  float reflectY=max(0.,-y);
  float ripples=noise(vec2(x*49.+4.*sin(phase),y*310.+wind.y*4.));
  float mirrorX=x+reflectY*(ripples-.5)*1.6;
  float h=abs(y)+reflectY*(ripples-.5)*.31;
  float sunX=-min(.34,width*.19)+.07*wind.x;
  vec2 toSun=vec2(mirrorX-sunX,h-.453-.089*signal.z);
  float radius=.118+.052*signal.x;
  float dist=length(toSun)+.0027*(grain-.5);
  vec3 cinnabar=mix(vec3(1.39,.064,.032),vec3(3.4,.57,.11),smoothstep(-.15,.11,-toSun.y));
  sky=mix(sky,cinnabar*(.91+.19*grain),1.-smoothstep(radius-.002,radius,dist));
  sky=mix(sky,ivory,smoothstep(.65,.86,fog+.045*fleck)*.83);
  vec3 col=sky;
  for(int j=0;j<6;j++){
    float f=float(j)/5.;
    float k=19.9+float(j)*6.3;
    float pos=mirrorX+.32*drag.x*f+.059*wind.x*(.3+f)+.02*f*sin(phase*2.);
    float grid=pos/(max(1.,width)*1.13)+.5;
    float hits=channel(15.*clamp(grid,.0,.999));
    float foothill=.12*(1.-f)+.025;
    float edge=smoothstep(.01,.73,abs(grid-.5)*1.83);
    float mass=.216+.084*min(5.,hits)+.035*signal.x;
    float valley=smoothstep(.04,.54,abs(grid-.42))+.23;
    float ridges=slope(pos,k,power);
    float ridge=.013+foothill*.08+power*foothill+ridges*mass*(1.-f*.61)+power*(edge*.19+valley*f*.20);
    ridge*=.62+.36*smoothstep(.0,.275,abs((pos-sunX)/max(width,1.)));
    if(h>ridge+.051)continue;
    float wash=fbm(vec2((pos+h*.36)*28.+k,h*3.2+grain*.32));
    float bleed=noise(p*vec2(466.,73.)+k);
    float line=ridge-h+.009*(bleed-.5)+.013*(wash-.47);
    float fogline=smoothstep(.0,.23+f*.06,line+.055*fog);
    float forest=0.;
    if(j>=3&&lift>.03){
      float id=floor(pos*77.);
      float height=(.011+.024*hash(vec2(id,k)))*power;
      forest=pine(vec2((fract(pos*77.)-.5)*.014,-line+.007)/height,hash(vec2(id,k)));
    }
    float cover=max(forest,smoothstep(-.003,.004,line));
    vec3 pigment=mix(vec3(.36,.58,.63),soot,smoothstep(.0,.92,f));
    pigment*=.5+.67*wash+.24*bleed;
    pigment+=vec3(.56,.57,.44)*smoothstep(.51,.83,wash)*(.85-.67*f);
    vec3 ink=mix(pigment,mist,(.33+.44*pow(1.-f,2.))*fogline);
    ink=mix(ink,mist*(.83+.23*wash),.81*smoothstep(.48,.85,fog+fogline*.18)*(1.-f*.53));
    ink=mix(ink,mist,.83*(1.-smoothstep(.0,.092,h)));
    col=mix(col,ink,cover*sat(power*1.45));
  }
  if(y<0.){
    float s=noise(vec2(mirrorX*16.,y*135.+wind.y));
    col=mix(col,mix(celadon,soot,smoothstep(.0,.6,-y)),.26+.43*s);
    col+=vec3(2.15,.93,.41)*glow(mirrorX-sunX,.055+.18*reflectY)*smoothstep(.58,.88,ripples);
    col+=vec3(.79,.93,.93)*pow(s,8.);
  }
  // Little silhouettes cross the red sun. The flock turns with the breeze.
  for(int j=0;j<9;j++){
    float i=float(j);
    vec2 bird=vec2(.22*cos(phase)+.049*i-.13,.446+.061*sin(.76*i)+.064*wind.y+.045*cos(i*8.7));
    vec2 v=rotate(.34*sin(phase+i*6.13))*(vec2(x,y)-bird)/(.019+.006*sin(i*9.));
    if(abs(v.x)>1.1)continue;
    float a=abs(v.x);
    float wing=(.45+.38*sin(phase*12.+2.*i))*sin(a*2.25)-.095*a;
    float feather=1.-smoothstep(.024,.132,abs(v.y-wing)+a*.077);
    col=mix(col,soot,feather*sat(power*1.8)*(1.-smoothstep(.82,1.,a)));
  }
  // A pair of near headlands with scattered pines.
  float bank=abs(x+.066*wind.x)/max(1.,width);
  if(power>.001){
    float tx=(x+wind.x*.09+drag.x*.3);
    float shore=-.683+min(1.18,power)*(.135+bank*1.04+.106*noise(vec2(tx*7.,9.)));
    float id=floor(tx*17.);
    float height=power*(.026+.122*hash(vec2(id,3.)));
    float tree=pine(vec2((fract(tx*17.)-.5)/17.,y-shore+.013)/height,hash(vec2(id,7.)));
    float mask=max(tree,1.-smoothstep(shore-.004,shore+.004,y));
    col=mix(col,soot*(.53+grain+.55*fog),mask);
  }
  return col*(.82+.27*grain+.086*fleck);
}
