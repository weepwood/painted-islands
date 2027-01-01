import { towerX, towerZ } from './worlds/beacon.js'

// The perspective divide and its derivative act on the centre, fibre
// direction and footprint together. The sky stays at optical infinity.
const pinhole = /* glsl */ `
    float w=lens.z-lens.w*p.z;
    if(w<.045){gl_Position=vec4(2.,2.,0.,1.);return;}
    p.xy=(p.xy-lens.xy)/w;
    tangent.xy+=p.xy*tangent.z*lens.w;
    size/=w;
`

export const brushVertex = /* glsl */ `
uniform float uTime, uFit, uZoom;
uniform vec2 uFocus;
uniform float uExtension;
uniform int uPiece, uWork, uDotted;
attribute vec3 origin;
attribute vec4 ink;
attribute vec3 stroke;
#ifdef ORBITAL
attribute vec3 fibre;
uniform vec4 uView;
uniform vec3 uMist;
#ifdef GARDEN
uniform vec4 uGarden;
#elif defined(STARRY)
uniform vec4 uStarry;
#elif defined(BEACON)
uniform vec4 uBeacon;
#elif defined(RIVER)
uniform vec4 uRiver;
#endif
#ifdef LAMP_COUNT
uniform vec3 uLamps[LAMP_COUNT];
#endif
#endif
varying vec2 uvStroke;
varying vec3 rgb;
varying vec2 info;
const float PI=3.14159265;
float hash(float f) {
  vec3 t=fract(vec3(f)*vec3(.1031,.1030,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
void main(){
  float id=float(gl_InstanceID)+float(uPiece)*245.7;
  float a=ink.a, b=hash(id+1.4), c=hash(id+12.9);
  vec3 p=origin;
  vec3 color=ink.rgb;
  vec2 size=stroke.xy;
  float angle=stroke.z,alpha=1.;
  float time=uTime;
  float glow=0.;
#ifdef ORBITAL
  // Rigid orbit in object space, before disintegration. The same
  // rotation is applied to the growth direction of each paint stroke.
  mat2 spin=mat2(uView.x,-uView.y,uView.y,uView.x);
  mat2 tilt=mat2(uView.z,uView.w,-uView.w,uView.z);
  vec3 tangent=fibre;
#ifdef WATERSIDE
  // Evaluate motion on the water, in the branches and around the tower
  // before rotating. A moored boat and its deck rise as one.
  if(uPiece==14){
    float bird=origin.z;
    float t=time*(.24+.018*bird)+bird*.48;
    float wing=abs(origin.x)/16.;
    float flap=.69*sin(4.5*time+bird*1.9)+.13;
    p=vec3(214.*sin(t+.13),166.+22.*sin(t*2.+bird)+11.*bird,97.*cos(t));
    float span=.81+.19*cos(t);
    p.xy+=span*vec2(origin.x,origin.y+12.*flap*wing*wing);
    tangent=vec3(1.,sign(origin.x)*(.87-1.5*wing+1.5*flap*wing),0.);
    size*=span;
  }else if(uPiece==11){
    float theta=time*.68+2.86+.06*sin(.77*time);
    vec2 lamp=vec2(${towerX}.0,${towerZ}.0);
    vec2 ray=vec2(cos(theta),sin(theta));
    vec2 offset=p.xz-lamp;
    float spread=offset.x/270.;
    p.xz=lamp+ray*offset.x+vec2(-ray.y,ray.x)*offset.y;
    p.y+=sin(time*1.9+17.*a)*spread*2.5;
    float core=smoothstep(.37,.82,color.b);
    float grazing=abs(dot(ray,uView.xy));
    float density=(1.-smoothstep(.4,1.,spread))*(.22+.38*core)*(.58+.42*grazing);
    alpha=density*(.88+.12*sin(time*1.25+p.y*.11+p.x*.027));
    tangent=vec3(ray.x,0.,ray.y);
    glow=.16+.38*core;
  }else if(uPiece==9){
    p.y+=.83*sin(time*1.2+p.x*.012+p.z*.019);
  }else if(uPiece==7){
    // Branches and leaves share a bend; only the tips flutter.
    float h=smoothstep(16.,218.,p.y);
    float gust=sin(.92*time-.014*p.x+.009*p.z);
    float rustle=sin(1.83*time-.061*p.x+.042*p.y+.027*p.z);
    p.xz+=h*vec2(3.32*gust+.87*rustle,1.32*gust);
    p.y+=h*.58*rustle;
    color*=1.+h*(.041*rustle+.028*gust);
  }else if(uPiece==3 && uWork==1){
    float wind=sin(.93*time-.031*p.x+.024*p.z+sin(.078*p.z));
    float blade=smoothstep(.17,.44,color.g-color.b)*(.36+.64*a);
    // The cut between sunshine and shade stays on the ground. Small
    // gaps in the canopy let warm light drift across the cool edge.
    float leaf=sin(.083*p.x+.127*p.z+.64*time)+.62*sin(.18*p.x-.095*p.z-.48*time);
    float pool=smoothstep(.95,1.58,leaf+.31*wind)*smoothstep(.24,.58,color.g);
    float stalk=smoothstep(.28,.72,abs(fibre.y));
    p.xz+=vec2(.34,.15)*wind*max(blade,.76*stalk);
    tangent.x+=stalk*.18*wind;
    color*=1.+.064*blade*wind;
    color+=pool*vec3(.143,.098,.036);
  }else if(uPiece==4){
    float glint=sin(1.92*time+.125*p.z+.01*p.x+1.5*sin(.041*p.x));
    p.y+=.67*sin(time*1.25+p.z*.11+p.x*.027)+.31*glint;
    float current=sin(time*.89+p.z*.117-.014*p.x);
    p.xz+=vec2(1.52*current+.62*glint,.84*glint);
    tangent.z+=.18*current;
    size.x*=1.+.12*glint;
    color+=vec3(.093,.107,.096)*smoothstep(.77,1.,glint)*smoothstep(.47,.95,a);
    if(uWork==1){
      // Grazing reflections travel across the Seine as the eye turns.
      // Let a few short ridges catch the sun together, never the whole river.
      float ripple=sin(.41*p.z+.05*p.x+2.13*time+uView.y*3.);
      float crest=smoothstep(1.29,1.94,ripple+glint)*smoothstep(.42,.86,a);
      color+=crest*vec3(.34,.30,.18);
      size.x*=1.+.42*crest;
    }
#ifdef LAMP_COUNT
    // The reflected column lies between each quay light and the eye.
    // Project onto the horizontal viewing axes before the camera rotation.
    // A shared moving wave front breaks it into short bars on the water.
    vec2 across=uView.xy, toward=vec2(-uView.y,uView.x);
    float ripple=sin(.29*p.z+.052*p.x+2.15*time)+.56*sin(.19*p.x-.16*p.z+.89*time);
    float path=0.;
    for(int k=0;k<LAMP_COUNT;k++){
      vec2 delta=p.xz-uLamps[k].xz;
      float run=dot(delta,toward);
      float centre=uLamps[k].y*uView.z/max(.11,uView.w);
      float width=5.8+.043*max(0.,run);
      float side=abs(dot(delta,across)+ripple*width*.46);
      float band=(1.-smoothstep(.14*width,width,side))*smoothstep(0.,11.,run)
        *(1.-smoothstep(centre,centre+385.*uView.z,run));
      path=max(path,band);
    }
    float gold=smoothstep(.31,.71,color.r)*smoothstep(.03,.3,color.r-color.b);
    float front=smoothstep(.76,1.,uView.x);
    color=mix(color,vec3(.102,.218,.37),gold*(1.-front)*.93);
    float flash=path*smoothstep(-.28,1.23,ripple+.48*(a-.5))*(1.-.46*front);
    float light=max(gold*front,flash);
    color=mix(color,vec3(1.15,.83,.265),flash*.91);
    size.x*=1.+light*(.52+.42*glint);
    tangent.xz=mix(tangent.xz,across*sign(uView.x+.0001),flash);
    color*=1.+light*(.055+.16*glint);
    glow+=light*.075;
#endif
  }else if(uPiece==15){
    alpha=smoothstep(.35*a,.65+.35*a,uExtension);
  }
#endif
  p.xz=spin*p.xz;
  tangent.xz=spin*tangent.xz;
#ifdef IMPORTED
  p.yz=tilt*p.yz;
  tangent.yz=tilt*tangent.yz;
  if(uPiece==18 || uPiece==22){
    // Open the near side of the dome. At overview retain just a ragged
    // arch so that the island and its underside can be read in silhouette.
    if(p.z> -200.){gl_Position=vec4(2.,2.,0.,1.);return;}
    float r=length(p.xy*vec2(.89,1.04));
    float arch=(1.-smoothstep(301.,371.,r+13.*sin(.06*p.x)+21.*a))
      *smoothstep(-152.,-66.,p.y+13.*sin(.038*p.x));
    alpha*=mix(arch,1.,smoothstep(.73,1.,uZoom));
  }else if(uPiece==15){
    alpha=smoothstep(.35*a,.65+.35*a,uExtension);
  }
#elif defined(WATERSIDE)
  p.yz=tilt*p.yz;
  tangent.yz=tilt*tangent.yz;
#ifdef BEACON
  if(uPiece!=1){
    vec4 lens=uBeacon;
    ${pinhole}
  }
#elif defined(RIVER)
  if(uPiece!=1 && !(uPiece==10 && uWork==3)){
    vec4 lens=uRiver;
    ${pinhole}
  }
#endif
  if(uPiece==1 || (uPiece==10 && uWork==3)){
    if(p.z>-175.){gl_Position=vec4(2.,2.,0.,1.);return;}
    // Open the near hemisphere. At overview the sky ends in a broken
    // arch behind the island, so the rock edge is visible on all sides.
    float edge=length(vec2(p.x*.88,p.y*1.09))/385.;
    float arch=1.-smoothstep(.76,1.,edge+.065*(a-.5)+.024*sin(.07*p.y));
    arch*=smoothstep(-84.,-10.,p.y+10.*sin(.048*p.x));
    alpha*=mix(arch,1.,smoothstep(.73,1.,uZoom));
    if(uWork==1 || uWork==2){
      float drift=sin(time*.25+.008*p.y+.003*p.x);
      p.x+=drift*(uWork==2?5.1:2.35);
      color*=1.+.029*drift;
    }
  }
#else
  if(uPiece<=2||uPiece==10||uPiece==13){
    float ragged=sin(p.y*.11)*.028+.052*(a-.5)+.034*sin(p.y*.052+p.x*.043);
    float horizon=-p.z/length(p.xz);
    float visibility=smoothstep(.52,.77,horizon+ragged-.075*(1.-smoothstep(-70.,40.,p.y)));
    if(visibility<.015){ gl_Position=vec4(2.,2.,0.,1.);return; }
    alpha*=visibility;
    size*=.62+.38*visibility;
    // Bend the upper star belt down into the wide front view. Keep
    // bristle axes aligned with the projected curves of the sky.
    p.x*=1.065;
    tangent.x*=1.065;
    if(p.y>100.){
      p.y-=.31*(p.y-100.);
      tangent.y*=.69;
    }
    p.y+=12.+(uView.w-.433)*92.;
    // Travel along the local projected streamline of each painted whorl.
    if(uPiece==2){
      float ripple=sin(.68*time+.028*p.y+.013*p.x);
      float flow=fract(.112*time+a);
      float weight=sin(flow*PI);
      p.xy+=tangent.xy*(1.75*ripple+3.3*weight*(flow-.5));
      color*=1.+.039*ripple+.047*weight;
    }
    p.z-=340.;
  }else{
    p.yz=tilt*p.yz;
    tangent.yz=tilt*tangent.yz;
#ifdef STARRY
    vec4 lens=uStarry;
    ${pinhole}
#endif
    p.y-=94.;
  }
#endif
#ifdef GARDEN
  if(uPiece!=1){
    vec4 lens=uGarden;
    ${pinhole}
  }
#endif
  float projection=length(tangent.xy);
  angle=projection<.01?0.:atan(tangent.y,tangent.x);
  // An end-on fibre loses its long axis. Preserve a rounded dab at the
  // same centre instead of rotating a long sliver through a singularity.
  size.x=mix(size.y,size.x,min(1.,projection*1.09));
#ifdef IMPORTED
  if(uPiece==21)size.x=min(size.x,1.68*size.y);
#endif
  if(uPiece!=5 && uPiece!=8 && uPiece!=6)
    size*=1.+.023*sin(time*1.19+6.283*a+.037*origin.x+.021*origin.z);
#endif
  float wave=sin(time*1.25+p.y*.11+p.x*.027);
  float warm=smoothstep(.65,.95,color.r)*smoothstep(.56,.92,color.g);
  if(uPiece!=11 && uPiece!=12 && uPiece!=14){
    if(uPiece==13){
      float flow=fract(.163*time+.003*p.x+.003*p.y+a);
      float weight=sin(flow*PI);
      p.xy+=vec2(cos(angle),sin(angle))*(flow-.5)*22.;
      alpha*=.91*weight;
      color*=1.+.11*wave;
    }
    if(uPiece==4)color*=1.+wave*(.025+warm*.11);
    if(uPiece==7&&uWork==0) {
      float height=smoothstep(-65.,200.,p.y);
      p.x+=height*(2.23*sin(.78*time+.018*p.y)+1.2*sin(1.32*time+.04*p.x));
      angle+=.024*height*sin(.86*time+.016*p.y);
    }
    if(uWork==0 && (uPiece==3 || uPiece==6)){
      color*=mix(vec3(.86,.82,.81),vec3(.98,.96,.89),warm);
    }
    if(uPiece<=2&&uWork==0){
      float h=sin(time*.8+p.x*.025+p.y*.023);
      p.xy+=vec2(cos(angle),sin(angle))*h*1.05;
      color*=1.+h*.03;
      color+=vec3(.038,.023,.002)*smoothstep(.15,.56,color.g);
    }
    if(uPiece==10||(uPiece==6&&uWork==0)||uWork==3){
      float flicker=.5+.5*sin(time*1.9+p.x*.049+p.y*.018);
      glow+=warm*(.06+.145*flicker);
      if(uPiece==10){
        float hot=smoothstep(.80,.98,color.r);
        glow+=.12*hot*flicker;
        if(uWork==0){
          color*=vec3(1.,.983,.92);
          glow*=.32;
        }
      }
      if(uPiece==10)size*=1.+.09*flicker;
    }
    if(uWork==0||uWork==3)color*=vec3(1.009,1.019,1.048);
    if(uDotted==1){
      // Broken colour. Keep warm and cool flecks next to one another
      // across the green lawn, the silvery river and violet skirts.
      float value=dot(color,vec3(.24,.66,.10));
      float sun=smoothstep(.24,.65,value);
      color=mix(vec3(value),color,1.16);
      color*=1.+.19*(c-.5);
      color+=mix(vec3(.047,.015,-.071),vec3(.086,.041,-.105),sun)*(2.*a-1.);
      color+=vec3(.039,-.034,.045)*(2.*b-1.);
      color+=sun*(uWork==1 ? vec3(.042,.044,.017) : vec3(.008,.006,.012));
#ifdef WATERSIDE
      if(uWork==1){
        // Reserve the cream highlights for open grass and reflected sky.
        if(uPiece==7)color*=vec3(.98,.97,1.03);
        if(uPiece==8)color*=vec3(.95,.94,.97);
      }
#endif
    }
  }
#if defined(ORBITAL) && !defined(IMPORTED)
  // Depth after both rotations, in scene units. Do not fog the sky a
  // second time, or fade the lamp, moon and gilded tips into the mist.
  bool solid=uPiece>=3 && uPiece<=9;
#ifdef WATERSIDE
  solid=solid || uPiece==2 || uPiece==15;
#endif
  if(solid){
    float distanceFade=smoothstep(0.,uWork==0?300.:440.,-p.z);
    float haze=uDotted==1?.16:(uWork==0?.13:.085);
    color=mix(color,uMist,distanceFade*haze*(1.-.88*warm));
    size*=1.-.032*distanceFade;
  }
#endif
  p.xy-=uFocus;
  p*=uFit;
  size*=uFit;
  rgb=color*(1.+glow);
  info=vec2(alpha,a);
  uvStroke=position.xy*2.;
  float cs=cos(angle),sn=sin(angle);
  vec2 offset=mat2(cs,sn,-sn,cs)*(position.xy*size);
  vec4 view=modelViewMatrix*vec4(p,1.);
  // The strokes face the viewer, so camera zoom must scale their footprint
  // as well as their centres.
  view.xy+=offset*uZoom;
  gl_Position=projectionMatrix*view;
  if(alpha<.009) gl_Position=vec4(2.,2.,0.,1.);
}
`

