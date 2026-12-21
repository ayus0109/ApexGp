import { Race } from '../src/race.js'
import { solo, Recorder, lineUp, advance, trace } from '../src/sessions.js'
import { award, newTeam, enter, develop } from '../src/career.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('rewind restores fuel, timing, tyres and controls', () => {
  const r = new Race(),
    rec = new Recorder()
  rec.record(r)
  for (let i = 0; i < 200; i++) r.step(1 / 120, { gas: true })
  rec.record(r)
  rec.rewind(r)
  assert.equal(r.time, 0)
  assert.equal(r.player.fuel, 16)
  assert.equal(r.player.d, -64)
  assert.ok(!r.player.marks.some(Boolean))
})
test('career budget, development and payouts', () => {
  const t = newTeam(),
    r = new Race()
  assert.ok(develop(t, 0))
  assert.ok(develop(t, 0))
  assert.ok(!develop(t, 0))
  const base = r.player.power
  enter(t, r)
  assert.ok(r.player.power > base)
  award(t, r.order())
  assert.equal(t.round, 1)
  assert.ok(t.money > 0 && t.points[7] > 0)
})
test('qualifying cut and grid', () => {
  const r = new Race(),
    w = { stage: 1, order: r.cars.map((c) => c.id) }
  advance(w, r.order().reverse())
  lineUp(r, w.order, w.stage)
  assert.equal(r.order().length, 15)
  advance(w, r.order())
  assert.equal(w.stage, 4)
  lineUp(r, w.order, 4)
  assert.equal(r.order().length, 20)
})
test('solo ghost trace and replay', () => {
  const r = new Race()
  solo(r)
  trace(r)
  assert.equal(r.order().length, 1)
  const rec = new Recorder()
  r.trial = false
  rec.record(r)
  r.time = 0.5
  r.player.d = 30
  rec.record(r)
  rec.play(r, 0.25)
  assert.equal(r.player.d, 15)
})

test('single qualifying uses twenty independent flying laps', () => {
  const r = new Race({ laps: 1 })
  lineUp(
    r,
    r.cars.map((c) => c.id),
    3,
    true,
  )
  assert.equal(r.order().length, 20)
  assert.ok(r.cars.every((c) => c.v === 48))
  r.step(1 / 120, { gas: true })
  assert.ok(r.cars.every((c) => Math.abs(c.x) < 0.01 && !c.hitPoint))
})
