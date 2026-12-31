export const brushVertex = /* glsl */ `
uniform float uTime, uPhase, uFit, uPulse, uZoom;
uniform int uPiece, uWork, uFamily, uRole;
attribute vec3 origin;
attribute vec4 ink;
attribute vec3 stroke;
#ifdef ORBITAL
attribute vec3 fibre;
uniform vec4 uView;
#endif
varying vec2 uvStroke;
varying vec3 rgb;
varying vec3 info;
const float PI=3.14159265;
float hash(float f) {
  vec3 t=fract(vec3(f)*vec3(.1031,.1030,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
float bell(float p){return 4.*p*(1.-p);}
void main(){
  float id=float(gl_InstanceID)+float(uPiece)*245.7;
  float a=ink.a, b=hash(id+1.4), c=hash(id+12.9), d=hash(id+37.3);
  vec3 p=origin;
  vec3 color=ink.rgb;
  vec2 size=stroke.xy;
  float angle=stroke.z,alpha=1.;
  float moving=0.;
  float time=uTime;
  float glow=0.;
#ifdef ORBITAL
  // Rigid orbit in object space, before disintegration. The same
  // rotation is applied to the growth direction of each paint stroke.
  mat2 spin=mat2(uView.x,-uView.y,uView.y,uView.x);
  mat2 tilt=mat2(uView.z,uView.w,-uView.w,uView.z);
  vec3 tangent=fibre;
  p.xz=spin*p.xz;
  tangent.xz=spin*tangent.xz;
  if(uPiece<=2||uPiece==10){
    float ragged=sin(p.y*.11)*.028+.052*(a-.5)+.034*sin(p.y*.052+p.x*.043);
    float horizon=-p.z/length(p.xz);
    float visibility=smoothstep(.52,.77,horizon+ragged-.075*(1.-smoothstep(-70.,40.,p.y)));
    if(visibility<.015){ gl_Position=vec4(2.,2.,0.,1.);return; }
    alpha*=visibility;
    size*=.62+.38*visibility;
    p.y+=(uView.w-.433)*92.;
    p.z-=340.;
  }else{
    p.yz=tilt*p.yz;
    tangent.yz=tilt*tangent.yz;
    p.y-=87.;
  }
  float projection=length(tangent.xy);
  angle=projection<.01?0.:atan(tangent.y,tangent.x);
  size.x=mix(size.y,size.x,.26+.74*projection);
#endif
  float wave=sin(time*1.25+p.y*.11+p.x*.027);
  float warm=smoothstep(.65,.95,color.r)*smoothstep(.56,.92,color.g);
  if(uPiece==11){
    // Revolving beam on its own axis, anchored at the lantern.
    float theta=time*.82+2.86;
    float distanceToLamp=p.x-15.;
    float spread=distanceToLamp/270.;
    p.x=15.+cos(theta)*distanceToLamp;
    p.z+=distanceToLamp*sin(theta);
    p.y+=sin(time*1.9+17.*a)*spread*4.-sin(theta)*distanceToLamp*.25;
    alpha=(1.-spread*.88)*(.69+.28*wave);
    glow=.46;
  }else if(uPiece!=12){
    if(uPiece==4){
      p.y+=.88*wave;
      p.x+=.85*sin(time*.86+p.y*.13);
      color*=1.+wave*(.025+warm*.11);
    }
    if(uPiece==9)p.y+=1.1*sin(time*1.2+p.x*.02);
    if(uPiece==7&&uWork==1){
      p.x+=sin(time*1.09+p.x*.022)*smoothstep(0.,170.,p.y)*2.4;
    }
    if(uPiece==2&&uWork==2)p.x+=12.*sin(time*.32+p.x*.005);
    if(uPiece<=2&&uWork==0){
      float h=sin(time*.8+p.x*.025+p.y*.023);
      p.xy+=vec2(cos(angle),sin(angle))*h*1.05;
      color*=1.+h*.03;
    }
    if(uPiece==10||(uPiece==6&&uWork==0)||uWork==3){
      float flicker=.5+.5*sin(time*1.9+p.x*.049+p.y*.018);
      glow=warm*(.092+.16*flicker+uPulse*.2);
      if(uPiece==10)size*=1.+.09*flicker;
    }
    if(uWork==0||uWork==3)color*=vec3(1.015,1.016,1.035);
  }
  p*=uFit;
  size*=uFit;
  bool enter=uRole==1;
  float t=uPhase;
  if(uRole>=0){
    // Lift the old scene into three banks of mist, then let the new
    // colours fall into place in a travelling front, one bank at a time.
    if(uFamily==0){
      float landing=.505+.29*clamp((p.x+350.)/700.,0.,1.)+.095*clamp((205.-p.y)/420.,0.,1.);
      landing+=.07*(c-.5)+.016*sin(p.y*.055+p.x*.034);
      if(uPiece==7||uPiece==8)landing+=.041;
      landing=clamp(landing,.49,.962);
      float flight=.134+.062*d;
      float outDelay=.091*clamp((p.y+310.)/610.,0.,1.)+.055*c;
      float f=enter?clamp((t-landing+flight)/flight,0.,1.):clamp((t-outDelay)/.208,0.,1.);
      float q=enter?f*f*(2.-f):smoothstep(0.,1.,f);
      moving=enter?1.-q:q;
      float travel=bell(q);
      float clump=floor(b*3.);
      float lon=6.2831853*a;
      float latitude=d*2.-1.;
      float edge=sqrt(max(0.,1.-latitude*latitude));
      vec3 normal=vec3(cos(lon)*edge,latitude,sin(lon)*edge);
      float radius=pow(c,.47)*(.78+.34*hash(id+73.));
      radius+=.05*sin(lon*4.+normal.y*3.)+.035*cos(lon*6.+normal.y*7.);
      float shift=smoothstep(.31,.87,t);
      float centre=mix(-141.,139.,shift)+(clump-1.)*141.;
      float altitude=213.+clump*13.+9.*sin(t*15.+clump);
      vec3 cloud=vec3(centre,altitude,0.)+normal*radius*vec3(64.,43.,50.)*(clump==1.?1.14:.84);
      cloud.y+=sin(cloud.x*.038+clump*2.)*8.+sin(cloud.x*.073)*4.;
      cloud+=vec3(cos(lon+time),sin(lon+time),d)*3.;
      vec3 mist=mix(vec3(.17,.25,.46),vec3(.98,.91,.75),clamp(.62+.39*normal.y-.23*normal.x+.18*(hash(id+91.)-.25)+.074*sin(cloud.x*.072+cloud.y*.13),0.,1.));
      vec3 field=vec3(76.*sin(p.y*.016+f*4.+a)+120.*(d-.5),100.*(b-.5)+30.*cos(p.x*.016+f*4.),(c-.5)*205.);
      if(enter){
        field.xy=vec2(27.*sin(lon+time+f*3.)+48.*(d-.5),24.*(b-.5));
        cloud.x=mix(cloud.x,p.x,.4*q);
      }
      p=mix(p,cloud,moving)+field*travel;
      float cloudWeight=enter?1.-smoothstep(.03,.4,q):smoothstep(.51,.99,q);
      color=mix(color,mist,cloudWeight);
      float fog=enter?smoothstep(.295,.345,t):1.-smoothstep(.295,.345,t);
      alpha*=fog*(1.-cloudWeight*(.37+.19*d));
      // Thin the rain without fading the settled pigment.
      float rain=enter?smoothstep(.0,.14,q)*(1.-smoothstep(.72,.99,q)):0.;
      alpha*=1.-rain*(.975-.76*step(.93,b));
      size=mix(size,vec2(2.45,2.2)*(.66+.85*d),smoothstep(0.,.36,moving));
      size*=1.-.38*travel;
      if(enter)size*=1.+rain*.33;
      angle+=moving*(a-.5)*9.;
      // Large flakes of gold peel away last. The dark base breaks into fine dust.
      if(!enter)size*=1.+travel*(warm*2.6-.23);
    }else if(uFamily==1){
      // The underpainting curls in smaller eddies. A handful of longer
      // strands carry pigment between the two compositions, sharing an
      // orbit at the hand-off so each arc keeps moving through the cut.
      float local=enter?1.-t:t;
      float blend=1.-smoothstep(.408,.622,local);
      float strand=hash(id+421.);
      if(strand<.154){
        float lane=floor(b*21.);
        float band=hash(lane+14.);
        float tilt=(band-.5)*3.1;
        float start=hash(lane+4.)*6.28;
        float scale=129.+hash(lane+12.)*166.;
        float thickness=8.+hash(lane+49.)*29.;
        float height=.41+.5*hash(lane+82.);
        float depth=65.+hash(lane+72.)*99.;
        float lengthArc=.82+.86*hash(lane+89.);
        // Hand-placed leading strokes, then a scatter of supporting arcs.
        if(lane==0.){tilt=.36; start=1.86; scale=310.; thickness=43.; height=.86; depth=225.;}
        if(lane==1.){tilt=-.64; start=1.; scale=304.; thickness=36.; height=.67; depth=198.;}
        if(lane==2.){tilt=-.31; start=4.58; scale=334.; thickness=23.; height=.81; depth=183.;}
        if(lane==3.){tilt=.56; start=5.68; scale=287.; thickness=48.; height=.86; depth=198.;}
        if(lane==4.){tilt=-1.25; start=4.7; scale=304.; thickness=19.; height=.79; depth=185.;}
        float off=(a-.5)*2.;
        float t0=.06+.012*lane+.08*d;
        float q=smoothstep(t0,t0+.14,local);
        float tail=.24+.76*sqrt(bell(c));
        float theta=start+(t-.5)*(4.+2.*band)+(c-.5)*lengthArc+off*.09;
        float fibre=hash(lane+floor(a*52.)*.257);
        float radius=scale+thickness*off*tail*.62+(fibre-.5)*4.+5.*sin(theta*4.+lane);
        if(d>.94)radius+=35.*(d-.94)*16.;
        vec3 r=vec3(radius*cos(theta),height*radius*sin(theta),depth+sin(theta*2.+lane)*25.+fibre*7.);
        mat2 rotate=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
        r.xy=rotate*r.xy;
        float target=atan(height*cos(theta),-sin(theta))+tilt;
        // A dry brush appears along its own tangent, never as a spray of
        // straight lines crossing the image.
        float pickUp=smoothstep(.27,.66,q);
        p=mix(p,r,pickUp);
        moving=q;
        angle+=q*atan(sin(target-angle),cos(target-angle));
        float light=.58+.44*fibre+.12*cos(off*13.+lane)+.08*sin(theta*4.);
        vec3 dye=mix(vec3(.115,.225,.41),vec3(.58,.77,.98),hash(lane+8.));
        if(lane==0.||lane==3.||lane==7.||lane==14.)dye=vec3(1.14,.946,.47);
        if(lane==4.||lane==9.)dye=vec3(.96,.55,.22);
        if(lane==2.)dye=vec3(.69,.82,.99);
        color=mix(color,dye*light,q);
        size=mix(size,vec2((14.+31.*fibre)*tail,(.7+1.8*d)*tail),q);
        float trace=smoothstep(.53,.94,q)*blend*smoothstep(0.,.08,c)*(1.-smoothstep(.91,1.,c));
        alpha*=max(1.-smoothstep(.02,.45,q),trace);
      }else{
        float len=length(p.xy);
        float polar=atan(p.y,p.x);
        float delay=.215+.083*sin(polar*3.+len*.016)+.12*a;
        float q=smoothstep(delay,delay+.245,local);
        float theta=polar+q*(1.26+sin(len*.026)*.52)*(enter?-1.:1.);
        float r=len*(1.-.24*q)+q*(c-.5)*24.;
        p.xy=vec2(cos(theta),sin(theta))*r;
        p.z+=q*(d-.5)*96.;
        float target=theta+1.57;
        angle+=q*atan(sin(target-angle),cos(target-angle));
        size=mix(size,vec2(7.+c*20.,1.4+1.7*d),q);
        color=mix(color,mix(vec3(.13,.25,.43),vec3(.46,.65,.85),a),.31*q);
        alpha*=blend*(1.-.51*q);
        moving=q;
      }
    }else{
      // Short, reversible wind sweep between the canvas and relief.
      float local=enter?1.-t:t;
      float q=smoothstep(.02+.21*(p.x/820.+.5)+.063*a,.68,local);
      moving=q;
      p.x+=q*(94.+165.*(b-.5))*(enter?-1.:1.);
      p.y+=q*(sin(p.x*.012+q*4.)*86.+90.*(a-.5));
      p.z+=q*180.*(c-.5);
      angle=mix(angle,.45*cos(p.x*.012+q*4.),q);
      size*=vec2(1.+q*2.1,1.-q*.42);
      alpha*=1.-smoothstep(.12,.95,q);
    }
  }
  rgb=color*(1.+glow*(1.-moving));
  info=vec3(alpha,a,moving);
  uvStroke=position.xy*2.;
  float cs=cos(angle),sn=sin(angle);
  vec2 offset=mat2(cs,sn,-sn,cs)*(position.xy*size);
  vec4 view=modelViewMatrix*vec4(p,1.);
  // The strokes face the viewer, so camera zoom must scale their footprint
  // as well as their centres. Keep the designed transition brush sizes.
  view.xy+=offset*uZoom;
  gl_Position=projectionMatrix*view;
  if(alpha<.009) gl_Position=vec4(2.,2.,0.,1.);
}
`

