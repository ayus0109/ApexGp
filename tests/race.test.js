import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, gap } from '../src/race.js'
import { length, pace, frame } from '../src/circuit.js'
const dt = 1 / 120
test('grid and distance wrap', () => {
  const race = new Race()
  assert.equal(race.order().indexOf(race.player), 7)
  assert.equal(race.cars.length, 20)
  assert.ok(Math.abs(gap({ d: length - 1 }, { d: 1 }) - 2) < 0.001)
  assert.ok(frame(-1).p.distanceTo(frame(length - 1).p) < 0.001)
})
test('steer, brake, boost and recover', () => {
  const race = new Race(),
    p = race.player
  for (let i = 0; i < 120; i++)
    race.step(dt, { gas: true, left: true, boost: true })
  assert.ok(p.x < 3.35 && p.v > 9 && p.v < 15 && p.charge < 0.9)
  const charge = p.charge
  for (let i = 0; i < 120; i++) race.step(dt, { brake: true })
  assert.equal(p.v, 0)
  assert.ok(p.charge > charge)
})
test('contact reduces closing speed and resolves overlap', () => {
  const race = new Race(),
    p = race.player
  const leader = race.cars[5]
  p.d = leader.d - 5.3
  p.v = 60
  race.step(dt, { gas: true })
  assert.ok(gap(p, leader) > 5.19 && p.v < 3 && p.impact > 0)
})
test('timing gaps measure the same distance and show the correct sign', () => {
  const race = new Race()
  const lead = race.cars[0]
  const p = race.player
  assert.equal(race.interval(p, lead), null)
  for (let i = 0; i < 600; i++) race.step(dt, { gas: true })
  assert.ok(race.interval(p, lead) > 0)
  assert.equal(race.interval(p, lead), -race.interval(lead, p))
})
test('barriers bound lateral motion', () => {
  const race = new Race()
  for (let i = 0; i < 1400; i++) {
    race.step(dt, { gas: true, right: true })
    assert.ok(Math.abs(race.player.x) <= 10.65)
  }
})
for (const [difficulty, laps, weather = 0] of [
  [1, 3, 1],
  [2, 1, 2],
  [0, 1],
  [1, 3],
  [2, 5],
]) {
  test(
    laps + ' lap race finishes in consistent order in weather ' + weather,
    () => {
      const race = new Race({
        laps,
        difficulty,
        weather,
        assist: difficulty !== 2,
      })
      const p = race.player
      while (race.time < laps * 165 && !race.cars.every((c) => c.finished)) {
        const v = pace(p.d, 31, race.wet),
          x = p.x + p.yaw * p.v * 0.18 - frame(p.d).bend * p.v * p.v * 0.012
        race.step(dt, {
          gas: p.v < v + 2,
          brake: p.v > v + 2,
          left: x > 1,
          right: x < -1,
        })
      }
      for (const c of race.cars) {
        assert.ok(
          c.finished > 0,
          JSON.stringify([c.id, c.v, c.d, c.dnf, c.times, c.pit]),
        )
        assert.equal(c.times.length, laps)
        assert.ok(c.times.every((t) => t > 40 && t < 160))
        assert.ok(
          Math.abs(c.times.reduce((a, b) => a + b) - c.finished) < 0.001,
        )
      }
      assert.equal(race.sectors.length, 3 * laps)
      assert.ok(
        Math.abs(race.sectors.reduce((a, b) => a + b) - p.finished) < 0.001,
      )
      const finish = race.order().map((c) => c.finished + c.penalty)
      assert.deepEqual(
        finish,
        [...finish].sort((a, b) => a - b),
      )
      for (let i = 0; i < 300; i++) race.step(dt, { gas: true })
      assert.deepEqual(
        finish,
        race.order().map((c) => c.finished + c.penalty),
      )
    },
  )
}
