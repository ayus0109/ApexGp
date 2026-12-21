import test from 'node:test'
import assert from 'node:assert/strict'
import {
  drive,
  initialDynamics,
  suspension,
  surfaceAt,
} from '../src/dynamics.js'
import { Race } from '../src/race.js'
const flat = { t: { y: 0 }, bend: 0 },
  dt = 1 / 120
function run(v, input, n = 60, x = 0, tow = 0, wet = false) {
  const p = { ...new Race().player, ...initialDynamics(), x, v }
  for (let i = 0; i < n; i++) {
    drive(p, input, true, dt, flat, tow, wet)
    suspension(p, dt)
    p.d += p.v * dt
  }
  return p
}
test('wet road increases stopping distance and reduces launch traction', () => {
  const dry = run(200 / 3.6, { brake: true }, 600)
  const wet = run(200 / 3.6, { brake: true }, 600, 0, 0, true)
  assert.equal(dry.v, 0)
  assert.equal(wet.v, 0)
  console.log('Stopping from 200 km/h in metres', dry.travel, wet.travel)
  assert.ok(wet.travel > dry.travel * 1.2)
  assert.ok(
    run(0, { gas: true }, 240, 0, 0, true).v < run(0, { gas: true }, 240).v,
  )
})
test('slipstream increases speed while grass costs traction', () => {
  const base = run(62, { gas: true })
  assert.ok(run(62, { gas: true }, 60, 0, 1).v > base.v)
  assert.ok(run(62, { gas: true }, 60, 10).v < base.v)
})
test('suspension compresses at speed and pitches into braking', () => {
  assert.ok(run(76, {}).heave < run(20, {}).heave)
  assert.ok(run(61, { brake: true }).pitch < 0)
  assert.ok(run(40, { gas: true }).pitch > 0)
  assert.ok(surfaceAt(8).kerb > 0.95)
})
test('braking consumes cornering grip and increases stopping force at high speed', () => {
  const turn = run(48, { right: true }, 25)
  const brake = run(48, { right: true, brake: true }, 25)
  assert.ok(Math.abs(turn.lateral) > Math.abs(brake.lateral))
  assert.ok(
    run(78, { brake: true }, 25).accel < run(27, { brake: true }, 25).accel,
  )
})
test('analog steering and pedal inputs accept partial travel', () => {
  const half = run(30, { gas: 0.5, axis: 0.4 }, 15)
  const full = run(30, { gas: true, right: true }, 15)
  assert.ok(half.wheelAngle > 0 && half.wheelAngle < full.wheelAngle)
  assert.ok(half.throttle > 0 && half.throttle < full.throttle)
  assert.ok(run(42, { brake: 0.45 }).v > run(42, { brake: true }).v)
})
test('equal left and right inputs mirror each other on a straight', () => {
  const a = run(52, { left: true }),
    b = run(52, { right: true })
  assert.ok(a.yaw < 0 && Math.abs(a.yaw + b.yaw) < 1e-8)
  assert.ok(a.roll < 0 && Math.abs(a.roll + b.roll) < 1e-8)
})
test('no battery regeneration while stationary', () => {
  const car = new Race().player
  car.charge = 0.3
  for (let i = 0; i < 120; i++) drive(car, { brake: true }, true, dt, flat, 0)
  assert.equal(car.charge, 0.3)
})
test('releasing the steering rack stops rotation and keeps the new heading', () => {
  for (const assist of [true, false]) {
    for (const turn of [{ right: true }, { axis: 0.48 }]) {
      const p = new Race().player
      p.v = 40
      for (let i = 0; i < 12; i++)
        drive(p, { gas: 1, ...turn }, assist, dt, flat, 0)
      for (let i = 0; i < 180; i++) drive(p, { gas: 1 }, assist, dt, flat, 0)
      assert.ok(Math.abs(p.wheelAngle) < 1e-6 && Math.abs(p.yawRate) < 0.002)
      assert.ok(Math.abs(p.sideslip) < 0.002)
      assert.ok(p.yaw > 0.02 && p.yaw < 0.14)
      const heading = p.yaw
      for (let i = 0; i < 120; i++) drive(p, {}, assist, dt, flat, 0)
      assert.ok(Math.abs(p.yaw - heading) < 0.001)
    }
  }
})
test('a bend changes the road reference, never the requested wheel angle', () => {
  for (const assist of [true, false]) {
    const p = new Race().player
    p.v = 35
    const curve = { ...flat, bend: 0.012 }
    for (let i = 0; i < 60; i++) drive(p, {}, assist, dt, curve, 0)
    assert.equal(p.wheelAngle, 0)
    assert.equal(p.yawRate, 0)
    assert.ok(p.yaw < -0.18)
  }
})
test('matched opposite taps can straighten the car after a lane change', () => {
  const p = new Race().player
  let x = 0
  for (let i = 0; i < 180; i++) {
    p.v = 40
    const input = { right: i < 12, left: i >= 30 && i < 42 }
    const heading = drive(p, input, true, dt, flat, 0)
    x += p.v * Math.sin(heading) * dt
  }
  assert.ok(x > 0.3)
  assert.ok(Math.abs(p.yaw) < 0.001)
})
test('the same wheel input rotates the car the other way in reverse', () => {
  const p = new Race({ tune: { manual: 1 } }).player
  p.gear = -1
  p.v = -4
  for (let i = 0; i < 50; i++) drive(p, { right: true }, true, dt, flat, 0)
  assert.ok(p.wheelAngle > 0 && p.yaw < 0)
})
