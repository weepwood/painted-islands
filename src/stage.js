import { visibleAt } from './motion/timeline.js'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { brushVertex, brushFragment, skyVertex, skyFragment } from './shaders.js'
import { works, layers, clamp, sample } from './paint.js'
import { fieldTransform, subjectFit } from './framing.js'

const tint = (w) => (w.night ? new THREE.Vector3(0.068, 0.146, 0.277) : new THREE.Vector3(0.103, 0.185, 0.26))
const uniform = (value) => ({ value })
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export class Stage {
  constructor(host) {
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-400, 400, 400, -400, 0.1, 3500)
    this.camera.position.z = 1600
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
    this.backdrop()
    this.root = new THREE.Group()
    this.scene.add(this.root)
    this.cache = new Map()
    this.samples = matchMedia('(pointer:coarse)').matches ? 540 : 724
    this.aim = new THREE.Vector2()
    this.angle = new THREE.Vector2()
    this.pan = new THREE.Vector2()
    this.targetPan = new THREE.Vector2()
    this._fieldTransform = new THREE.Vector4()
    this._nextTransform = new THREE.Vector4()
    this.zoom = 1
    this.targetZoom = 1
    this.turning = false
    this.resize()
  }
  backdrop() {
    this.sky = {
      aspect: uniform(new THREE.Vector2()),
      hue: uniform(tint(works[0])),
      shadow: uniform(1),
      field: uniform(null),
      nextField: uniform(null),
      fieldTransform: uniform(new THREE.Vector4(1, 1, 0, 0)),
      nextTransform: uniform(new THREE.Vector4(1, 1, 0, 0)),
      fieldMix: uniform(0),
      fieldReady: uniform(0),
      nextReady: uniform(0),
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
        uniforms: { time: uniform(0), dpr: uniform(1) },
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
        void main(){gl_FragColor=vec4(.97,.85,.59,brightness*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.dust.renderOrder = -10
    this.scene.add(this.dust)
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
    camera.updateProjectionMatrix()
    this.sky.aspect.value.set((w * unit ** -1) / 800, (h * unit ** -1) / 800)
    this.dust.material.uniforms.dpr.value = dpr
    this.unit = unit
    const portrait = (w < 690 && w < h) || h > w * 1.12
    const safeHeight = portrait
      ? Math.min(h * 0.7, h - 293)
      : Math.max(h * 0.63, Math.min(h * 0.754, h - 196))
    this.flatHeight = portrait
      ? Math.max(90, safeHeight) / unit
      : Math.max(h * 0.46, Math.min(h * 0.64, h - 293)) / unit
    // Controls are a floating layer. Keep the composition centred and let the
    // full viewport determine the subject fit on every aspect ratio.
    this.viewWidth = w / unit
    this.viewHeight = h / unit
    this.lift = 0
    this.maxWidth = this.viewWidth
    this.maxHeight = this.viewHeight
    this.flatHeight = this.viewHeight
    this.frameLift = 0
    this.limitPan()
    this.dirty = true
  }
  async prepare(work, flat) {
    const key = work.id + '-' + flat
    if (this.cache.has(key)) return this.cache.get(key)
    const result = await sample(work, flat, this.samples)
    const group = new THREE.Group()
    group.name = work.title
    const shared = {
      uPhase: uniform(0),
      uTime: uniform(0),
      uPulse: uniform(0),
      uZoom: uniform(1),
      uFit: uniform(1),
      uSpace: uniform(1),
      uFamily: uniform(0),
      uWork: uniform(works.indexOf(work)),
      uRole: uniform(-1),
      uDotted: uniform(work.dots ? 1 : 0),
      uView: uniform(new THREE.Vector4(1, 0, 1, 0)),
    }
    for (const piece of result.pieces) {
      const material = new THREE.ShaderMaterial({
        defines: result.orbital ? { ORBITAL: 1 } : {},
        uniforms: { ...shared, uPiece: uniform(piece.id) },
        vertexShader: brushVertex,
        fragmentShader: brushFragment,
        transparent: true,
        depthTest: true,
        depthWrite: piece.id !== 11 && piece.id !== 13,
        toneMapped: false,
      })
      const mesh = new THREE.Mesh(piece.geometry, material)
      mesh.frustumCulled = false
      mesh.name = layers[piece.id]
      mesh.renderOrder = piece.id
      group.add(mesh)
    }
    const fieldTexture = new THREE.DataTexture(result.field.rgba, result.field.w, result.field.h, THREE.RGBAFormat)
    fieldTexture.minFilter = THREE.LinearFilter
    fieldTexture.magFilter = THREE.LinearFilter
    fieldTexture.generateMipmaps = false
    fieldTexture.flipY = true
    fieldTexture.needsUpdate = true
    const set = {
      ...result,
      framed: flat || !!work.url,
      group,
      shared,
      tint: tint(work),
      fieldTexture,
      key,
    }
    this.cache.set(key, set)
    return set
  }
  releaseUnused() {
    for (const [key, set] of this.cache) {
      if (this.cache.size <= 2) break
      if (set.group.parent) continue
      set.group.children.forEach((mesh) => {
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
      set.fieldTexture?.dispose()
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
    this.sky.field.value = set.fieldTexture
    this.sky.nextField.value = null
    this.sky.fieldMix.value = 0
    this.sky.fieldReady.value = 1
    this.sky.nextReady.value = 0
    this.releaseUnused()
  }
  transition(target, family) {
    this.root.add(target.group)
    target.group.visible = true
    this.arriving = target
    this.family = family
    this.current.shared.uRole.value = 0
    target.shared.uRole.value = 1
    this.sky.nextField.value = target.fieldTexture
    this.sky.nextReady.value = 1
    this.sky.fieldMix.value = 0
    this.current.shared.uFamily.value = target.shared.uFamily.value = family
    // Preserve the departure angle if a transition starts at the back.
    // The new painting has its own independent orientation.
    if (this.current.orbital) this.angle.set(0, 0)
    this.reset()
  }
  reset() {
    this.turning = false
    this.targetZoom = 1
    if (this.current?.orbital) this.angle.x = wrapAngle(this.angle.x)
    this.aim.set(0, 0)
    this.targetPan.set(0, 0)
  }
  limitPan() {
    const extra = Math.max(0, this.targetZoom - 1) / 2
    const x = this.maxWidth * extra,
      y = this.maxHeight * extra
    this.targetPan.x = clamp(this.targetPan.x, -x, x)
    this.targetPan.y = clamp(this.targetPan.y, -y, y)
  }
  zoomAt(ratio, clientX, clientY) {
    const next = clamp(this.targetZoom * ratio, 0.73, 2.45)
    const offset = new THREE.Vector2(
      (clientX - innerWidth / 2) / this.unit,
      (innerHeight / 2 - clientY - this.lift - (this.current.framed ? this.frameLift : 0)) / this.unit,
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
    this.turning = false
    this.aim.x += delta
    this.dirty = true
  }
  drag(dx, dy, rotate = false) {
    if (this.targetZoom > 1.02 && !(this.canOrbit && rotate)) {
      this.targetPan.x += dx / this.unit
      this.targetPan.y -= dy / this.unit
      this.limitPan()
    } else if (this.canOrbit) {
      this.turn((dx * 3.85) / Math.min(this.viewportWidth, 950))
      this.aim.y = clamp(this.aim.y + dy * 0.0035, -0.63, 0.58)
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
    const blend = arriving ? progress : 0
    const arc = Math.sin(Math.PI * blend)
    const damping = 1 - Math.exp(-dt * (this.canOrbit ? 12 : 7.8))
    this.angle.lerp(this.aim, damping)
    this.pan.lerp(this.targetPan, damping)
    this.zoom += (this.targetZoom - this.zoom) * damping
    const flatness = THREE.MathUtils.lerp(+current.flat, +(arriving?.flat ?? current.flat), blend)
    const framed = THREE.MathUtils.lerp(+current.framed, +(arriving?.framed ?? current.framed), blend)
    const drift = 1 - flatness
    const driftWeight = current.orbital?Math.min(1,blend*5):arriving?.orbital?Math.min(1,(1-blend)*5):1
    root.rotation.y = this.canOrbit
      ? 0
      : this.angle.x + driftWeight * drift * (0.038 * Math.sin(time * 0.265) + arc * 0.086)
    root.rotation.x = this.canOrbit ? 0 : this.angle.y + driftWeight * drift * (0.018 * Math.sin(time * 0.36) - arc * 0.045)
    root.position.y = this.pan.y
    root.position.x = this.pan.x
    const breathe = 1 + drift * 0.018 * Math.sin(time * 0.41)
    root.scale.setScalar(this.zoom * breathe * (1 - arc * (this.family === 0 ? 0.095 : 0.066)))
    this.dust.material.uniforms.time.value = time
    this.sky.hue.value.copy(current.tint)
    if (arriving) this.sky.hue.value.lerp(arriving.tint, blend)
    this.sky.shadow.value = (1 - flatness) * 0.34
    this.sky.fieldMix.value = arriving ? blend : 0
    for (const set of [current, arriving]) {
      if (!set) continue
      const u = set.shared
      if (set.orbital && (set === arriving || !arriving)) {
        const yaw = arriving ? 0 : this.angle.x
        const pitch = 0.448 + (arriving ? 0 : this.angle.y)
        u.uView.value.set(Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch))
      }
      u.uTime.value = time
      u.uPhase.value = progress
      u.uPulse.value = pulse
      u.uZoom.value = this.zoom
      const elevation = set.orbital ? u.uView.value.w : 0
      u.uSpace.value = Math.min(this.viewWidth / 702, this.viewHeight / 598)
      u.uFit.value = subjectFit(this.viewWidth, this.viewHeight, set, elevation)
      const transform = fieldTransform(
        set === current ? this._fieldTransform : this._nextTransform,
        this.viewWidth,
        this.viewHeight,
        set,
        u.uFit.value,
        this.zoom,
        this.pan,
      )
      if (set === current) this.sky.fieldTransform.value.copy(transform)
      else this.sky.nextTransform.value.copy(transform)
      if (arriving) set.group.visible = visibleAt(this.family, progress, set === arriving)
    }
    const night=THREE.MathUtils.lerp(+!!current.work.night,+!!(arriving||current).work.night,blend)
    this.bloom.threshold=.96-.12*night
    this.bloom.strength = .16+.11*night+.10*pulse
    this.composer.render()
    this.dirty = false
  }
}
