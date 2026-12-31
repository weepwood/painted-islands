import { clamp01, mix, tau, tint } from '../starry/terrain.js'

const { abs, ceil, cos, hypot, max, sin } = Math
const ink = [35,39,48], ribbon = [61,65,86], hair = [64,44,43]
const plum = [114,57,65], skin = [170,118,87], glove = [170,141,110]
const linen = [209,201,175], boot = [38,33,40], wood = [99,64,40]
const between = (a,b,t) => a.map((v,i) => v + (b[i]-v)*t)

// Hand and props refer to the same points, including across two local frames.
const handle = [-.143,.658,.118], ferrule = [.057,1.022,.044]
const redHandle = [-.096,.609,.152], redTip = [-.039,1.032,.011]
const linked = [-.116,.352,-.071]
export const leash = [-.16,.467,-.09]

// The pole is the axis of the canopy. Two perpendicular unit vectors give
// every rib the same reach, even when the pole leans in both directions.
export function parasol(grip, tip, radius, drop, panels) {
  const delta = tip.map((v,i) => v-grip[i])
  const length = hypot(...delta)
  const axis = delta.map(v => v/length)
  const [x,y,z] = axis, d = hypot(x,y)
  const east = [y/d,-x/d,0], south = [-x*z/d,-y*z/d,d]
  function cloth(t,a) {
    const seam = 1-cos(panels*a)
    const r = radius*t*(1-.014*t*seam)
    const sag = drop*(.16*t+.84*t*t+.033*seam*t)
    return tip.map((v,i) => v-axis[i]*sag + r*(east[i]*cos(a)+south[i]*sin(a)))
  }
  return { axis, east, south, cloth }
}

export function shade(model, grip, tip, radius, drop, red = false) {
  const { thread, dot, sideLight, grain, h } = model
  const panels = red ? 8 : 10
  const { axis, east, south, cloth } = parasol(grip,tip,radius,drop,panels)
  const silk = red ? [165,67,39] : [43,49,61]
  const edge = tint(silk,.71), rib = mix(silk,linen,red ? .32 : .22)
  const step = grain * (red ? .93 : .84)
  const rows = ceil(1.08*h*hypot(radius,drop)/step)
  for (let i=0; i<=rows; i++) {
    const t = i/rows
    const count = max(1,ceil(tau*h*radius*t/step))
    for (let j=0; j<count; j++) {
      const a = tau*(j+.38*(i%2))/count
      const radial = east.map((v,k) => v*cos(a)+south[k]*sin(a))
      const slope = drop*(.16+1.68*t)/radius
      const normal = axis.map((v,k) => (v+slope*radial[k])/hypot(1,slope))
      const light = .86+.35*sideLight(...normal)+.094*sin(panels*a)+.055*cos(panels*a)
      dot(cloth(t,a),silk,radial,step,light)
    }
  }
  // A runner and short stays under an open canopy. End the shaft below
  // the palm with a turned knob and above the cloth with a metal tip.
  const bottom = between(grip,tip,-.079)
  thread(bottom,between(grip,tip,1.033),.0065,wood)
  model.oval(bottom,.009,.011,.009,wood,.68)
  for (let i=0; i<panels; i++) {
    const a = tau*i/panels
    const curve = t => cloth(t,a)
    thread(between(grip,tip,.78),curve(.62),.0028,wood)
    for (let j=0; j<8; j++) thread(curve(j/8),curve((j+1)/8),.0037,rib)
    const rim = j => cloth(1,a+j*tau/(6*panels))
    for (let j=0; j<6; j++) thread(rim(j),rim(j+1),.006,edge)
  }
}