export const brushFragment = /* glsl */ `
varying vec2 uvStroke;
varying vec3 rgb;
varying vec3 info;
uniform int uDotted;
void main(){
  vec2 st=uvStroke;
  float seed=info.y*43.;
  float bristle=sin(st.y*16.+seed+st.x*1.7);
  float textureLight=.025*bristle+.028*sin(st.y*9.+seed);
  #ifdef ORBITAL
    textureLight*=1.67;
    textureLight+=.048*sin(8.*st.y+st.x*1.4+seed)*smoothstep(-.8,.3,st.x);
  #endif
  float edge=dot(st,st)+.09*bristle+.09*sin(st.x*7.+seed);
  if(uDotted==1){
    edge=dot(st,st)+.086*sin(st.x*10.+seed)*sin(st.y*9.-seed);
    textureLight=.032*st.y;
  }
  if(edge>.95||info.x<.032)discard;
  float a=info.x;
  gl_FragColor=vec4(rgb*(1.+textureLight),a);
}
`

export const skyVertex = `
varying vec2 coords;
void main(){coords=position.xy; gl_Position=vec4(position.xy,.999,1.);}
`
export const skyFragment = `
varying vec2 coords;
uniform vec2 aspect;
uniform vec3 hue;
uniform float shadow;
void main(){
  vec2 p=coords*aspect;
  float l=length(p*vec2(.87,1.12)-vec2(0.,.095));
  float d=exp(-1.32*l*l);
  vec3 night=mix(vec3(.009,.019,.042),hue,d);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float shade=dot(p*vec2(1.6,9.)+vec2(0.,5.7),p*vec2(1.6,9.)+vec2(0.,5.7));
  gl_FragColor=vec4(night*(1.-shadow*.58*exp(-shade))+(grain-.5)*.014,1.);
}
`
