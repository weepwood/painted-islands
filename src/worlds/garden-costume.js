import { clamp01, mix, tau, tint } from '../starry/terrain.js'

const { abs, ceil, cos, hypot, max, sin } = Math
const ink = [35,39,48], ribbon = [61,65,86], hair = [64,44,43]
const plum = [114,57,65], skin = [163,124,100], glove = [148,117,96]
const linen = [209,201,175], boot = [38,33,40], wood = [99,64,40]
const between = (a,b,t) => a.map((v,i) => v + (b[i]-v)*t)

// Hand and props refer to the same points, including across two local frames.
const handle = [-.137,.649,.116], ferrule = [.011,.984,.025]
const redHandle = [-.083,.608,.138], redTip = [-.035,1.012,.006]
const linked = [-.064,.282,-.087]
export const leash = [-.151,.458,-.079]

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
  const silk = red ? [157,65,46] : [39,43,50]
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
  const face = child ? [198,144,111] : male ? [145,105,89] : skin
  const fine = model.extent > 300 ? .65 : .88
  shape(rows([[-.05,0,0,-.024],[-.046,.014,.019,-.022],[-.036,.027,.026,-.011],
    [-.019,.037,.032,-.003],[0,.042,.035],[.017,.041,.034,.001],
    [.034,.039,.033,.003],[.049,.03,.027,.004],[.056,0,0]]),
  (v,c) => {
    const high = (v-y)/scale
    const temple = (male ? .22 : .07) - max(0,high)*13
    if (c > temple || high > .032) return tint(hair,.91+.21*c)
    return tint(face,.96-.31*clamp01((high+.001)/.031))
  },0,fine)
  const blob = (x,v,z,r,s,t,color) => oval(head(x,v,z),r*scale,s*scale,t*scale,color,fine)
  // A wedge continuous with the brow, tapering back into the cheek.
  shape(rows([[-.015,0,0,-.039],[-.011,.005,.007,-.043],
    [-.008,.006,.006,-.044],[.009,.002,.005,-.04]]),face,0,fine)
  for (const side of [-1,1]) {
    blob(.002,-.006,side*.033,.007,.011,.004,tint(face,.86))
    thread(head(-.039,.004,side*.013),head(-.033,.005,side*.022),.0035*scale,hair)
    if (model.extent > 150) {
      thread(head(-.042,-.021,0),head(-.039,-.022,side*.011),.0027*scale,plum)
      if (lady) blob(.001,-.019,side*.037,.004,.005,.004,linen)
    }
  }
  if (male) {
    blob(-.039,-.017,0,.007,.005,.021,hair)
    if (tall) blob(-.021,-.04,0,.021,.014,.025,hair)
  } else if (!child) {
    blob(.039,.008,0,.021,.027,.029,hair)
    blob(.044,-.014,0,.014,.014,.021,ink)
  }
  // Distinct flat silk hat, tilted flower bonnet and straw boater.
  const brim = tall ? .063 : lady ? .064 : .061
  const brimDepth = brim * (tall ? .91 : lady ? .76 : .86)
  const felt = tall || lady ? ink : child ? linen : [191,148,82]
  const band = tall ? ribbon : plum
  shape(rows([[.031,0,0],[.033,brim,brimDepth],[.04,brim,brimDepth],[.041,.045,.043]]),
    felt,0,.73,(p,v,c,b) => {
      p[1] += scale*(tall ? .003*b*b : .006*c)
      if (lady) p[0] -= .009*scale
    })
  const crown = tall ? .11 : lady ? .069 : .065
  shape(rows([[.034,.042,.04],[.053,.04,.039],[crown-.007,tall ? .043 : .039,tall ? .04 : .036],
    [crown,tall ? .043 : .031,tall ? .04 : .028],[crown,0,0]]),
  (v,c,b) => v < y+.054*scale ? band : tint(felt,1+.28*max(0,b)**8),0,.78)
  if (lady) {
    for (const side of [-1,1]) {
      blob(-.031,.054,.028*side,.018,.013,.012,plum)
      blob(-.019,.06,.036*side,.011,.012,.009,[187,91,51])
    }
    thread(head(.033,.049,.028),head(.057,.012,.032),.012,ribbon)
  }
}

