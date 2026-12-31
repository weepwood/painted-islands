// The guiding lines are in the 800-unit coordinates of the front study.
// Offsets are measured across the curve, so the strands turn and taper
// together even when the ring is seen nearly edge-on.
import { CatmullRomCurve3, Vector3 } from 'three'
import { mix, tint, tau, clamp01 } from './terrain.js'

const {sin, cos, asin, PI}=Math
const currents=[
  [14,[[86,269],[122,289],[164,295],[218,282],[289,257],[351,236],[389,234],[425,253],[451,286],[456,318],[440,340],[417,339],[399,316],[388,300]]],
  [10,[[100,286],[147,307],[193,305],[245,285],[311,258],[354,249],[403,252],[441,291],[445,318],[430,329],[410,318]]],
  [9,[[311,360],[335,343],[340,309],[347,293],[362,287],[378,294],[393,320],[414,344],[443,351],[464,331],[468,305]]],
  [7,[[366,336],[361,314],[371,304],[382,316],[396,348],[422,365],[451,365],[481,352],[515,345],[540,357],[556,385],[547,405],[521,407]]],
  [5,[[484,378],[508,360],[532,365],[542,385],[535,393],[518,385],[524,382]]],
]
const stars=[
  [162,199,32],[247,170,19],[307,187,28],[351,181,23],[472,188,37],
  [252,245,30],[523,270,33],[299,314,19],[325,386,43],[645,266,68],
]
export function currentsOverSky(scene) {
  const {point,source,rand,detail}=scene
  // Move the ribbed paint just in front of the underpainting. Keep x fixed
  // in the front view instead of projecting a second copy at a smaller radius.
  function mark(x,y,tx,ty,c,l,w,depth=370) {
    const a=asin((x-400)/depth)
    const dx=tx/cos(a)
    point(13,[x-400,429-y,-depth*cos(a)],c,[tx,-ty,dx*sin(a)],l*detail,w*detail)
  }
  for(const [width,anchors] of currents){
    const path=new CatmullRomCurve3(anchors.map(([x,y])=>new Vector3(x,y,0)))
    const extent=path.getLength()
    for(let i=0;i<width*1.85/detail;i++){
      const offset=2*rand()-1,phase=tau*rand(),highlight=rand()
      const tinting=highlight<.32?[21,52,117]:highlight>.92?[255,225,131]:[165,214,235]
      const boost=.63+.48*rand()
      for(let s=rand()*18;s<extent;s+=(5+rand()*6)*detail) {
        const f=s/extent, pos=path.getPointAt(f),dir=path.getTangentAt(f)
        const taper=Math.sqrt(Math.max(0,sin(f*PI)))
        const d=(offset*width+2.8*sin(.047*s+phase)+rand()-.5)*(.36+.64*taper)
        const x=pos.x-dir.y*d,y=pos.y+dir.x*d
        if(rand()<.18||source.ids[source.index(x,y)]===10)continue
        const base=source.pixel(source.index(x,y))
        const c=mix(base,tinting,.4+.22*rand())
        mark(x,y,dir.x,dir.y+.13*cos(.047*s+phase),tint(c,boost+.19*rand()),(9+11*rand())*(.36+.64*taper),1.05+1.28*rand(),368+4*rand())
      }
    }
  }
  for(const [cx,cy,r] of stars){
    const moon=r>50
    for(let lane=0;lane<(moon?22:10)/detail;lane++){
      const base=r*(.22+rand()*.82), phase=rand()*tau
      const spread=rand()*3.8+1.4
      const hue=rand()
      for(let s=0;s<spread;s+=(3.8+rand()*3.3)*detail/base){
        const a=s+phase,d=base+sin(a*3+phase)*1.8+rand()*.93
        const x=cx+d*cos(a),y=cy+d*sin(a)
        const sourceColor=source.pixel(source.index(x,y))
        const tone=clamp01(1.21-d/r)
        const c=mix(hue<.3?[35,77,144]:[109,165,197],hue<.32?[234,150,36]:[255,239,139],Math.min(1,tone*(moon?1.8:1.26)))
        mark(x,y,-sin(a),cos(a),tint(mix(sourceColor,c,.72),.84+.48*rand()),5+rand()*7,1.3+rand()*1.54,366+rand()*4)
      }
    }
  }
}
