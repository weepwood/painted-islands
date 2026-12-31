import { visibleAt } from './motion/timeline.js'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { brushVertex, brushFragment, landscapeVertex, skyVertex, skyFragment } from './shaders.js'
import { works, layers, clamp, sample, themeFor } from './paint.js'
import { immersion, minZoom, maxZoom, subjectFit, subjectFocus } from './framing.js'

const rgbVector = (value) => {
  const [r, g, b] = value.split(',').map(Number)
  return new THREE.Vector3(r / 255, g / 255, b / 255)
}
const tint = (w) => rgbVector(themeFor(w).fogRgb)
const accent = (w) => rgbVector(themeFor(w).accentRgb)
const uniform = (value) => ({ value })
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const atmosphereBudget = Object.freeze({ desktop: 96, touch: 42 })
export class Stage {
  constructor(host) {
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera()
    this.renderer = new THREE.WebGLRenderer({
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    })
    // The pigments and backdrop already contain display-referred RGB.
    // Keep the final bloom copy pass from applying another sRGB curve.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.canvas = this.renderer.domElement
    host.appendChild(this.canvas)
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.34, 0.58, 0.96)
    this.composer.addPass(this.bloom)
    this.reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches
    this.coarsePointer = matchMedia('(pointer:coarse)').matches
    this.motionIdle = 0
    this.backdrop()
    this.foregroundAtmosphere()
    this.root = new THREE.Group()
    this.scene.add(this.root)
    this.cache = new Map()
    this.samples = this.coarsePointer ? 540 : 724
    this.aim = new THREE.Vector2()
    this.angle = new THREE.Vector2()
    this.pan = new THREE.Vector2()
    this.targetPan = new THREE.Vector2()
    this.zoom = 1
    this.targetZoom = 1
    this.turning = false
    this.resize()
  }
  backdrop() {
    this.sky = {
      aspect: uniform(new THREE.Vector2()),
      hue: uniform(tint(works[0])),
      fog: uniform(rgbVector(themeFor(works[0]).fogRgb)),
      haze: uniform(0.24),
      shadow: uniform(1),
    }
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: this.sky,
        depthWrite: false,
        depthTest: false,
      }),
    )
    plane.renderOrder = -50
    plane.frustumCulled = false
    this.scene.add(plane)
    const dust = []
    for (let i = 0; i < 340; i++) dust.push(Math.random() * 2000 - 1000, Math.random() * 1400 - 700, -420)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3))
    this.dust = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { time: uniform(0), dpr: uniform(1), color: uniform(accent(works[0])) },
        vertexShader: `
        uniform float time,dpr;
        varying float brightness;
        void main(){
          vec3 p=position;
          float t=time*.37+p.x;
          p.x+=sin(t)*3.; p.y+=cos(t*.62)*7.;
          brightness=.09+.16*(1.+sin(t));
          gl_PointSize=dpr*(1.+2.6*pow(brightness*2.35,6.));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
        fragmentShader: `
        varying float brightness;
        uniform vec3 color;
        void main(){gl_FragColor=vec4(color,brightness*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.dust.renderOrder = -10
    this.scene.add(this.dust)
  }
  foregroundAtmosphere() {
    // A deliberately small fixed pool keeps the foreground tactile without
    // turning the atmosphere into another full painting pass.
    const count = this.coarsePointer ? atmosphereBudget.touch : atmosphereBudget.desktop
    let seed = 73191
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const origin = new Float32Array(count * 3)
    const brush = new Float32Array(count * 3)
    const ink = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const n = i * 3
      const k = i * 4
      origin[n] = rand() * 2 - 1
      origin[n + 1] = rand() * 2 - 1
      origin[n + 2] = rand()
      brush[n] = 18 + rand() * 46
      brush[n + 1] = 7 + rand() * 28
      brush[n + 2] = rand() * Math.PI * 2
      ink[k] = rand()
      ink[k + 1] = rand()
      ink[k + 2] = rand()
      ink[k + 3] = rand()
    }
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
    )
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(origin, 3))
    geometry.setAttribute('brush', new THREE.InstancedBufferAttribute(brush, 3))
    geometry.setAttribute('brushSeed', new THREE.InstancedBufferAttribute(ink, 4))
    geometry.instanceCount = count
    this.atmosphere = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          time: uniform(0),
          viewport: uniform(new THREE.Vector2()),
          dpr: uniform(1),
          accent: uniform(accent(works[0])),
          pigment: uniform(rgbVector(themeFor(works[0]).inkRgb)),
          fog: uniform(rgbVector(themeFor(works[0]).fogRgb)),
          style: uniform(works[0].atmosphere),
          opacity: uniform(this.reducedMotion ? 0 : 0.12),
          transition: uniform(0),
          pulse: uniform(0),
        },
        vertexShader: `
          uniform float time, style, opacity, transition;
          uniform vec2 viewport;
          attribute vec3 origin, brush;
          attribute vec4 brushSeed;
          varying vec2 vMark;
          varying float seed, glow;
          void main(){
            seed=brushSeed.x*31.7+brushSeed.y*7.1;
            vec2 p=origin.xy*viewport*.58;
            float drift=sin(time*.11+seed)*(.8+transition*.9);
            float sweep=cos(time*.07+seed*1.7);
            if(style<.5){
              vec2 r=p;
              float spin=.032*sin(time*.16+seed)+.015*transition;
              p=r+vec2(-r.y,r.x)*spin+vec2(sweep*8.,drift*13.);
            }else if(style<1.5){
              p+=vec2(sweep*11.,drift*8.)+vec2(transition*26.*(origin.y+.2),0.);
            }else if(style<2.5){
              p.x+=time*3.2+origin.y*30.;
              p.y+=sin(time*.18+origin.x*4.+seed)*9.;
            }else{
              p.x+=sweep*8.;
              p.y+=sin(time*.21+p.x*.025+seed)*5.;
            }
            float sizeFactor=style<2.5?1.:1.22;
            vec3 world=vec3(p,560.+origin.z*210.);
            vec4 view=modelViewMatrix*vec4(world,1.);
            float cs=cos(brush.z), sn=sin(brush.z);
            view.xy+=mat2(cs,sn,-sn,cs)*(position.xy*brush.xy*sizeFactor);
            gl_Position=projectionMatrix*view;
            vMark=position.xy*2.;
            glow=.55+.45*brushSeed.z;
          }`,
        fragmentShader: `
          uniform vec3 accent, pigment, fog;
          uniform float style, opacity, transition, pulse;
          varying vec2 vMark;
          varying float seed, glow;
          void main(){
            vec2 p=vMark;
            float edge;
            if(style<.5){
              float r=length(p);
              edge=r+.16*sin(5.*p.x+seed)*sin(4.*p.y-seed);
            }else if(style<1.5){
              edge=dot(p,p)+.08*sin(8.*p.x+seed);
            }else if(style<2.5){
              edge=abs(p.y)*.72+abs(p.x)*.18+.08*sin(6.*p.x+seed);
            }else{
              edge=abs(p.y)*.62+abs(p.x)*.22+.08*sin(7.*p.x+seed);
            }
            if(edge>1.) discard;
            float softness=1.-smoothstep(.45,1.,edge);
            float alpha=opacity*(.44+.22*glow)*softness;
            if(style<1.5) alpha*=.82+.18*sin(seed+transition*6.);
            if(style>1.5) alpha*=.72;
            vec3 color=mix(pigment,accent,.48+.22*sin(seed));
            if(style>1.5) color=mix(fog,accent,.25+.25*glow);
            color*=1.+pulse*.14;
            gl_FragColor=vec4(color,alpha);
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    this.atmosphere.frustumCulled = false
    this.atmosphere.renderOrder = 30
    this.scene.add(this.atmosphere)
  }
  resize(w = window.innerWidth, h = window.innerHeight, ratio = window.devicePixelRatio || 1) {
    this.viewportWidth = w
    const dpr = Math.min(ratio, 2, Math.sqrt(3100000 / (w * h)))
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h)
    this.composer.setPixelRatio(dpr)
    this.composer.setSize(w, h)
    const unit = Math.min(w, h) / 800
    const camera = this.camera
    camera.left = (-w * 0.5) / unit
    camera.right = -camera.left
    camera.top = (h * 0.5) / unit
    camera.bottom = -camera.top
    this.unit = unit
    this.viewWidth = w / unit
    this.viewHeight = h / unit
    this.sky.aspect.value.set(this.viewWidth / 800, this.viewHeight / 800)
    this.dust.material.uniforms.dpr.value = dpr
    if (this.atmosphere) {
      this.atmosphere.material.uniforms.viewport.value.set(this.viewWidth, this.viewHeight)
      this.atmosphere.material.uniforms.dpr.value = dpr
    }
    // The far sky is up to 1,140 units behind the village. Cover at
    // 2.45x can move it nearly five viewport lengths from the origin.
    camera.position.z = 7 * Math.max(this.viewWidth, this.viewHeight)
    camera.far = 2 * camera.position.z
    camera.updateProjectionMatrix()
    this.limitPan(this.pan, this.zoom)
    this.limitPan()
    this.dirty = true
  }
  noteInteraction() {
    this.motionIdle = 0
    this.dirty = true
  }
  async prepare(work, flat) {
    const key = work.id + '-' + flat
    if (this.cache.has(key)) return this.cache.get(key)
    // Release an inactive island before allocating a third set of buffers.
    this.releaseUnused(1)
    const result = await sample(work, flat, this.samples)
    const group = new THREE.Group()
    group.name = work.title
    const extensions = []
    const defines = result.orbital ? { ORBITAL: 1 } : {}
    if (result.imported) defines.IMPORTED = 1
    else if (result.world) defines.WATERSIDE = 1
    const shared = {
      uPhase: uniform(0),
      uTime: uniform(0),
      uPulse: uniform(0),
      uZoom: uniform(1),
      uFit: uniform(1),
      uFocus: uniform(new THREE.Vector2()),
      uExtension: uniform(0),
      uSpace: uniform(1),
      uFamily: uniform(0),
      uWork: uniform(works.indexOf(work)),
      uRole: uniform(-1),
      uDotted: uniform(work.dots ? 1 : 0),
      uView: uniform(new THREE.Vector4(1, 0, 1, 0)),
    }
    for (const piece of result.pieces) {
      const lights = piece.id === 4 && result.world?.lights
      const uniforms = { ...shared, uPiece: uniform(piece.id) }
      if (lights) uniforms.uLamps = uniform(new Float32Array(lights.flat()))
      const material = new THREE.ShaderMaterial({
        defines: lights ? { ...defines, LAMP_COUNT: lights.length } : defines,
        uniforms,
        vertexShader: piece.extension && !result.world ? landscapeVertex : brushVertex,
        fragmentShader: brushFragment,
        transparent: true,
        depthTest: true,
        depthWrite: piece.id !== 11 && piece.id !== 13,
        toneMapped: false,
      })
      const mesh = new THREE.Mesh(piece.geometry, material)
      mesh.frustumCulled = false
      mesh.name = layers[piece.id]
      // Paint the sky and ridge first. Composite the near bank last so
      // its fading strokes still reveal the island underneath.
      mesh.renderOrder = piece.order ?? (piece.extension && piece.id !== 17 ? piece.id - 17 : piece.id)
      if (piece.extension) extensions.push(mesh)
      group.add(mesh)
    }
    const set = {
      ...result,
      framed: flat,
      group,
      extensions,
      shared,
      tint: tint(work),
      accent: accent(work),
      fog: rgbVector(themeFor(work).fogRgb),
      ink: rgbVector(themeFor(work).inkRgb),
      key,
    }
    this.cache.set(key, set)
    return set
  }
  releaseUnused(limit = 2) {
    for (const [key, set] of this.cache) {
      if (this.cache.size <= limit) break
      if (set.group.parent) continue
      set.group.children.forEach((mesh) => {
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
      this.cache.delete(key)
    }
  }
  setCurrent(set) {
    this.root.clear()
    this.root.add(set.group)
    set.group.visible = true
    set.shared.uRole.value = -1
    this.current = set
    this.arriving = null
    this.releaseUnused()
  }
  transition(target, family) {
    this.root.add(target.group)
    target.group.visible = true
    this.arriving = target
    this.family = family
    this.current.shared.uRole.value = 0
    target.shared.uRole.value = 1
    this.current.shared.uFamily.value = target.shared.uFamily.value = family
    // Preserve the departure angle if a transition starts at the back.
    // The new painting has its own independent orientation.
    if (this.current.orbital) this.angle.set(0, 0)
    this.reset()
  }
  reset() {
    this.noteInteraction?.()
    this.turning = false
    this.targetZoom = 1
    if (this.current?.orbital) this.angle.x = wrapAngle(this.angle.x)
    this.aim.set(0, 0)
    this.targetPan.set(0, 0)
  }
  limitPan(pan = this.targetPan, zoom = this.targetZoom) {
    const extra = Math.max(0, zoom - 1) / 2
    const x = this.viewWidth * extra,
      y = this.viewHeight * extra
    pan.x = clamp(pan.x, -x, x)
    pan.y = clamp(pan.y, -y, y)
  }
  zoomAt(ratio, clientX, clientY) {
    this.noteInteraction?.()
    const next = clamp(this.targetZoom * ratio, minZoom, maxZoom)
    const offset = new THREE.Vector2(
      clientX / this.unit - this.viewWidth / 2,
      this.viewHeight / 2 - clientY / this.unit,
    )
    // Keep the detail under the cursor fixed while the camera moves in.
    this.targetPan.lerp(offset, 1 - next / this.targetZoom)
    this.targetZoom = next
    this.limitPan()
  }
  get canOrbit() {
    return !!this.current?.orbital && !this.arriving
  }
  get yawDegrees() {
    return ((Math.round((this.angle.x * 180) / Math.PI) % 360) + 360) % 360
  }
  frameOrbit(yaw, instant = false) {
    if (!this.canOrbit) return
    this.noteInteraction?.()
    this.reset()
    // Start at the visible angle, even if a previous turn is still settling.
    this.aim.x = this.angle.x + wrapAngle(yaw - this.angle.x)
    if (instant) {
      this.angle.copy(this.aim)
      this.pan.copy(this.targetPan)
      this.zoom = this.targetZoom
    }
    this.dirty = true
  }
  turn(delta) {
    if (!this.canOrbit) return
    this.noteInteraction?.()
    this.turning = false
    this.aim.x += delta
    this.dirty = true
  }
  drag(dx, dy, rotate = false) {
    this.noteInteraction?.()
    if (this.targetZoom > 1.02 && !(this.canOrbit && rotate)) {
      this.targetPan.x += dx / this.unit
      this.targetPan.y -= dy / this.unit
      this.limitPan()
    } else if (this.canOrbit) {
      this.turn((dx * 3.85) / Math.min(this.viewportWidth, 950))
      const pitch = this.current.world?.pitch
      const [lo, hi] = pitch ? [0.11 - pitch, 1.08 - pitch] : [-0.63, 0.58]
      this.aim.y = clamp(this.aim.y + dy * 0.0035, lo, hi)
    } else {
      this.aim.x = clamp(this.aim.x + dx * 0.0023, -0.176, 0.176)
      this.aim.y = clamp(this.aim.y + dy * 0.0016, -0.11, 0.11)
    }
  }
  get cameraSettled() {
    return (
      this.angle.distanceToSquared(this.aim) < 1e-8 &&
      this.pan.distanceToSquared(this.targetPan) < 0.001 &&
      Math.abs(this.zoom - this.targetZoom) < 0.0001
    )
  }
  draw(time, dt, progress, pulse) {
    const { current, arriving, root } = this
    if (!current) return
    if (!this.reducedMotion) this.motionIdle = Math.min(6, this.motionIdle + dt)
    const idle = this.reducedMotion ? 0 : THREE.MathUtils.smoothstep(this.motionIdle, 1.2, 3.4)
    const blend = arriving ? progress : 0
    const arc = Math.sin(Math.PI * blend)
    const damping = 1 - Math.exp(-dt * (this.canOrbit ? 12 : 7.8))
    this.angle.lerp(this.aim, damping)
    this.pan.lerp(this.targetPan, damping)
    this.zoom += (this.targetZoom - this.zoom) * damping
    const flatness = THREE.MathUtils.lerp(+current.flat, +(arriving?.flat ?? current.flat), blend)
    const drift = 1 - flatness
    const driftWeight = current.orbital?Math.min(1,blend*5):arriving?.orbital?Math.min(1,(1-blend)*5):1
    root.rotation.y = this.canOrbit
      ? 0
      : this.angle.x + idle * driftWeight * drift * (0.038 * Math.sin(time * 0.265) + arc * 0.086)
    root.rotation.x =
      this.canOrbit ? 0 : this.angle.y + idle * driftWeight * drift * (0.018 * Math.sin(time * 0.36) - arc * 0.045)
    root.position.y = this.pan.y + idle * drift * 1.8 * Math.sin(time * 0.31)
    root.position.x = this.pan.x + idle * drift * 1.4 * Math.cos(time * 0.27)
    const breathe = 1 + idle * drift * 0.018 * Math.sin(time * 0.41)
    root.scale.setScalar(this.zoom * breathe * (1 - arc * (this.family === 0 ? 0.095 : 0.066)))
    this.dust.material.uniforms.time.value = time
    this.dust.material.uniforms.color.value.copy(current.accent)
    if (arriving) this.dust.material.uniforms.color.value.lerp(arriving.accent, blend)
    this.sky.hue.value.copy(current.tint)
    if (arriving) this.sky.hue.value.lerp(arriving.tint, blend)
    this.sky.fog.value.copy(current.fog)
    if (arriving) this.sky.fog.value.lerp(arriving.fog, blend)
    this.sky.haze.value = 0.21 + (current.work.dots ? 0.05 : 0) + (arriving ? arc * 0.08 : 0)
    this.sky.shadow.value = (1 - flatness) * 0.34
    const atmosphereUniforms = this.atmosphere.material.uniforms
    atmosphereUniforms.time.value = time
    atmosphereUniforms.accent.value.copy(current.accent)
    atmosphereUniforms.pigment.value.copy(current.ink)
    atmosphereUniforms.fog.value.copy(current.fog)
    if (arriving) {
      atmosphereUniforms.accent.value.lerp(arriving.accent, blend)
      atmosphereUniforms.pigment.value.lerp(arriving.ink, blend)
      atmosphereUniforms.fog.value.lerp(arriving.fog, blend)
    }
    atmosphereUniforms.style.value = arriving && blend >= 0.5 ? arriving.work.atmosphere || 0 : current.work.atmosphere || 0
    atmosphereUniforms.transition.value = arriving ? arc : 0
    atmosphereUniforms.pulse.value = pulse
    atmosphereUniforms.opacity.value = this.reducedMotion ? 0 : 0.105 + (arriving ? arc * 0.09 : 0) + pulse * 0.025
    const amount = immersion(this.zoom)
    for (const set of [current, arriving]) {
      if (!set) continue
      const u = set.shared
      if (set.orbital && (set === arriving || !arriving)) {
        const yaw = arriving ? 0 : this.angle.x
        const pitch = (set.world?.pitch ?? 0.448) + (arriving ? 0 : this.angle.y)
        u.uView.value.set(Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch))
      }
      u.uTime.value = time
      u.uPhase.value = progress
      u.uPulse.value = pulse
      u.uZoom.value = this.zoom
      const elevation = set.orbital ? u.uView.value.w : 0
      u.uSpace.value = Math.min(this.viewWidth / 702, this.viewHeight / 598)
      u.uFit.value = subjectFit(this.viewWidth, this.viewHeight, set, elevation, this.zoom)
      subjectFocus(u.uFocus.value, this.viewWidth, this.viewHeight, set, u.uFit.value, u.uView.value, amount)
      const departure = set === arriving ? 1 - blend : blend
      const extension = amount * (1 - THREE.MathUtils.smoothstep(departure, 0, 0.26))
      u.uExtension.value = extension
      for (const mesh of set.extensions) mesh.visible = extension > 0.01
      if (arriving) set.group.visible = visibleAt(this.family, progress, set === arriving)
    }
    const night=THREE.MathUtils.lerp(+!!current.work.night,+!!(arriving||current).work.night,blend)
    this.bloom.threshold=.96-.12*night
    this.bloom.strength = .16+.11*night+.10*pulse
    this.composer.render()
    this.dirty = false
  }
}
