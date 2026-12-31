import * as THREE from 'three'

// All sampling stays on the GPU. Work in normalized screen coordinates so
// the same pairing covers a cropped island, a local image or a letterbox.
export const flowBudget = Object.freeze({ desktop: 98304, touch: 36864, low: 18432 })
export function gridSize(width, height, budget) {
  const aspect = Math.max(.125, Math.min(8, width / height))
  const columns = 8 * Math.floor(Math.sqrt(budget * aspect) / 8)
  return [columns, 8 * Math.floor(budget / columns / 8)]
}

const field = /* glsl */ `
uniform sampler2D beforeMap, afterMap;
uniform float phase, family;
const float PI = 3.14159265;

// A travelling front with different wind lines for noon, the two night
// skies, a framed work and dusk. Keep its full support inside [0,1].
float arrival(vec2 uv){
  float bend=.106*sin(6.28*uv.y+1.7*uv.x)+.052*cos(13.*uv.y);
  float x=uv.x+bend;
  if(family==1.){
    vec2 d=uv-.5;
    x=1.36*length(d)+.071*sin(9.*d.y-6.*d.x);
  }else if(family==2.) x=uv.x+.085*(uv.y-.5);
  else if(family==3.) x=uv.x-.11*cos(7.*uv.y)+.05*sin(13.*uv.x);
  return .23+.54*clamp(x,0.,1.);
}
`

const ground = /* glsl */ `
varying vec2 coord;
uniform float still;
${field}
void main(){
  vec3 a=texture2D(beforeMap,coord).rgb, b=texture2D(afterMap,coord).rgb;
  if(still>.5){
    gl_FragColor=vec4(mix(a,b,smoothstep(0.,1.,phase)),1.);
    return;
  }
  float local=phase-arrival(coord);
  float band=1.-smoothstep(.014,.204,abs(local));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float reveal=smoothstep(-.058,.058,local+.051*(grain-.5));
  vec3 base=mix(a,b,reveal);
  // A wash beneath the flying bristles keeps dark sky and pale paper
  // continuous. Both endpoints are exact, including untouched margins.
  float dim=family==2.?.24:.52;
  gl_FragColor=vec4(base*(1.-dim*band)+vec3(.024,.036,.061)*band,1.);
}
`

const flight = /* glsl */ `
uniform vec2 grid, viewport;
varying vec2 tip;
varying vec4 paint;
${field}

float randomAt(vec2 cell){
  vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
vec2 sampleAt(vec2 cell){
  return (cell+.5+.72*(vec2(randomAt(cell+3.),randomAt(cell+59.))-.5))/grid;
}
float cost(vec3 d){return dot(d*d,vec3(.28,.54,.18));}

// The same pair compares both assignments in the same order. The XOR
// partner is in the same 8x8 tile, so either both points swap or neither.
void main(){
  float id=float(gl_InstanceID);
  vec2 cell=vec2(mod(id,grid.x),floor(id/grid.x));
  float seed=randomAt(cell+17.), dry=randomAt(cell+71.);
  vec2 a=sampleAt(cell);
  float delay=arrival(a)+.047*(seed-.5);
  float q=smoothstep(delay-.201,delay+.201,phase);
  if(q<=0. || q>=1.){gl_Position=vec4(2.,2.,0.,1.);return;}

  vec2 tile=floor(cell/8.);
  ivec2 mask=randomAt(tile+89.)<.5?ivec2(4,1):ivec2(1,4);
  vec2 other=vec2(ivec2(cell)^mask);
  vec2 b=sampleAt(other);
  vec3 src=texture2D(beforeMap,a).rgb, alt=texture2D(beforeMap,b).rgb;
  vec3 dst=texture2D(afterMap,a).rgb, next=texture2D(afterMap,b).rgb;
  bool swapPair=cost(src-next)+cost(alt-dst)+.003 < cost(src-dst)+cost(alt-next);
  vec2 p=mix(a,swapPair?b:a,q);
  vec3 pigment=mix(src,swapPair?next:dst,smoothstep(.26,.77,q));

  float arc=sin(PI*q);
  float strand=floor(11.*a.y+1.3*sin(6.*a.x));
  float lane=randomAt(vec2(strand,3.));
  float curl=6.283*(a.x+.76*q)+lane*2.1;
  vec2 aspect=min(viewport.x,viewport.y)/viewport;
  vec2 tangent;
  float sway=.63+.37*lane;
  if(family==1.){
    // Rotate the band in pixel space, avoiding stretched ellipses in portrait.
    vec2 d=(p-.5)/aspect;
    float twist=arc*(.48+.63*exp(-5.*dot(d,d)));
    float c=cos(twist), s=sin(twist);
    d=mat2(c,s,-s,c)*d;
    p=.5+aspect*d*(1.-.24*arc);
    tangent=vec2(-d.y,d.x);
  }else{
    float crest=family==0.?.13:family==2.?.055:.205;
    float wind=family==0.?.08:family==2.?.0:-.015;
    float wave=sin(curl);
    vec2 stream=vec2(.095+.19*(lane-.5)+.046*cos(curl),wind+crest*wave*sway);
    if(family==2.)stream.x*=.64;
    p+=aspect*arc*stream;
    tangent=vec2(1.-.29*wave,6.283*crest*cos(curl)*sway);
  }
  float angle=atan(tangent.y,tangent.x+.00001)+.48*(seed-.5);
  vec2 dir=vec2(cos(angle),sin(angle));
  float sparkle=step(.946,dry);
  vec2 offset=vec2(randomAt(cell+5.)-.5,randomAt(cell+9.)-.5);
  p+=aspect*arc*offset*(.032+.083*sparkle);
  float light=.92+.24*dry+.18*arc;
  vec3 glint=mix(vec3(.98,.74,.34),vec3(.78,.91,1.),lane);
  pigment=mix(pigment,glint,arc*sparkle*.67);
  float unit=sqrt(viewport.x*viewport.y/(grid.x*grid.y));
  float length=1.45+arc*(1.2+4.9*pow(dry,3.));
  float width=(.56+.78*seed)*(1.-.24*arc);
  vec2 brush=mat2(dir.x,dir.y,-dir.y,dir.x)*(position.xy*vec2(length,width));
  gl_Position=vec4((p+unit*brush/viewport)*2.-1.,0.,1.);
  tip=position.xy*2.;
  paint=vec4(pigment*light, smoothstep(.0,.65,arc)*(.59+.4*seed));
}
`