export function arm(model, shoulder, elbow, hand, sleeve, cuff, palm, r = .032) {
  const { limb, oval } = model
  const wrist = between(elbow,hand,.84)
  // Round the sleeve cap into the bodice. The forearm is fullest just
  // below the crook, then narrows to a bound cuff and a turned palm.
  oval(shoulder,r,r,.94*r,sleeve)
  limb(shoulder,elbow,r,.75*r,sleeve)
  oval(elbow,.76*r,.77*r,.76*r,sleeve)
  const fold = between(elbow,hand,.25)
  limb(elbow,fold,.73*r,.76*r,cuff)
  limb(fold,wrist,.76*r,.46*r,cuff)
  limb(wrist,hand,.46*r,.41*r,palm)
  oval(hand,.54*r,.63*r,.43*r,palm,.82)
  if (model.extent > 150) {
    limb(between(elbow,hand,.79),wrist,.55*r,.54*r,mix(cuff,linen,.35))
    const thumb = between(wrist,hand,.58)
    thumb[1] += .37*r
    oval(thumb,.35*r,.29*r,.4*r,palm,.79)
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
    const x = -.021-.038*s, z = .032*s
    shoe(model,x,z)
    limb([x,.033,z],[x+.003,.224,z],.019,.023,ribbon,1.27)
    limb([x+.003,.224,z],[-.031,.438,z],.024,.031,ink,1.32)
  }
  shape([[.408,.034,.043,-.028],[.448,.042,.052,-.031],
    [.496,.044,.054,-.043],[.531,.041,.05,-.048]],ink,0,1.36)
  // The front panel falls straight. Fabric is gathered over a shelf at
  // the back, then drops under its own weight to a heavier bound edge.
  const silk = [51,55,74]
  shape([[.039,.112,.092,.014],[.032,.128,.103,.015],[.044,.129,.103,.015],
    [.088,.126,.099,.014],[.241,.118,.091,.011],[.36,.112,.086,.012],
    [.413,.114,.087,.015],[.452,.116,.088,.016],[.476,.112,.085,.013],
    [.493,.101,.08,.002],[.506,.077,.071,-.019],[.517,.053,.061,-.039],[.535,.043,.051,-.047]],
  (y,c,b,a) => {
    const phase = 12*a+1.6*y+.6*sin(3*a)
    const gather = cos(phase)*model.sideLight(b,0,-c)
    const hem = y < .04 ? .59 : y < .051 ? .84 : 1
    return tint(silk,hem*(1.01-.13*c+.045*b+.13*gather+.047*sin(phase)-.26*clamp01((y-.41)/.1)))
  },0,.93,(p,y,c,b,a) => {
    const fold = (.003+.004*clamp01((.43-y)/.4))*sin(12*a+1.6*y+.6*sin(3*a))
    p[0] += c*fold
    p[2] += b*fold
    p[1] += (.0035*sin(6*a)-.009*c)*clamp01((.16-y)/.12)
  })
  // Tailored basque, jacket seams and the dark waistband above the bustle.
  shape([[.51,.055,.063,-.04],[.529,.047,.056,-.045],[.554,.041,.049,-.049],
    [.598,.048,.057,-.05],[.642,.06,.069,-.055],[.668,.062,.074,-.056],
    [.695,.055,.079,-.051],[.711,.048,.071,-.05],[.721,.039,.055,-.051],[.734,.03,.033,-.055]],
  (y,c,b,a) => y<.54 ? ink : tint([35,39,45],1.03+.085*cos(8*a)-.07*c),0,.84)
  for (const s of [-1,1]) {
    thread([-.021,.712,.055*s],[-.026,.54,.045*s],.004,ribbon)
    thread([-.027,.54,.045*s],[.066,.487,.05*s],.006,ink)
  }
  // A narrow velvet border follows the draped jacket tails on the shelf.
  const border = a => [.006+.106*cos(a),.488-.012*sin(a)**2,.084*sin(a)]
  for (let i=0; i<24; i++) {
    const a = (i-12)*tau/48
    thread(border(a),border(a+tau/48),.006,ink)
  }
  collar(model,-.056,.733,[140,133,126])
  portrait(model,-.064,.807,1.105,'lady')
  arm(model,[-.051,.694,-.065],[-.052,.548,-.09],leash,ink,[67,57,64],glove)
  arm(model,[-.051,.694,.065],[-.013,.551,.091],handle,[43,44,55],[88,68,69],glove,.033)
  shade(model,handle,ferrule,.135,.058)
}

