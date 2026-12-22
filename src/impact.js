import * as T from 'three'
import {frame, clamp} from './circuit.js'
import {random, paint, painted, flat} from './materials.js'

// Sample a short debris flight analytically from the impact timestamp. A
// replay, a dropped frame or a flashback gives the same positions at time t.
export function crashFX(scene,models) {
  const rng=random(817)
  const shardMat=paint(0xffffff,.37,.46,{side:T.DoubleSide})
  const shard=new T.BufferGeometry()
  shard.setAttribute('position',new T.Float32BufferAttribute([
    -.63,.04,-.2, .51,.10,-.26, .22,0,.48,
    -.63,.04,-.2, .22,0,.48,-.44,-.17,.31,
    .22,0,.48,.51,.10,-.26,.62,-.13,.21
  ],3))
  shard.computeVertexNormals()
  const fragments=new T.InstancedMesh(shard,shardMat,400)
  fragments.frustumCulled=false
  const smokeMap=painted(128,128,(ctx,w,h)=>{
    for(let i=0;i<300;i++){
      const x=24+80*rng(),y=24+80*rng()
      const gradient=ctx.createRadialGradient(x,y,0,x,y,5+rng()*18)
      gradient.addColorStop(0,'#ffffff48')
      gradient.addColorStop(1,'#ffffff00')
      ctx.fillStyle=gradient
      ctx.fillRect(x-24,y-24,48,48)
    }
  })
  const smoke=new T.InstancedMesh(new T.PlaneGeometry(1,1),flat(0xffffff,{map:smokeMap,transparent:true,depthWrite:false,opacity:.27}),160)
  smoke.frustumCulled=false
  const g=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(960*6),3)
  const color=new T.BufferAttribute(new Float32Array(960*6),3)
  g.setAttribute('position',pos)
  g.setAttribute('color',color)
  const flash=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  flash.frustumCulled=false
  scene.add(fragments,flash,smoke)
  const pieces=Array.from({length:48},()=>[rng(),rng(),rng(),rng(),rng(),rng()])
  const silver=new T.Color(0x989ca1),carbon=new T.Color(0x171820),tint=new T.Color()
  const obj=new T.Object3D(),origin=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3()
  const broken=models.map(()=>[null,null])
  return (race,camera)=>{
    let shards=0,lines=0,clouds=0
    for(const c of race.cars){
      for(const wing of broken[c.id])if(wing)wing.visible=false
      const hit=c.hitPoint
      if(!hit || c.inactive || (race.qualifying && c!==race.player))continue
      const age=race.time-hit.time
      if(!(age>=0 && age<3.2)) continue
      const {p,t,r}=frame(hit.d)
      axis.copy(t).multiplyScalar(Math.cos(hit.yaw)).addScaledVector(r,Math.sin(hit.yaw))
      across.copy(r).multiplyScalar(Math.cos(hit.yaw)).addScaledVector(t,-Math.sin(hit.yaw))
      const sign=hit.side || hit.wingSide || -1
      const intensity=clamp(hit.speed/27,.08,1)
      const rear=hit.kind==='tail'
      origin.copy(p).addScaledVector(r,hit.x).addScaledVector(axis,rear?-2.28:hit.kind==='side'?0:2.38)
      origin.addScaledVector(across,sign*(hit.kind==='side'?.95:.59))
      origin.y+=rear?.61:.23
      const carry=Math.min(age,1.6)*hit.v/(1+1.4*age)
      if(hit.detached){
        const i=hit.wingSide>0?1:0
        let wing=broken[c.id][i]
        if(!wing){
          wing=broken[c.id][i]=models[c.id].chassis.front[i].clone()
          wing.traverse(o=>{o.castShadow=false})
          scene.add(wing)
        }
        wing.visible=true
        wing.position.copy(origin).addScaledVector(axis,carry*.76+age*1.45).addScaledVector(across,hit.wingSide*2.1*Math.min(age,1.4))
        const height=4.8*age-4.9*age*age
        wing.position.y=p.y+Math.max(.06,height, .3-7*(age-1.2)**2)
        wing.rotation.set(2.9*Math.min(1,age),-Math.atan2(axis.x,-axis.z)+Math.min(1.47,age)*6.4,Math.sin(age*13)*Math.max(0,1.2-age),'YXZ')
      }
      if(age < .63){
        for(let j=0;j<48*intensity;j++){
          const [a,b,k,l,m]=pieces[j]
          if(age>.12+.46*m)continue
          const u=age*intensity
          const vel=hit.v*.47+(b-.5)*22
          obj.position.copy(origin).addScaledVector(axis,vel*age).addScaledVector(across,(a-.46)*17*u)
          obj.position.y+=u*(1+6*k)-age*age*6
          if(obj.position.y<p.y)obj.position.y=p.y+.013+(p.y-obj.position.y)*.3
          pos.setXYZ(lines,obj.position.x,obj.position.y,obj.position.z)
          color.setXYZ(lines++,12,5+3*l,.55)
          obj.position.addScaledVector(axis,-vel*.014).addScaledVector(across,-(a-.46)*.21)
          pos.setXYZ(lines,obj.position.x,obj.position.y-.046*k,obj.position.z)
          color.setXYZ(lines++,1.6,.13,.01)
        }
      }
      if(hit.speed<3.5)continue
      for(let j=0;j<20*intensity;j++){
        const [a,b,k,l,m,n]=pieces[j]
        const tau=Math.min(age,1.15+m)
        obj.position.copy(origin).addScaledVector(axis,carry*(.19+.69*k)+(m-.5)*6*tau).addScaledVector(across,(b-.5)*11*tau)
        const arc=(.9+6.3*l)*age-5.4*age*age
        const impactTime=(.9+6.3*l)/5.4
        const hop=age-impactTime
        obj.position.y=p.y+.045+Math.max(0,arc,hop*2.07-5.4*hop*hop)
        obj.rotation.set(tau*(4+9*n),a+tau*7,l+tau*13)
        const size=(.055+.36*k*k)*intensity*Math.min(1,3.2-age)
        obj.scale.set(size*1.27,size*.55,size)
        obj.updateMatrix()
        fragments.setMatrixAt(shards,obj.matrix)
        fragments.setColorAt(shards++,j%4===0?tint.setHex(c.color):j%5===0?silver:carbon)
      }
      if(age<1.68){
        for(let j=0;j<8*intensity;j++){
          const [a,b,k,l]=pieces[j+21]
          obj.position.copy(origin).addScaledVector(axis,carry*(.11+.26*k)).addScaledVector(across,(b-.5)*(1+age*3))
          obj.position.y+=age*(.6+l)
          obj.quaternion.copy(camera.quaternion)
          obj.rotateZ(6*a+age*b)
          obj.scale.setScalar((.57+age*3.65)*(.6+.7*k)*Math.min(1,(1.68-age)*1.8))
          obj.updateMatrix()
          smoke.setMatrixAt(clouds,obj.matrix)
          smoke.setColorAt(clouds++,tint.setHex(race.wet?0xa8bad2:hit.speed>28?0x696771:0xbcbac2))
        }
      }
    }
    for(const [mesh,n] of [[smoke,clouds],[fragments,shards]]){
      mesh.count=n
      mesh.visible=!!n
      if(n)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
    flash.visible=!!lines
    if(lines){g.setDrawRange(0,lines);pos.needsUpdate=color.needsUpdate=true}
  }
}