// Rows through chin, jaw, cheekbones, temples and hairline. Keep the
// nose, brows and lips on the face in profile and from the opposite bank.
export function portrait(model, u, y, scale, style) {
  const { shape, oval, thread } = model
  const head = (a,b,c=0) => [u+a*scale,y+b*scale,c*scale]
  const rows = profile => profile.map(([v,r,s,x=0]) => [y+v*scale,r*scale,s*scale,u+x*scale])
  const tall = style === 'tall', child = style === 'child', lady = style === 'lady'
  const male = tall || style === 'straw'
  const face = child ? [198,144,111] : male ? [151,96,72] : skin
  const fine = model.h > 300 ? .58 : .82
  shape(rows([[-.05,0,0,-.024],[-.045,.017,.019,-.02],[-.031,.032,.031,-.008],
    [-.009,.041,.036],[.013,.042,.036],[.034,.04,.034,.002],[.049,.031,.028,.004],[.056,0,0]]),
  (v,c) => {
    const high = (v-y)/scale
    if (c > (male ? .12 : -.05)-max(0,high)*15 || high > .032) return hair
    return tint(face,.97-.29*clamp01((high+.002)/.032))
  },0,fine)
  const blob = (x,v,z,r,s,t,color) => oval(head(x,v,z),r*scale,s*scale,t*scale,color,fine)
  blob(-.041,-.006,0,.008,.009,.008,face)
  for (const side of [-1,1]) {
    blob(.004,-.007,side*.035,.008,.012,.004,face)
    thread(head(-.041,.007,side*.012),head(-.036,.007,side*.023),.004*scale,ink)
    if (model.h > 150) {
      thread(head(-.041,.014,side*.011),head(-.033,.015,side*.025),.003*scale,hair)
      thread(head(-.041,-.022,0),head(-.038,-.021,side*.011),.003*scale,plum)
      if (lady) blob(.001,-.019,side*.037,.004,.005,.004,linen)
    }
  }
  if (male) {
    blob(-.04,-.017,0,.009,.006,.025,hair)
    if (tall) blob(-.021,-.04,0,.021,.014,.025,hair)
  } else if (!child) {
    blob(.04,.009,0,.024,.027,.032,hair)
    blob(.049,-.007,0,.016,.016,.022,ink)
  }
  // Distinct flat silk hat, tilted flower bonnet and straw boater.
  const brim = tall ? .069 : lady ? .071 : .064
  const brimDepth = brim * (tall ? .92 : lady ? .77 : .86)
  const felt = tall || lady ? ink : child ? linen : [191,148,82]
  const band = tall ? ribbon : plum
  shape(rows([[.031,0,0],[.033,brim,brimDepth],[.04,brim,brimDepth],[.041,.045,.043]]),
    felt,0,.73,(p,v,c,b) => {
      p[1] += scale*(tall ? .004*b*b : .01*c)
      if (lady) p[0] -= .009*scale
    })
  const crown = tall ? .116 : lady ? .076 : .069
  shape(rows([[.034,.045,.042],[.053,.044,.041],[crown-.007,tall ? .047 : .041,tall ? .044 : .038],
    [crown,tall ? .046 : .034,tall ? .043 : .029],[crown,0,0]]),
  (v,c,b) => v < y+.054*scale ? band : tint(felt,1+.28*max(0,b)**8),0,.78)
  if (lady) {
    for (const side of [-1,1]) {
      blob(-.022,.06,.036*side,.02,.014,.011,plum)
      blob(-.009,.064,.043*side,.011,.012,.008,[161,76,51])
    }
    thread(head(.033,.049,.028),head(.057,.012,.032),.012,ribbon)
  }
}

export function arm(model, shoulder, elbow, hand, sleeve, cuff, palm, r = .032) {
  const { limb, oval } = model
  const wrist = between(elbow,hand,.85)
  oval(shoulder,r,r,r,sleeve)
  limb(shoulder,elbow,r,.78*r,sleeve)
  oval(elbow,.8*r,.8*r,.8*r,sleeve)
  limb(elbow,wrist,.78*r,.52*r,cuff)
  limb(wrist,hand,.53*r,.43*r,palm)
  oval(hand,.6*r,.71*r,.49*r,palm,.76)
  if (model.h > 150) {
    limb(between(elbow,hand,.8),wrist,.61*r,.6*r,mix(cuff,linen,.43))
    oval([hand[0]-.38*r,hand[1]+.24*r,hand[2]],.33*r,.35*r,.45*r,palm,.72)
  }
}

function shoe(model, x, z, size = 1) {
  // A heel under the ankle, a low toe and a flat sole on the slope.
  model.shape([[0,.048,.02,-.019],[.008,.053,.022,-.021],[.017,.05,.022,-.019],
    [.028,.029,.02,-.004],[.047,.022,.019,0],[.048,0,0,0]]
    .map(([y,r,s,u]) => [y*size,r*size,s*size,x+u*size,z]),
  y => y < .009*size ? ink : boot,0,.82)
}

function collar(model,x,y,color) {
  model.limb([x,y-.022,0],[x,y+.045,0],.027,.024,skin)
  model.shape([[y-.011,.038,.037,x],[y+.005,.036,.035,x],[y+.018,.03,.03,x],
    [y+.018,.025,.024,x]],color,0,.76)
}