const pigment = /* glsl */ `
varying vec2 tip;
varying vec4 paint;
void main(){
  float r=dot(tip,tip)+.093*sin(10.*tip.x+7.*tip.y);
  if(r>1.)discard;
  float fibre=.98+.13*sin(tip.y*11.+tip.x*2.);
  gl_FragColor=vec4(paint.rgb*fibre,paint.a*(1.-smoothstep(.48,1.,r)));
}
`

// Two endpoint captures replace rendering two entire worlds on every frame.
// A change of tier invalidates the maps, but keeps the same clock and poses.
export class Flow {
  constructor(coarse, reduced = false, low = false) {
    this.scene = new THREE.Scene()
    this.coarse = coarse
    this.targets = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1))
    this.setQuality(low)
    const uniform = value => ({ value })
    this.uniforms = {
      beforeMap: uniform(this.targets[0].texture), afterMap: uniform(this.targets[1].texture),
      viewport: uniform(new THREE.Vector2()), grid: uniform(new THREE.Vector2()),
      phase: uniform(0), family: uniform(0), still: uniform(+reduced),
    }
    const add = (geometry, vertexShader, fragmentShader, transparent) => {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: this.uniforms, vertexShader, fragmentShader, transparent,
        depthWrite: false, depthTest: false, toneMapped: false,
      }))
      mesh.frustumCulled = false
      this.scene.add(mesh)
    }
    add(new THREE.PlaneGeometry(2,2), `
      varying vec2 coord;
      void main(){coord=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
    `, ground, false)
    if (!reduced) {
      const quad = new THREE.PlaneGeometry()
      this.strokes = new THREE.InstancedBufferGeometry()
      this.strokes.setIndex(quad.index)
      this.strokes.setAttribute('position', quad.attributes.position)
      add(this.strokes, flight, pigment, true)
    }
  }
  setQuality(low) {
    this.low = low
    this.budget = low ? flowBudget.low : this.coarse ? flowBudget.touch : flowBudget.desktop
    const type = low ? THREE.UnsignedByteType : THREE.HalfFloatType
    for (const target of this.targets) {
      if (target.texture.type === type) continue
      target.dispose()
      target.texture.type = type
    }
    this.ready = false
  }
  resize(width, height) {
    this.uniforms.viewport.value.set(width, height)
    const [cols, rows] = gridSize(width, height, this.budget)
    this.uniforms.grid.value.set(cols, rows)
    if (this.strokes) this.strokes.instanceCount = cols * rows
    const scale = this.low ? .75 : 1
    for (const target of this.targets)
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
    this.ready = false
  }
  dispose() {
    this.targets.forEach(target => target.dispose())
    for (const mesh of this.scene.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
