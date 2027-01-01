import { tint } from '../starry/terrain.js'
import { arm, portrait, shade } from './garden-costume.js'

const ink = [40,42,54], trousers = [59,65,85]
const shoe = [35,31,36], skin = [165,108,79], shirt = [174,164,144]

function sit(model,site) {
  const { shape, oval, limb } = model
  const picnic = site.pose === 'picnic'
  const coat = site.color
  const scale = model.extent > 105 ? 1.21 : 1.6
  const shoulder = picnic ? .454 : .655
  shape([[.002,.16,.158],[.106,.211,.183],[.22,.19,.187],
    [shoulder-.17,.131,.147,-.014],[shoulder-.06,.145,.185,-.024],
    [shoulder,.135,.195,-.048],[shoulder+.056,.061,.076,-.054]],
  coat,6,scale)
  limb([-.054,shoulder,0],[-.075,shoulder+.14,0],.06,.058,skin,scale)
  oval([-.058,shoulder+.052,0],.084,.034,.091,shirt,scale)
  const dress = site.pose === 'seatedDress' || picnic
  portrait(model,-.086,shoulder+.183,picnic ? 1.77 : 2.03,dress ? 'bonnet' : 'tall')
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
      arm(model,[-.05,shoulder,s*.15],[-.14,.408,s*.198],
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
    const ankle = [-1.449+.071*s,.082,.146*s]
    limb([-.137,.161,.085*s],knee,.124,.083,trousers,1.21)
    limb(knee,ankle,.089,.062,tint(trousers,1.18),1.16)
    oval([ankle[0]-.061,.077,ankle[2]],.128,.078,.072,shoe)
  }
  arm(model,[.26,.52,.123],[.428,.068,.177],[.037,.061,.223],coat,coat,skin,.079)
  arm(model,[.253,.52,-.139],[-.06,.427,-.19],[-.369,.294,.02],coat,shirt,skin,.077)
  limb([.26,.55,0],[.214,.735,0],.072,.064,skin)
  portrait(model,.173,.785,2.59,'straw')
  thread([.065,.731,0],[-.063,.716,0],.014,shoe)
  oval([-.063,.732,0],.028,.035,.027,shoe)
}

export function resting(model,site) {
  if (site.pose === 'recline') recline(model,site)
  else sit(model,site)
}
