import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { impact, limitCheck, control, speedCap } from '../src/rules.js'
import { pitStep } from '../src/pits.js'
import { length } from '../src/circuit.js'
test('limits require three separate excursions', () => {
  const r = new Race(),
    c = r.player
  c.d = 500
  for (let i = 0; i < 3; i++) {
    c.x = 9
    limitCheck(r, c)
    limitCheck(r, c)
    c.x = 0
    limitCheck(r, c)
  }
  assert.equal(c.penalty, 5)
})
test('damaged suspension, puncture, neutralisation and restart', () => {
  const r = new Race(),
    c = r.player
  impact(r, c, 35)
  assert.equal(r.flag, 'Safety car')
  assert.ok(c.wingDamage && c.tyres[0].puncture && c.bendDamage)
  assert.ok(speedCap(r, c) < 45)
  r.time = 25
  control(r)
  assert.equal(r.flag, '')
  impact(r, c, 50)
  assert.ok(c.dnf)
})
test('pit speed, tyre change and wing repair', () => {
  const r = new Race(),
    c = r.player
  c.d = length - 180
  c.box = true
  c.repair = true
  c.nextTyre = 0
  c.wingDamage = 0.5
  pitStep(r, c, 0.1, {})
  c.d = length - 37
  c.v = 30
  for (let i = 0; i < 90; i++) pitStep(r, c, 0.1, {})
  assert.equal(c.penalty, 5)
  assert.equal(c.wingDamage, 0)
  assert.equal(c.tyres[0].compound, 0)
  c.d = length + 160
  pitStep(r, c, 0.1, {})
  assert.ok(!c.pit)
})
test('dynamic weather wets and dries', () => {
  const r = new Race({ dynamic: true, laps: 1 })
  r.time = 40
  control(r)
  assert.ok(r.wet)
  r.time = 81
  control(r)
  assert.ok(!r.wet)
})
