export const clouds = 0, nocturne = 1, canvas = 2, ribbon = 3

export function transitionFor(from,to){
 if(from.framed||to.framed)return canvas
 if(!to.work.night)return clouds
 return from.work.night ? nocturne : ribbon
}

// The hand-off remains long enough to read the brush flight while keeping
// navigation lively. These are the public timings used by the progress UI.
export const durations=[5.2,3.0,1.45,2.8]
export function pulseAt(family,t){
  const wave = Math.sin(Math.PI*t)
  if(family===clouds)return wave*(.69+.30*Math.sin(4*Math.PI*t))
  if(family===ribbon)return wave*(.80+.20*Math.sin(3*Math.PI*t+.5))
  if(family===nocturne)return wave*(.83+.17*Math.cos(8*Math.PI*t))
  return wave
}

// These windows cover the full cross-fades in the shader. Outside them
// we can skip a whole painting on the GPU, including its depth writes.
export function visibleAt(family,t,enter){
  const [first,last]=[[.296,.333],[.43,.58],[.27,.73],[.41,.58]][family]
  return enter?t>=first:t<=last
}