// Surrounding surfaces stay in the same object space as the hero strokes.
export const landscapeVertex = /* glsl */ `
uniform float uTime, uFit, uZoom, uExtension;
uniform int uPiece, uWork;
uniform vec2 uFocus;
uniform vec4 uView;
attribute vec3 origin;
attribute vec4 ink;
attribute vec3 stroke;
varying vec2 uvStroke;
varying vec3 rgb;
varying vec2 info;
void main(){
  vec3 p=origin;
  vec2 size=stroke.xy;
  float angle=stroke.z;
  // Stagger individual marks so they do not all cross the fragment
  // discard threshold on the same frame when scrubbing or zooming out.
  float alpha=smoothstep(.35*ink.a,.65+.35*ink.a,uExtension);
  float light=1.;
  p.xz=mat2(uView.x,-uView.y,uView.y,uView.x)*p.xz;
  bool nearBank=uPiece==17;
  float facing=(nearBank?p.z:-p.z)/length(p.xz);
  if(facing<.22){ gl_Position=vec4(2.,2.,0.,1.); return; }
  alpha*=smoothstep(.22,.48,facing);
  // At the sides the near slope rises into view. The more distant
  // surfaces lift with the existing star belt as the viewer looks down.
  float tilt=uView.w-.433;
  if(nearBank){
    p.y+=87.*(1.-facing)-tilt*114.;
    angle=-angle;
  }else{
    p.y+=tilt*(uPiece==15?92.:136.);
    p.z-=uPiece==15?555.:120.;
  }
  if(uPiece==15){
    float breeze=sin(.68*uTime+.035*p.x+.055*p.y);
    p.xy+=vec2(cos(angle),sin(angle))*1.4*breeze;
    light+=.042*breeze;
  }
  p.xy-=uFocus;
  vec4 view=modelViewMatrix*vec4(p*uFit,1.);
  float cs=cos(angle),sn=sin(angle);
  view.xy+=mat2(cs,sn,-sn,cs)*(position.xy*size)*uFit*uZoom;
  gl_Position=projectionMatrix*view;
  uvStroke=position.xy*2.;
  rgb=ink.rgb*light;
  info=vec2(alpha,ink.a);
}
`

