import { mix, tau, tint } from '../starry/terrain.js'
import { leash } from './garden-costume.js'

const { sin, cos, ceil, hypot, max } = Math
const dark = [27,24,29], leather = [126,76,43]

// Sections perpendicular to the spine's horizontal projection. Separate
// the line of the back from the sternum, tucked abdomen and haunches.
// Each station gives length, top, underside and half breadth.
function body({ grain, h, dot, sideLight }, stations, coat) {
  const step = grain * 1.06
  for (let i=1; i<stations.length; i++) {
    const [x,a,b,w] = stations[i-1], [X,A,B,W] = stations[i]
    const n = ceil(h*hypot(X-x, max(Math.abs(A-a),Math.abs(B-b)), W-w)/step)
    for (let j=i===1 ? 0 : 1; j<=n; j++) {
      const t = j/n, top = a+(A-a)*t, base = b+(B-b)*t
      const ry = (top-base)/2, rz = w+(W-w)*t
      const count = max(1,ceil(tau*h*hypot(ry,rz)*Math.SQRT1_2/step))
      for (let k=0; k<count; k++) {
        const angle = tau*(k+.382*j)/count
        const c = cos(angle), s = sin(angle)
        const p = [x+(X-x)*t,base+ry*(1+c),rz*s]
        const axis = [X-x, ((1+c)*(A-a)+(1-c)*(B-b))/2, (W-w)*s]
        const slope = -(axis[1]*c + axis[2]*s)
        const light = sideLight(slope,axis[0]*c,axis[0]*s)/hypot(slope,axis[0])
        const hair = mix(coat,[80,88,108],.18*max(0,c)**3)
        dot(p,hair,axis,step,.94+.32*light)
      }
    }
  }
}

function paw({shape}, [x,,z], coat, size=1) {
  shape([[0,.053,.031,-.022],[.021,.066,.036,-.023],[.043,.054,.035,-.017],
    [.067,.032,.026,0],[.076,0,0,0]].map(([y,r,s,u])=>[y*size,r*size,s*size,x+u*size,z]),
  y=>y<.014 ? dark : coat,0,.92)
}

function tail(model, curve, width, color) {
  // A tapered sweep, with the tangent continuous across the bend.
  const radius = t => width*(1-.71*t)
  let a = curve(0)
  for (let i=1; i<=12; i++) {
    const b = curve(i/12)
    model.limb(a,b,radius((i-1)/12),radius(i/12),color,.85)
    a = b
  }
}

