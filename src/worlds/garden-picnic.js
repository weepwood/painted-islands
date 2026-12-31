import { tint } from '../starry/terrain.js'
import { arm, leash, portrait, shade } from './garden-costume.js'

const ink = [40,42,54], trousers = [59,65,85], straw = [202,160,87]
const shoe = [35,31,36], skin = [165,108,79], shirt = [174,164,144]

function sit(model,site) {
  const { shape, oval, limb } = model
  const picnic = site.pose === 'picnic'
  const coat = site.color
  const scale = site.h > 105 ? 1.21 : 1.6
  const shoulder = picnic ? .454 : .655
  shape([[.002,.16,.158],[.106,.211,.183],[.22,.19,.187],
    [shoulder-.17,.131,.147,-.014],[shoulder-.06,.145,.185,-.024],
    [shoulder,.135,.195,-.048],[shoulder+.056,.061,.076,-.054]],
  coat,6,scale)
  limb([-.054,shoulder,0],[-.075,shoulder+.14,0],.06,.058,skin,scale)
  oval([-.058,shoulder+.052,0],.084,.034,.091,shirt,scale)
  const dress = site.pose === 'seatedDress' || picnic
  portrait(model,-.093,shoulder+.179,1.85,dress ? 'bonnet' : 'tall')
  if (dress) {
    // Skirt spread over folded legs. Move the top of each section back
    // toward the waist while the fabric at the bottom stays on the grass.
    shape([[.004,.37,.228,-.198],[.038,.387,.235,-.195],[.118,.372,.217,-.19],
      [.211,.325,.196,-.17],[.257,.243,.182,-.144],[.283,.16,.142,-.083],[.297,0,0]],
    (y,c) => tint(coat,.82-.13*c),10,scale)
    for (const s of [-1,1]) {
      oval([-.534,.059,s*.093],.105,.053,.054,shoe,scale)
      const hand = picnic && s>0 ? [-.244,.39,.187] : [-.266,.262,s*.075]
      arm(model,[-.048,shoulder,s*.15],[-.048,shoulder-.274,s*.199],
        hand,coat,coat,skin,.063)
    }
    if (picnic) shade(model,[-.244,.39,.187],[-.07,1.034,.129],.37,.139,true)
  } else {
    for (const s of [-1,1]) {
      const knee = [-.389+.034*s,.418+.056*s,.106*s]
      const ankle = [-.642-.049*s,.069,.123*s]
      limb([0,.15,s*.081],knee,.108,.078,trousers,scale)
      oval(knee,.078,.082,.076,trousers,scale)
      limb(knee,ankle,.082,.052,ink,scale)
      oval([ankle[0]-.067,.052,ankle[2]],.115,.053,.055,shoe,scale)
      arm(model,[-.05,shoulder,s*.15],[-.119,.395,s*.197],
        [knee[0]-.035,knee[1]+.07,knee[2]],coat,coat,skin,.066)
    }
  }
}

function recline(model,site) {
  const { limb, oval, thread } = model
  const shoulder = [.26,.547,0]
  const coat = site.color
  // The head is above the supporting elbow, with the free forearm
  // crossing the waist. Different knee heights break the parallel legs.
  limb([-.141,.157,0],shoulder,.196,.163,coat,1.22)
  oval([-.117,.158,0],.226,.158,.201,trousers,1.28)
  oval(shoulder,.159,.121,.196,coat,1.21)
  for (const s of [-1,1]) {
    const knee = [-.777+.067*s,s>0 ? .14 : .257,s*.122]
    const ankle = [-1.32+.071*s,.082,.146*s]
    limb([-.137,.161,.085*s],knee,.124,.083,trousers,1.21)
    limb(knee,ankle,.089,.062,tint(trousers,1.18),1.16)
    oval([ankle[0]-.061,.077,ankle[2]],.128,.078,.072,shoe)
  }
  arm(model,[.26,.52,.123],[.428,.068,.177],[.037,.061,.223],coat,coat,skin,.079)
  arm(model,[.253,.52,-.139],[-.06,.427,-.19],[-.369,.294,.02],coat,shirt,skin,.077)
  limb([.26,.55,0],[.214,.735,0],.072,.064,skin)
  portrait(model,.19,.786,2.4,'straw')
  thread([.084,.735,0],[-.063,.716,0],.014,shoe)
  oval([-.063,.732,0],.028,.035,.027,shoe)
}

