import * as T from 'three'
import {flat,painted,random,smudge} from './materials.js'

// One shared buffer for the five contact patches of each visible car.
// Geometry follows the track tangent even while the chassis pitches.
export function contactLighting(scene,models) {
  function pool(map,count,light=false) {
    const m = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),
      flat(0xffffff,{map,transparent:true,depthWrite:false,
        blending:light?T.AdditiveBlending:T.NormalBlending}),count)
    m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(light)m.renderOrder=1
    scene.add(m)
    return m
  }
  const shadows=pool(smudge(),models.length*5)
  const streak=painted(128,256,(ctx,w,h)=>{
    const rng=random(23)
    for(let j=0;j<h;j++){
      const v=j/h
      const r=5+v*31+6*rng()
      const x=64+(rng()-.5)*(4+v*34)
      const g=ctx.createLinearGradient(x-r,0,x+r,0)
      g.addColorStop(0,'#ff160600')
      g.addColorStop(.5,'#ff180d')
      g.addColorStop(1,'#ff160600')
      ctx.globalAlpha=(.37+.63*rng())*(1-v)**1.5*Math.min(1,v*11)
      ctx.fillStyle=g
      ctx.fillRect(0,j,w,1)
    }
  })
  const beams=pool(streak,models.length,true)
  const tint=new T.Color()
  beams.setColorAt(0,tint)
  const local=new T.Matrix4(),matrix=new T.Matrix4()
  const patches=models[0].wheels.map(w=>[w.position.x,.024,w.position.z,.83,1.32])
  patches.push([0,.027,0,3.48,6.96])
  const axis=new T.Vector3(),toEye=new T.Vector3()
  return (race,camera)=>{
    let n=0,b=0
    for(const c of race.cars){
      const {group,flash}=models[c.id]
      if(!group.visible || c.pit)continue
      for(const [x,y,z,w,h] of patches){
        local.makeScale(w,1,h).setPosition(x,y,z)
        shadows.setMatrixAt(n++,matrix.multiplyMatrices(group.matrixWorld,local))
      }
      if(!race.wet || c.dnf)continue
      axis.setFromMatrixColumn(group.matrixWorld,2)
      toEye.subVectors(camera.position,group.position)
      const facing=toEye.dot(axis)
      if(facing<=2.4)continue
      const length=Math.min(4.5,.75+facing*.23)
      local.makeScale(1.18,1,length).setPosition(0,.035,2.39+length*.5)
      const strength=(flash?1.75:.18)*race.water*Math.min(1,(facing-2.4)*.6)
      beams.setMatrixAt(b,matrix.multiplyMatrices(group.matrixWorld,local))
      beams.setColorAt(b++,tint.setScalar(strength))
    }
    shadows.count=n
    beams.count=b
    beams.visible=b>0
    shadows.instanceMatrix.needsUpdate=true
    if(b)beams.instanceMatrix.needsUpdate=beams.instanceColor.needsUpdate=true
  }
}
