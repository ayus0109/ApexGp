// Keep the gearbox and longitudinal velocity on the same side of zero.
// The explicit reverse control works with either gearbox. A deliberate
// brake hold at rest also lets two-pedal automatic drivers back out.
export function selectDirection(c, command, dt, raw) {
  if(c.pit) {
    c.reverseHold=0
    if(c.gear<0) { c.gear=1;c.v=0 }
    return command
  }
  const automatic=!c.setup.manual
  const stopped=Math.abs(c.v)<.08
  if(automatic && raw.brake && !raw.gas && stopped)c.reverseHold+=dt
  else if(c.gear!==-1)c.reverseHold=0
  const reverse=raw.reverse || (automatic && raw.brake && !raw.gas && (c.reverseHold>.65 || c.gear===-1))
  if(reverse){
    if(c.v>.08)return {...command,gas:0,brake:1,boost:false}
    if(c.gear!==-1){
      c.gear=-1
      c.v=c.throttle=c.braking=0
      c.shift=.065
    }
    return {...command,gas:raw.reverse?1:raw.brake,brake:0,boost:false}
  }
  if(automatic && c.gear===-1) {
    if(!stopped)return {...command,brake:raw.gas?1:.24,gas:0,boost:false}
    c.v=c.throttle=c.braking=c.gear=c.reverseHold=0
  }
  return command
}