export const brushFragment = /* glsl */ `
varying vec2 uvStroke;
varying vec3 rgb;
varying vec2 info;
uniform int uDotted;
void main(){
  vec2 st=uvStroke;
  float seed=info.y*43.;
  // Tapered oil marks have a raised edge and a comb of bristle tips.
  // Width derivatives soften subpixel fibres at a distance.
  float edge;
  float textureLight;
  if(uDotted==1) {
    edge=dot(st,st)+.104*sin(st.x*9.+seed)*sin(st.y*8.-seed);
    textureLight=.078*st.y+.032*sin(st.x*4.+seed);
  }else{
    st.y+=.14*sin(seed)*(st.x*st.x-.42)+.042*sin(3.*st.x+seed);
    float ridge=st.y*12.+seed+st.x*.89;
    float bristle=sin(ridge)+.45*cos(2.38*ridge);
    edge=pow(abs(st.x),2.58)+st.y*st.y*(1.+.23*st.x*sin(seed))+
      .17*bristle*abs(st.x)+.065*sin(st.x*7.+seed);
    float thickness=clamp(1.5-fwidth(st.y)*1.25,0.,1.);
    textureLight=(.10*bristle+.062*sin(st.y*6.+seed))*(.36+.64*thickness)
      +.052*st.y+.075*smoothstep(.47,.97,edge)*st.y;
  }
  if(edge>1.||info.x<.025)discard;
  float alpha=info.x*(1.-smoothstep(.74,1.,edge));
  if(alpha<.085)discard;
  gl_FragColor=vec4(rgb*(1.+textureLight),alpha);
}
`

export const skyVertex = `
varying vec2 coords;
void main(){coords=position.xy; gl_Position=vec4(position.xy,.999,1.);}
`
export const skyFragment = `
varying vec2 coords;
uniform vec2 aspect;
uniform vec3 hue, fog;
uniform float shadow, haze;
void main(){
  vec2 p=coords*aspect;
  float l=length(p*vec2(.87,1.12)-vec2(0.,.095));
  float d=exp(-1.32*l*l);
  vec3 night=mix(vec3(.009,.019,.042),hue,d);
  float horizon=1.-smoothstep(.06,1.02,abs(coords.y+.12));
  night=mix(night,mix(hue,fog,.58),haze*horizon*.64);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float shade=dot(p*vec2(1.6,9.)+vec2(0.,5.7),p*vec2(1.6,9.)+vec2(0.,5.7));
  vec3 base=night*(1.-shadow*.58*exp(-shade));
  gl_FragColor=vec4(base+(grain-.5)*.014,1.);
}
`
