// The long strokes occupy intersecting planes. Position and tangent come
// from the same ellipse, including the twist as the bundle rolls forward.
export const nocturneMotion = /* glsl */ `
float local=enter?1.-t:t;
float mixPaint=smoothstep(.43,.58,t);
float handoff=enter?mixPaint:1.-mixPaint;
float pick=hash(id+421.);
float lane=floor(b*27.);
float band=hash(lane+14.);
float angle0=hash(lane+4.)*6.283;
float tilt=(band-.5)*3.24+(t-.5)*(1.9+1.5*band);
float scale=129.+hash(lane+12.)*187.;
float width=15.+hash(lane+49.)*45.;
float inclination=.48+1.34*hash(lane+82.);
float lengthArc=.71+1.43*hash(lane+89.);
float lead=.022+.183*hash(lane+1.)+.048*d;
if(lane==0.){tilt=.58+(t-.5)*2.; angle0=1.07; scale=305.; width=48.; inclination=.87;lead=.024+.034*d;}
if(lane==1.){tilt=-.74+(t-.5)*3.; angle0=4.6; scale=305.; width=42.; inclination=.88;}
if(lane==2.){tilt=.12-(t-.5)*3.; angle0=4.66; scale=333.; width=52.; inclination=.48;}
if(lane==3.){tilt=1.26+(t-.5)*2.; angle0=5.97; scale=234.; width=48.; inclination=1.4;}
if(lane==4.){tilt=-.64+(t-.5)*2.; angle0=2.4; scale=310.; width=39.;inclination=.38;}
float forward=enter?1.:-1.;
float travel=smoothstep(lead,lead+.26,local);
if(pick<.134){
  float hair=floor(93.*a);
  float along=hash(lane*93.+hair+36.);
  float tail=pow(max(.001,bell(c)),.34);
  float off=(a*2.-1.)*width*tail*.6;
  float theta=angle0+(t-.5)*(5.+band*1.54)+(c-.5)*lengthArc;
  theta+=.081*sin(5.*a+lane)+.086*(along-.5);
  float dry=step(.88,d);
  float radius=scale+off+3.*sin(lane+theta*5.)+3.*(along-.5)+dry*55.*(d-.88)*8.;
  float z=sin(theta)*sin(inclination);
  vec3 r=radius*vec3(cos(theta),sin(theta)*cos(inclination),z);
  r.y+=58.*sin(lane*5.1+(t-.5)*4.);
  r.z+=19.*cos(theta*3.+lane)+along*6.;
  mat2 spinArc=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
  r.xy=spinArc*r.xy;
  float tip=atan(cos(theta)*cos(inclination),-sin(theta))+tilt;
  float q=smoothstep(.075,.93,travel);
  p=mix(p,r,q);
  angle+=q*atan(sin(tip-angle),cos(tip-angle));
  float light=(.81+.42*along+.09*cos(off*1.9+lane)+.11*sin(theta*4.))*(.83+.26*z);
  vec3 dye=mix(vec3(.095,.2,.42),vec3(.59,.8,.98),hash(lane+8.));
  if(lane==0.||lane==3.||lane==7.||lane==14.||lane==23.)dye=vec3(1.18,.94,.43);
  if(lane==4.||lane==9.)dye=vec3(1.,.55,.19);
  if(lane==2.||lane==11.)dye=vec3(.67,.85,.99);
  color=mix(color,dye*light,q);
  float bristles=mix(1.,.22,dry);
  vec2 swipe=vec2((11.+15.*along)*tail,(.93+2.3*along)*tail)*bristles;
  size=mix(size,swipe,q);
  alpha*=handoff*max(1.-smoothstep(.02,.45,q),smoothstep(.71,.99,q)*(.58+.4*tail));
  moving=q;
}else{
  // Release the underlying scene in patches until the dark gaps between
  // the strokes show through. Do not leave a uniform opaque disc.
  float len=length(p.xy),polar=atan(p.y,p.x);
  float delay=.127+.089*sin(polar*3.+len*.016)+.092*a;
  float q=smoothstep(delay,delay+.256,local);
  float theta=polar+q*(1.26+sin(len*.026)*.52)*forward;
  float r=len*(1.-.34*q)+q*(c-.5)*61.;
  p.xy=vec2(cos(theta),sin(theta))*r;
  p.z+=q*(d-.5)*104.;
  float tangent=theta+1.57;
  angle+=q*atan(sin(tangent-angle),cos(tangent-angle));
  size=mix(size,vec2(4.+c*13.,1.3+1.5*d),q);
  color=mix(color,mix(vec3(.13,.25,.43),vec3(.46,.65,.85),a),.46*q);
  alpha*=handoff*(1.-smoothstep(.26,.73,q)*smoothstep(.24,.468,local));
  moving=q;
}
`

// A single S-shaped current carries daylight pigment into the night sky.
// The projection of local velocity also sets the angle of the brush.
export const ribbonMotion = /* glsl */ `
float local=enter?1.-t:t;
float s=clamp(.61*(p.x+355.)/710.+.39*b,0.,1.);
float u=clamp(.38*(p.x+355.)/710.+.62*c,0.,1.);
float start=.022+.094*(1.-s)+.052*a;
if(enter)start=.025+.116*(1.-smoothstep(-250.,270.,p.y))+.05*a;
float q=smoothstep(start,.448+.051*b,local);
float bridge=smoothstep(.41,.58,t);
float phase=6.22*u+1.94*(t-.5);
float x=-377.+765.*u-54.*cos(phase*1.29);
float y=99.*sin(phase*1.23-.55)+64.*(u-.5);
float dx=765.+433.*sin(phase*1.29);
float dy=758.*cos(phase*1.23-.55)+64.;
float angleFlow=atan(dy,dx);
float curl=6.283*a+phase*1.7+t*3.;
float fan=(.32+.85*(1.-u)+.28*sin(phase*2.))*pow(d,.68);
vec3 r=vec3(x,y,65.*cos(phase*.97));
r+=fan*vec3(-sin(angleFlow)*sin(curl)*89.,cos(angleFlow)*sin(curl)*89.,cos(curl)*131.);
vec3 drift=vec3(32.*sin(q*4.+6.*s),46.*cos(curl+q),75.*(c-.5));
p=mix(p,r,q)+bell(q)*drift;
angle+=q*atan(sin(angleFlow-angle),cos(angleFlow-angle));
vec3 dusk=mix(vec3(.99,.89,.64),vec3(.12,.26,.55),smoothstep(.34,.69,t+.07*sin(curl)));
vec3 paint=mix(dusk,vec3(.82,.9,.96),.41*step(.81,b));
color=mix(color,paint*(.58+.59*b+.14*cos(curl)),q*.84);
size=mix(size,vec2(4.+11.*pow(b,4.),1.15+1.76*d),q);
alpha*=(enter?bridge:1.-bridge)*(1.-.43*q);
moving=q;
`