function gentleman(model, coat) {
  const { shape, limb, thread } = model
  for (const s of [-1,1]) {
    const foot = .037*s, z = .045*s
    const knee = [foot*.68-.026,.238,z]
    shoe(model,foot,z,1.08)
    limb([.01,.463,z],knee,.046,.035,ribbon)
    limb(knee,[foot,.038,z],.037,.027,[57,57,68])
    limb([foot,.067,z],[foot,.041,z],.029,.031,ink)
  }
  shape([[.33,.072,.084,.022],[.35,.08,.088,.02],[.486,.079,.084,.012],
    [.582,.062,.073,.006],[.66,.064,.08,-.002],[.714,.072,.089,-.008],
    [.763,.064,.096,-.005],[.784,.053,.077,-.005],[.804,.03,.036,-.009]],
  (y,c,b) => {
    if (c<-.9 && y>.718) return abs(b)<.12 ? plum : linen
    if (c<-.72 && y>.618+.12*abs(b)) return tint(coat,.71)
    return c>.975 && y<.49 ? ink : coat
  },0,.96,(p,y,c) => { p[1] += .035*(1-c)*clamp01((.48-y)/.14) })
  // A vent separates the tails. A narrow pocket flap sits below each elbow.
  thread([.103,.34,0],[.092,.49,0],.006,ink)
  for (const s of [-1,1]) thread([-.033,.529,.066*s],[.036,.513,.081*s],.009,ribbon)
  const cane = [-.12,.491,.102]
  arm(model,[-.005,.761,.076],[-.024,.612,.093],cane,coat,coat,glove,.036)
  arm(model,[-.005,.761,-.076],[-.046,.632,-.102],[-.136,.594,-.072],coat,coat,skin,.035)
  thread([-.146,.001,.1],cane,.008,wood)
  thread([-.14,.494,.102],[-.097,.494,.102],.012,glove)
  for (const s of [-1,1]) thread([-.051,.773,.063*s],[-.074,.68,0],.009,ribbon)
  for (let i=0; i<4; i++) model.oval([-.067,.65-i*.043,.01],.006,.006,.006,ink,.74)
  collar(model,-.012,.804,linen)
  portrait(model,-.021,.879,1.12,'tall')
  thread([-.067,.854,0],[-.116,.843,0],.005,wood)
}

function sunlight(model,site,partner) {
  const { shape, limb, thread } = model
  const child = site.pose === 'child', fishing = site.pose === 'angler'
  const bodice = child ? linen : fishing ? [112,52,46] : [119,67,57]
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
  const size = child ? 1.75 : fishing ? 1.19 : 1.09
  if (child) limb([0,.716,0],[0,.819,0],.038,.041,skin)
  portrait(model,lean-.012,head,size,child ? 'child' : 'bonnet')
  if (fishing) {
    const grip = [-.21,.6,.012], tip = [-.65,1.16,0]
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
    arm(model,[0,.68,.078],[-.045,.727,.141],hand,linen,skin,skin,.043)
    arm(model,[0,.68,-.078],[-.023,.52,-.141],[-.045,.379,-.15],linen,skin,skin,.043)
  } else {
    arm(model,[0,.657,-.066],[-.014,.47,-.113],linked,bodice,site.color,skin)
    arm(model,[0,.657,.066],[-.041,.528,.117],redHandle,bodice,site.color,skin)
    shade(model,redHandle,redTip,.165,.076,true)
  }
}

export function dressParty(model, site, partner) {
  if (site.pose === 'parasol') promenade(model)
  else if (site.pose === 'gentleman') gentleman(model,site.color)
  else sunlight(model,site,partner)
}
