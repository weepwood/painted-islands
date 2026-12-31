// Dissolve into three banks of pigment. Both paintings use the same bank
// positions at the hand-off, including the same lateral velocity.
export const cloudMotion = /* glsl */ `
float lane=floor(3.*b)-1.;
float lon=6.2831853*a;
float lat=d*2.-1.;
float edge=sqrt(max(0.,1.-lat*lat));
vec3 n=vec3(cos(lon)*edge,lat,sin(lon)*edge);
float radius=pow(c,.39)*(.86+.26*hash(id+73.));
float seed=hash(id+61.);
float bump=hash(id+57.);
float spread=smoothstep(.186,.348,t);
float sizeBank=lane==0.?1.15:(lane<0.?.9:.72);
float xNorm=clamp((p.x+342.)/684.,0.,1.);
float down=clamp((255.-p.y)/505.,0.,1.);
float front=.33+.43*xNorm+.032*sin(.017*p.y+.009*p.x)
            +.021*sin(p.x*.026-p.y*.016)+.025*(seed-.5);
if(uPiece==7||uPiece==8)front+=.018;
if(uPiece==2)front-=.028;
float release=clamp(front-.025*lane,.334,.766);
float fall=clamp((t-release)/(.127+.052*down+.038*hash(id+94.)),0.,1.);
float clock=enter?min(t,release):t;
float slide=smoothstep(.3,.85,clock);
float mid=mix(-106.,182.,slide);
float cx=mid+lane*139.*spread;
float cy=203.+lane*12.+11.*sin(13.*clock+lane*1.41);
float lobes=.24*sin(lon*3.+lat*2.)+.14*cos(lon*5.-lat*4.);
vec3 bank=vec3(cx,cy,0.)+n*sizeBank*radius*vec3(71.,51.,50.)*(1.+lobes*.28);
bank.y+=9.*sin(.033*(bank.x-cx)+lane)+7.*sin(.018*bank.x+.082*bank.z+lane);
bank.z+=9.*sin(lon*2.+clock*4.);
bank.xy+=vec2(6.*sin(lon+8.*clock),4.*cos(2.*lon+9.*clock));
float skylight=.56+.29*n.y-.19*n.x+.12*n.z+.11*lobes+.26*(bump-.5);
vec3 mist=mix(vec3(.19,.24,.39),vec3(.995,.921,.745),clamp(skylight,0.,1.));
float fog=smoothstep(.296,.333,t);
if(!enter){
  // Break the silhouette from the foot of the island up. Thick flakes
  // of cadmium yellow have more inertia than the dark blue dust.
  float delay=.052*(1.-down)+.028*seed+.012*sin(p.x*.024+p.y*.01);
  float gold=smoothstep(.62,.94,color.r)*smoothstep(.48,.85,color.g);
  delay+=.018*gold;
  float lift=smoothstep(max(0.,delay),.29+.032*seed,t);
  float crumble=smoothstep(max(0.,delay),delay+.068,t);
  float billow=bell(lift);
  float wind=1.6*sin(p.y*.018+t*13.)+1.1*sin(p.x*.019+t*9.);
  vec3 vapour=vec3(95.*(seed-.5)+37.*cos(wind),86.*(bump-.5)+29.*sin(wind),197.*(a-.5));
  vec3 jet=p;
  jet.y+=31.*crumble;
  jet.x+=crumble*19.*sin(p.y*.018+t*16.);
  float collect=smoothstep(.01,.965,lift);
  p=mix(jet,bank,collect)+vapour*(.9*billow+.25*crumble*(1.-lift));
  float bleach=smoothstep(.45,1.,lift);
  color=mix(color*vec3(1.+.19*gold,1.05,1.12),mist,bleach);
  float dust=.86+1.12*bump;
  float flake=gold*(1.-bleach)*step(.78,bump);
  size=mix(size,vec2(dust+8.6*flake,dust+3.4*flake),crumble);
  angle+=crumble*(a-.5)*8.;
  alpha*=(1.-fog)*(1.-crumble*(.24+.31*bump));
  moving=crumble;
}else{
  // Sparse droplets detach from the lower surface of their bank. The
  // cloud keeps its form as the rain reveals the painting from left to right.
  float reach=smoothstep(.53,.999,fall);
  float wake=bell(fall);
  float x=bank.x+fall*(26.+24.*sin(lon+fall*4.));
  float y=mix(bank.y,p.y,fall*fall);
  float wiggle=13.*sin(lon+fall*5.)+7.*sin(14.*fall+4.*lon);
  vec3 rain=vec3(mix(x,p.x,reach)+wiggle*wake,y, mix(bank.z,p.z,fall)+wake*32.*(seed-.5));
  float settle=smoothstep(.8,1.,fall);
  float scatter=step(.948,seed);
  float droplets=smoothstep(.01,.13,fall)*(1.-smoothstep(.87,1.,fall));
  vec3 plume=vec3(33.*cos(3.*lon+6.*fall),18.*sin(3.*lon+8.*fall),0.);
  p=rain+plume*(4.*settle*(1.-settle));
  vec3 landingColor=color;
  color=mix(mist,mix(vec3(.86,.92,.98),vec3(1.,.81,.39),bump),droplets*.73);
  color=mix(color,landingColor,smoothstep(.62,.96,fall));
  alpha*=fog*mix(.60+.19*bump,1.,settle)*mix(1.,scatter,droplets);
  vec2 drop=mix(vec2(1.45,1.28),vec2(3.3,1.66),droplets)*(.73+.71*bump);
  size=mix(drop,size,settle);
  angle=mix(-1.45+.56*sin(lon+6.*fall),angle,settle);
  moving=1.-settle;
}
`
