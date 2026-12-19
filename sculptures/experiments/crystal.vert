precision highp float;
attribute vec3 position,centre,corner;
attribute vec4 flight;
attribute vec2 miss;
uniform float t,aspect,turn;
varying vec3 xyz,bary;
varying float seed,heat;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  float extent=miss.x;
  float travel=miss.y/max(.0001,extent);
  vec3 q=position-centre;
  q.xy=rot(extent*(flight.x*8.+t*2.))*q.xy;
  q.yz=rot(extent*(flight.y*11.+t))*q.yz;
  // Keep the centre clear. Misses orbit outside the shell in tilted rings.
  // Wider screens give the rings more space, without stretching each shard.
  float spread=smoothstep(1.,3.4,aspect);
  float a=6.2831853*flight.x+turn+t+.29*sin(t+flight.y*6.28);
  float r=.33+.155*flight.y+.34*(travel-.62);
  vec3 orbit=vec3(cos(a)*r*(1.+spread*1.27),
    sin(a)*(.409+.052*flight.y+.048*(travel-.62)),.29*(flight.w-.5));
  orbit.xy=rot(.113*sin(flight.z*21.+t))*orbit.xy;
  float size=mix(1.,.31+.58*flight.z+.22*spread,extent);
  // Rotate the shell and each triangle in 3D around the same origin.
  vec3 shell=centre+q;
  shell.yz=rot(.17*sin(t))*shell.yz;
  shell.xz=rot(t+turn)*shell.xz;
  shell.xy=rot(-.095+.06*sin(2.*t))*shell.xy;
  vec3 p=mix(shell,orbit+q*size,extent);
  float scale=min(1.,aspect)*mix(.841,1.,smoothstep(1.,1.65,aspect));
  float lens=1.-p.z*.29;
  gl_Position=vec4(p.x*scale*2./aspect,p.y*scale*2.,-p.z*.32,lens);
  xyz=p;
  bary=corner;
  seed=flight.x;
  heat=extent;
}
