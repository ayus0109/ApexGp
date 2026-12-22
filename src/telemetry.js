import { clamp } from './circuit.js'

// Session overlay, measured from real RAF timestamps (never simulation time).
export function frameMonitor(canvas, output) {
  const history = new Float32Array(120)
  let count=0, previous=0, reported=0, device=''
  return (now, enabled) => {
    if(!enabled) {
      if (!output.hidden) output.hidden = true
      count=previous=0
      return
    }
    if (!device) {
      const gl=canvas.getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const info=ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      device=info.replace(/^ANGLE \([^,]+, /,'').split(/\s+\(0x| Direct3D| vs_|, D3D/)[0]
    }
    if(previous && now > previous) history[count++%history.length]=now-previous
    previous=now
    if(now-reported < 500 || count<2)return
    reported=now
    const values = history.slice(0, Math.min(count,history.length)).sort()
    const mean=values.reduce((a,b)=>a+b,0)/values.length
    output.hidden=false
    output.textContent = (1000/mean).toFixed(1)+' FPS   ·   '+values[Math.ceil(.95*values.length)-1].toFixed(1)+' ms P95\n'+device+'   ·   '+canvas.width+' × '+canvas.height
  }
}

// Warn for side overlap and closing traffic, in the driver's own reference
// frame. Both arrows still work during spins, reverse gear and lapping.
export function proximity(race,order,gap) {
  const p=race.player, s=Math.sin(p.yaw), c=Math.cos(p.yaw)
  let left=0,right=0
  if (!race.qualifying && !p.pit) for(const rival of order) {
    if(rival===p || rival.pit || rival.finished || rival.dnf || rival.inactive)continue
    const ds=gap(p,rival),dx=rival.x-p.x
    if(Math.abs(ds)>18)continue
    const x=dx*c-ds*s, z=ds*c+dx*s
    const closing = rival.v*Math.cos(rival.yaw-p.yaw)-p.v
    const separation = Math.abs(x)
    if (separation>.25 && separation<5.8 && z<3.4 && z > -6-clamp(closing*.55,0,10)) {
      const level = separation<3.6 && z>-5.45 ? 2 : 1
      if(x<0) left=Math.max(left,level)
      else right=Math.max(right,level)
    }
  }
  return [left,right]
}