function promenade(model) {
  const { shape, limb, thread } = model
  for (const s of [-1,1]) {
    const x = -.013-.028*s, z = .031*s
    shoe(model,x,z)
    limb([x,.033,z],[x+.003,.224,z],.019,.023,ribbon,1.27)
    limb([x+.003,.224,z],[-.031,.438,z],.024,.031,ink,1.32)
  }
  shape([[.408,.034,.043,-.028],[.448,.042,.052,-.031],
    [.496,.044,.054,-.043],[.531,.041,.05,-.048]],ink,0,1.36)
  // The front panel falls straight. Fabric is gathered over a shelf at
  // the back, then drops under its own weight to a heavier bound edge.
  const silk = [56,67,96]
  shape([[.034,.113,.093,.013],[.027,.128,.101,.014],[.044,.128,.101,.014],
    [.083,.126,.099,.014],[.238,.121,.093,.015],[.355,.12,.089,.016],
    [.413,.118,.09,.014],[.461,.115,.088,.013],[.488,.103,.082,.007],
    [.507,.08,.073,-.012],[.516,.057,.062,-.032],[.535,.042,.05,-.048]],
  (y,c,b,a) => {
    const phase = 12*a+1.6*y+.6*sin(3*a)
    const gather = cos(phase)*model.sideLight(b,0,-c)
    const hem = y < .04 ? .59 : y < .051 ? .84 : 1
    return tint(silk,hem*(1.03-.18*c+.07*b+.24*gather+.074*sin(phase)-.26*clamp01((y-.41)/.1)))
  },0,.93,(p,y,c,b,a) => {
    const fold = (.003+.004*clamp01((.43-y)/.4))*sin(12*a+1.6*y+.6*sin(3*a))
    p[0] += c*fold
    p[2] += b*fold
    p[1] += (.005*sin(6*a)-.009*c)*clamp01((.16-y)/.12)
  })
  // Tailored basque, jacket seams and the dark waistband above the bustle.
  shape([[.51,.055,.063,-.04],[.529,.047,.056,-.045],[.554,.041,.049,-.049],
    [.598,.047,.057,-.051],[.646,.059,.071,-.057],[.678,.061,.076,-.058],
    [.712,.053,.079,-.052],[.731,.044,.07,-.051],[.749,.03,.036,-.055]],
  (y,c,b,a) => y<.54 ? ink : tint([45,49,58],1.03+.085*cos(8*a)-.07*c),0,.84)
  for (const s of [-1,1]) {
    thread([-.023,.725,.06*s],[-.027,.54,.045*s],.004,ribbon)
    thread([-.027,.54,.045*s],[.066,.487,.05*s],.006,ink)
  }
  // A narrow velvet border follows the draped jacket tails on the shelf.
  const border = a => [.009+.105*cos(a),.488-.012*sin(a)**2,.084*sin(a)]
  for (let i=0; i<24; i++) {
    const a = (i-12)*tau/48
    thread(border(a),border(a+tau/48),.006,ink)
  }
  collar(model,-.057,.749,[163,155,144])
  portrait(model,-.064,.808,1,'lady')
  arm(model,[-.053,.711,-.063],[-.055,.566,-.086],leash,ink,[83,67,69],glove)
  arm(model,[-.053,.711,.065],[-.012,.567,.094],handle,[51,51,63],[113,78,71],glove,.034)
  shade(model,handle,ferrule,.134,.088)
}

function gentleman(model, coat) {
  const { shape, limb, thread } = model
  for (const s of [-1,1]) {
    const foot = .049*s, z = .045*s
    const knee = [foot*.68-.026,.238,z]
    shoe(model,foot,z,1.08)
    limb([.01,.463,z],knee,.046,.035,ribbon)
    limb(knee,[foot,.038,z],.037,.027,[57,57,68])
    limb([foot,.067,z],[foot,.041,z],.029,.031,ink)
  }
  shape([[.33,.072,.084,.022],[.35,.08,.088,.02],[.486,.079,.084,.012],
    [.582,.062,.073,.006],[.66,.064,.08,-.002],[.735,.071,.09,-.008],
    [.791,.057,.095,-.004],[.817,.032,.044,-.008]],
  (y,c,b) => {
    if (c<-.9 && y>.718) return abs(b)<.12 ? plum : linen
    if (c<-.72 && y>.618+.12*abs(b)) return tint(coat,.71)
    return c>.975 && y<.49 ? ink : coat
  },0,.96,(p,y,c) => { p[1] += .035*(1-c)*clamp01((.48-y)/.14) })
  // A vent separates the tails. A narrow pocket flap sits below each elbow.
  thread([.103,.34,0],[.092,.49,0],.006,ink)
  for (const s of [-1,1]) thread([-.033,.529,.066*s],[.036,.513,.081*s],.009,ribbon)
  const cane = [-.12,.491,.102]
  arm(model,[-.005,.778,.076],[-.024,.612,.093],cane,coat,coat,glove,.036)
  arm(model,[-.005,.778,-.076],[-.046,.632,-.102],[-.136,.594,-.072],coat,coat,skin,.035)
  thread([-.146,.001,.1],cane,.008,wood)
  thread([-.14,.494,.102],[-.097,.494,.102],.012,glove)
  for (const s of [-1,1]) thread([-.054,.786,.063*s],[-.074,.68,0],.009,ribbon)
  for (let i=0; i<4; i++) model.oval([-.067,.65-i*.043,.01],.006,.006,.006,ink,.74)
  collar(model,-.012,.817,linen)
  portrait(model,-.022,.881,1,'tall')
  thread([-.062,.859,0],[-.112,.845,0],.005,wood)
}

