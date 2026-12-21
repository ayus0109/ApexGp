import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { drive, suspension } from '../src/dynamics.js'
import { shift, wing } from '../src/power.js'
import { magic } from '../src/tyres.js'
function run(tune = {}, input = { gas: true, right: true }, steps = 70) {
  const p = new Race({ tune }).player
  p.v = 55
  for (let i = 0; i < steps; i++) {
    drive(p, input, true, 1 / 120, { bend: 0, t: { y: 0 } }, 0)
    suspension(p, 1 / 120)
  }
  return p
}
test('independent contact loads, thermal state, fuel, setup response', () => {
  const p = run()
  assert.ok(
    p.fuel < 16 && p.tyres[0].load !== p.tyres[1].load && p.tyres[2].wear > 0,
  )
  assert.ok(magic(2) > magic(10))
  for (const [key, val] of Object.entries({
    frontWing: 42,
    rearWing: 41,
    diff: 90,
    ride: 46,
    spring: 10,
    pressure: 26,
    fuel: 40,
    compound: 1,
    ers: 0,
  })) {
    assert.notEqual(run({ [key]: val }).v, p.v, key)
  }
  assert.notEqual(
    run({ bias: 64 }, { brake: true }).v,
    run({}, { brake: true }).v,
  )
})
test('lockup flat spots and brake heat', () => {
  const a = run({ abs: 0, bias: 65 }, { brake: true })
  assert.ok(a.tyres.some((w) => w.brake > 275 && w.flat > 0))
  assert.equal(run({}, { brake: true }).flat, 0)
})
test('manual gearbox protects the engine and reverse works', () => {
  const p = new Race({ tune: { manual: 1 } }).player
  shift(p, -1)
  for (let i = 0; i < 30; i++)
    drive(p, { gas: true }, true, 0.016, { t: { y: 0 }, bend: 0 }, 0)
  assert.ok(p.v < 0)
  p.gear = 5
  p.shift = 0
  p.v = 63
  shift(p, -1)
  assert.equal(p.gear, 5)
})
test('DRS timing loop, throttle and rain interlocks', () => {
  const r = new Race(),
    p = r.player,
    o = r.cars[0]
  p.times = [80]
  p.v = 65
  p.throttle = 1
  p.d = 375.1
  o.d = 395
  p.marks[115] = 81
  o.marks[115] = 80.1
  wing(p, r, 374.8, false)
  p.d = 490
  wing(p, r, 489, false)
  assert.ok(p.drs)
  r.wet = true
  wing(p, r, 490, false)
  assert.ok(!p.drs)
})

test('detection reads the timing mark that was just crossed', () => {
  const r = new Race(),
    p = r.player,
    lead = r.cars[0]
  r.cars = [p, lead]
  r.time = 81
  p.d = 374.95
  p.v = 48
  p.times = [71]
  p.throttle = 1
  lead.d = 404
  lead.marks[115] = 80.6
  r.step(1 / 120, { gas: true })
  assert.equal(p.detected, true)
  p.d = 485
  r.step(1 / 120, { gas: true })
  assert.ok(p.drs)
})
