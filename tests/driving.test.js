import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race,gap} from '../src/race.js'
import {impact} from '../src/rules.js'
import {Recorder} from '../src/sessions.js'
import {proximity} from '../src/telemetry.js'
import {frame,roadAt,length} from '../src/circuit.js'
import {gearLabel} from '../src/power.js'

function solo(tune={}){
  const r=new Race({tune})
  r.cars=[r.player]
  return r
}
const tick=(r,n,command={})=>{for(let i=0;i<n;i++)r.step(1/120,command)}

test('dedicated reverse brakes before engaging, can back out with either gearbox',()=>{
  for(const manual of [0,1]){
    const r=solo({manual}), p=r.player
    p.v=22
    p.gear=1
    tick(r,10,{reverse:true})
    assert.ok(p.v>0 && p.v<22 && p.gear>=0)
    tick(r,300,{reverse:true, boost:true})
    assert.equal(gearLabel(p),'R')
    assert.ok(p.v< -3 && p.v>=-8.3 && !p.boost && !p.drs)
    const before=p.d
    tick(r,50,{reverse:true,right:true})
    assert.ok(p.d<before && p.yaw<0)
    if(!manual){
      tick(r,170,{gas:true})
      assert.ok(p.gear>0 && p.v>0)
    }
  }
})

test('automatic brake hold has a deliberate delay, reverse cannot count laps',()=>{
  const r=solo(),p=r.player
  p.d=2
  tick(r,60,{brake:1})
  assert.equal(p.v,0)
  tick(r,240,{brake:1})
  assert.ok(p.v<0 && p.d<0)
  assert.equal(p.times.length,0)
  tick(r,380,{gas:true})
  assert.ok(p.v>0 && p.d>0)
  assert.equal(p.sectorN,0)
  assert.equal(p.times.length,0)
})

test('full lock permits a real U-turn on the straight, including with stability assist',()=>{
  const r=solo(), p=r.player
  p.x=-7
  for(let i=0;i<960 && p.yaw<Math.PI;i++)r.step(1/120,{gas:p.v<4,right:true})
  assert.ok(p.yaw>=Math.PI && Math.abs(p.x)<7.6)
  const d=p.d
  tick(r,120,{gas:true})
  assert.ok(p.d<d && Math.cos(p.yaw)<-.9)
  assert.equal(p.hitPoint,undefined)
})

test('keyboard rate changes ramp without an automatic lane target',()=>{
  const fast=solo({keyRate:175}),slow=solo({keyRate:35})
  for(const r of [fast,slow])tick(r,16,{right:true})
  assert.ok(fast.player.steer>slow.player.steer)
  for(const r of [fast,slow]){
    const x=r.player.x
    tick(r,100)
    assert.equal(r.player.x,x)
  }
})

test('contact transfers momentum and damages opposite ends, rewind restores both cars',()=>{
  const r=new Race(),p=r.player,leader=r.cars[0]
  r.cars=[leader,p]
  r.time=4
  Object.assign(leader,{d:20,x:0,v:16})
  Object.assign(p,{d:14.74,x:.15,v:48})
  const record=new Recorder()
  record.record(r)
  tick(r,1)
  assert.equal(p.hitPoint.kind,'nose')
  assert.ok(p.hitPoint.detached && p.wingDamage>=.68 && p.tyres[0].puncture)
  assert.ok(leader.rearDamage>0 && leader.wingDamage===0)
  assert.ok(p.v<leader.v && leader.v>16)
  assert.equal(leader.hitPoint.kind,'tail')
  tick(r,20)
  record.record(r)
  record.rewind(r,1)
  assert.equal(leader.rearDamage,0)
  assert.equal(p.hitPoint,undefined)
  assert.equal(p.wingDamage,0)
  assert.ok(p.tyres.every(w=>!w.puncture))
})

test('brushing a wall differs from a disabling impact, a rear hit punctures a rear tyre',()=>{
  const r=solo(),p=r.player
  impact(r,p,1.6,-1,'wall')
  assert.equal(p.wingDamage,0)
  impact(r,p,26,1,'tail')
  assert.ok(!p.dnf && p.rearDamage>.5 && p.tyres[3].puncture)
  impact(r,p,46,1,'wall')
  assert.ok(p.dnf && p.hitPoint.detached)
  assert.equal(r.level,3)
})

test('proximity works on both sides, across the lap seam and after a U-turn',()=>{
  const r=new Race(),p=r.player,a=r.cars[1],b=r.cars[0]
  Object.assign(p,{d:0,x:0})
  Object.assign(a,{d:length-1,x:-2.6})
  Object.assign(b,{d:-10,x:2.8,v:22})
  const order=[a,p,b]
  assert.deepEqual(proximity(r,order,gap),[2,1])
  p.yaw=Math.PI
  assert.deepEqual(proximity(r,order,gap),[0,2])
  a.pit=true
  assert.deepEqual(proximity(r,order,gap),[0,0])
})

test('scalar physics sampling matches the rendered circuit in both directions',()=>{
  const sample={t:{}}
  for(let d=-2*length; d<2*length; d+=2.374){
    const a=roadAt(d,sample),b=frame(d)
    assert.equal(a.bend,b.bend)
    assert.equal(a.t.y,b.t.y)
    assert.equal(a.bank,b.bank)
  }
})