function sunlight(model,site,partner) {
  const { shape, limb, thread } = model
  const child = site.pose === 'child', fishing = site.pose === 'angler'
  const bodice = child ? linen : fishing ? [112,52,46] : [145,62,48]
  const hem = child ? .207 : .041
  const waist = child ? .54 : fishing ? .551 : .456
  const shoulder = child ? .687 : fishing ? .805 : .661
  const lean = fishing ? -.044 : 0
  for (const s of [-1,1]) {
    const x = s*(child ? .067 : .041), z = s*(child ? .056 : .037)
    shoe(model,x,z,child ? 1.18 : 1)
    limb([x,.04,z],[x-.012,.264,z],.022,.028,child ? linen : ink)
    limb([x-.012,.264,z],[0,waist,z],.029,.036,ribbon,1.24)
  }
  const width = child ? .127 : fishing ? .108 : .092
  shape([[hem,.119,width,.018],[hem+.029,.117,width,.016],
    [waist-.117,.088,width*.82,.01],[waist-.048,.075,.074],[waist,.052,.055]],
  y => y<hem+.017 ? mix(site.color,linen,.36) : site.color,12)
  shape([[waist-.012,.057,.063],[waist+.016,.051,.059],
    [shoulder-.063,.063,.082,lean],[shoulder,.054,.085,lean],[shoulder+.032,.029,.034,lean]],
  y => y < waist+.024 ? (child ? [181,128,90] : plum) : bodice,7)
  collar(model,lean,shoulder+.032,linen)
  const head = shoulder+(child ? .158 : .108)
  const size = child ? 1.86 : fishing ? 1.23 : 1.03
  if (child) limb([0,.716,0],[0,.819,0],.038,.041,skin)
  portrait(model,lean-.012,head,size,child ? 'child' : 'bonnet')
  if (fishing) {
    const grip = [-.21,.6,.012], tip = [-.438,1.16,0]
    const front = between(grip,tip,.113)
    front[1] += .064*.113/.57
    arm(model,[-.041,.798,-.067],[-.157,.677,-.097],front,bodice,site.color,skin)
    arm(model,[-.041,.798,.067],[-.064,.625,.096],grip,bodice,site.color,skin)
    const bend = between(grip,tip,.57)
    bend[1] += .064
    thread(between(grip,tip,-.097),bend,.011,wood)
    thread(bend,tip,.007,wood)
    const float = [tip[0],.002,tip[2]]
    thread(tip,float,.003,[153,155,136])
    model.oval(float,.011,.008,.011,bodice,.72)
  } else if (child) {
    const hand = model.local(partner('sunshade').position(linked))
    arm(model,[0,.68,.078],[-.044,.73,.152],hand,linen,skin,skin,.043)
    arm(model,[0,.68,-.078],[-.023,.52,-.141],[-.045,.379,-.15],linen,skin,skin,.043)
  } else {
    arm(model,[0,.657,-.066],[-.037,.506,-.11],linked,bodice,site.color,skin)
    arm(model,[0,.657,.066],[-.041,.528,.117],redHandle,bodice,site.color,skin)
    shade(model,redHandle,redTip,.18,.084,true)
  }
}

export function dressParty(model, site, partner) {
  if (site.pose === 'parasol') promenade(model)
  else if (site.pose === 'gentleman') gentleman(model,site.color)
  else sunlight(model,site,partner)
}