export function resting(model,site) {
  if (site.pose === 'recline') recline(model,site)
  else sit(model,site)
}

function monkey(model,coat,partner) {
  const { oval, limb, thread, local } = model
  const collar = [-.345,.671,0]
  const face = [152,97,64]
  oval([.108,.499,0],.295,.195,.158,coat)
  limb([.19,.467,0],collar,.159,.114,coat)
  oval([-.398,.737,0],.158,.177,.144,coat)
  oval([-.521,.715,0],.081,.1,.109,face)
  for (const s of [-1,1]) {
    oval([-.37,.762,.133*s],.055,.067,.032,face)
    oval([-.541,.765,.074*s],.022,.023,.018,ink)
    const elbow = [-.204,.352,.115*s]
    const wrist = [-.49+.126*s,.058,.134*s]
    limb([-.232,.563,.093*s],elbow,.056,.048,coat)
    limb(elbow,wrist,.048,.032,coat)
    const knee = [.043,.32,.149*s], foot = [.351+.082*s,.054,.155*s]
    limb([.223,.475,.081*s],knee,.115,.072,coat)
    limb(knee,foot,.071,.046,coat)
    for (const p of [wrist,foot]) oval([p[0]-.04,.035,p[2]],.11,.037,.046,ink)
  }
  const tail = t => [.37+.283*Math.sin(4.7*t),.742-.211*Math.cos(4.7*t),-.088*t]
  for (let i=0; i<18; i++) thread(tail(i/18),tail((i+1)/18),.054-.029*i/18,coat)
  limb([-.34,.65,0],[-.298,.615,0],.133,.136,straw)
  const hand = local(partner('parasol').position(leash))
  const cord = t => collar.map((v,i) => v+(hand[i]-v)*t-(i===1 ? .218*Math.sin(t*Math.PI) : 0))
  for (let i=0; i<16; i++) thread(cord(i/16),cord((i+1)/16),.027,[102,75,53])
}

export function animal(model,site,partner) {
  const { oval, limb, thread } = model
  const coat = site.color
  if (site.pose === 'monkey') return monkey(model,coat,partner)
  const noseDown = site.pose === 'sniff'
  const head = [-.439,noseDown ? .211 : .739,0]
  const rump = [.293,.634,0], chest = [-.197,.504,0]
  limb(rump,chest,.146,.171,coat)
  oval(rump,.167,.17,.134,coat)
  oval(chest,.171,.219,.16,coat)
  limb(chest,head,.131,.096,coat)
  oval(head,.129,.14,.123,coat)
  const muzzle = [-.565,head[1]-.09,0]
  limb(head,muzzle,.097,.063,coat)
  oval(muzzle,.07,.069,.065,shoe)
  for (const side of [-1,1]) {
    oval([-.39,head[1]+.017,.097*side],.071,.101,.038,tint(coat,1.35))
    oval([-.511,head[1]+.029,.085*side],.015,.017,.015,straw)
    for (const end of [-1,1]) {
      const shoulder = end<0 ? chest : rump
      const knee = [end<0 ? -.168 : .184,.295,.105*side]
      const ankle = [.277*end+.058*side,.058,.111*side]
      limb([shoulder[0],shoulder[1],.089*side],knee,end<0 ? .069 : .092,.05,coat)
      limb(knee,ankle,.052,.037,coat)
      oval([ankle[0]-.037,.044,ankle[2]],.08,.046,.043,coat)
    }
  }
  const tail = t => [.37+.198*Math.sin(1.8*t),.673+.34*t,.056*t]
  for (let i=0; i<10; i++) thread(tail(i/10),tail((i+1)/10),.051-.022*i/10,coat)
}