function dog(model, coat, down) {
  const { limb, oval, shape } = model
  body(model,down ? [
    [-.283,.525,.525,0],[-.252,.631,.389,.085],[-.179,.697,.359,.13],
    [-.082,.746,.396,.132],[.052,.792,.492,.102],[.139,.818,.49,.106],
    [.227,.826,.447,.128],[.295,.77,.493,.105],[.336,.633,.633,0],
  ] : [
    [-.32,.57,.57,0],[-.27,.685,.405,.109],[-.185,.714,.361,.153],
    [-.069,.693,.386,.145],[.085,.655,.441,.108],[.217,.668,.389,.134],
    [.305,.609,.42,.09],[.338,.528,.528,0],
  ],coat)

  for (const s of [-1,1]) {
    // Shoulder, elbow, carpus and short pastern. Stagger the load
    // between a braced foreleg and the opposite hind foot.
    const shoulder = [-.17,.507,s*.086]
    const elbow = [-.108+.023*s,.34,.095*s]
    const wrist = [-.111+.017*s,.111,.105*s]
    const front = [wrist[0]-.006,.042,wrist[2]]
    oval(shoulder,.089,.131,.054,coat)
    limb(shoulder,elbow,.069,.041,coat)
    limb(elbow,wrist,.037,.024,coat,.83)
    limb(wrist,front,.026,.024,coat,.83)
    paw(model,front,coat)
    const hip = [.218,down ? .60 : .519,.077*s]
    const knee = [.158-.013*s,.389,.091*s]
    const hock = [.319+.019*s,.183,.105*s]
    const rear = [.283+.022*s,.045,.11*s]
    oval(hip,.099,.135,.067,coat)
    limb(hip,knee,.088,.052,coat)
    limb(knee,hock,.048,.028,coat,.91)
    oval(hock,.03,.032,.028,coat,.83)
    limb(hock,rear,.029,.023,coat,.83)
    paw(model,rear,coat,.96)
  }
  const skull = down ? [-.412,.236,0] : [-.421,.835,0]
  const throat = down ? [-.324,.371,0] : [-.325,.715,0]
  limb([-.163,.535,0],throat,.128,.101,coat)
  limb(throat,skull,.105,.079,coat)
  oval(skull,.101,.12,.088,coat,.87)
  const muzzle = down ? [-.474,.116,0] : [-.547,.789,0]
  const nose = down ? [-.491,.047,0] : [-.601,.813,0]
  limb(skull,muzzle,.077,.057,coat,.88)
  limb(muzzle,nose,.057,.035,coat,.85)
  oval(nose,.039,.031,.041,[18,17,22],.72)
  for (const s of [-1,1]) {
    const [x,y] = skull
    // Folded ear rooted behind the cheek. Leave the stop and nose clear.
    shape([[-.102,.01,.003,.026,.092],[-.071,.05,.016,.033,.093],
      [.012,.061,.023,.039,.081],[.072,.047,.019,.026,.062],[.086,0,0,.013,.056]]
      .map(([v,r,w,u,z])=>[y+v,r,w,x+u,z*s]),tint(coat,.78),0,.82)
    const eye = down ? [x-.081,y-.019,.061*s] : [x-.087,y+.012,.058*s]
    oval(eye,.012,.014,.009,leather,.63)
  }
  if (down) {
    tail(model,t=>[.26+.284*t,.745+.186*t+.089*sin(2.15*t),.035*t],.026,coat)
  } else {
    tail(model,t=>[.25+.382*t,.578+.18*sin(2.95*t)+.066*t,.088*t],.036,coat)
  }
}

function monkey(model,coat,partner) {
  const { oval, limb, thread, local } = model
  const face = [149,91,59]
  body(model,[[-.359,.556,.556,0],[-.274,.696,.353,.129],[-.086,.683,.304,.143],
    [.152,.637,.32,.131],[.365,.618,.283,.167],[.485,.473,.473,0]],coat)
  limb([-.215,.535,0],[-.437,.709,0],.122,.095,coat)
  oval([-.468,.728,0],.149,.166,.136,coat)
  oval([-.58,.694,0],.093,.103,.112,face)
  for (const s of [-1,1]) {
    oval([-.429,.746,.126*s],.055,.066,.029,face)
    oval([-.622,.749,.078*s],.019,.021,.015,dark)
    const elbow = [-.22,.333,.116*s]
    const wrist = [-.437+.11*s,.045,.134*s]
    limb([-.246,.536,.096*s],elbow,.058,.048,coat)
    limb(elbow,wrist,.049,.032,coat)
    const knee = [.146,.307,.138*s], foot = [.516+.107*s,.045,.145*s]
    limb([.347,.459,.094*s],knee,.109,.079,coat)
    limb(knee,foot,.076,.037,coat)
    for (const p of [wrist,foot]) oval([p[0]-.047,.031,p[2]],.107,.034,.043,dark)
  }
  tail(model,t=>[.359+.235*sin(4.48*t),.734-.218*cos(4.48*t),-.065*t],.031,coat)
  // The thin diagonal in the painting belongs to the monkey. Attach
  // it to the upper edge of the collar, clear of the tail and muzzle.
  limb([-.36,.648,0],[-.33,.623,0],.115,.119,leather)
  const collar = [-.278,.724,.026]
  const hand = local(partner('parasol').position(leash))
  const cord = t => collar.map((v,i) => v+(hand[i]-v)*t-(i===1 ? .20*sin(t*Math.PI) : 0))
  for (let i=0; i<16; i++) thread(cord(i/16),cord((i+1)/16),.024,[96,71,50])
}

export function animal(model,site,partner) {
  if (site.pose === 'monkey') monkey(model,site.color,partner)
  else dog(model,site.color,site.pose === 'sniff')
}
