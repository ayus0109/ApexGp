import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, gap } from '../src/race.js'
import { ai } from '../src/ai.js'
import { length, frame } from '../src/circuit.js'
import { driver } from '../tools/lap-driver.js'
const dt = 1 / 120
test('grid and distance wrap', () => {
  const race = new Race()
  assert.equal(race.order().indexOf(race.player), 7)
  assert.equal(race.cars.length, 20)
  assert.ok(Math.abs(gap({ d: length - 1 }, { d: 1 }) - 2) < 0.001)
  assert.ok(frame(-1).p.distanceTo(frame(length - 1).p) < 0.001)
})
test('default and saved assists never steer an offset car back to centre', () => {
  for (const options of [{}, { assist: true }, { assist: false }]) {
    for (const x of [-4.8, 4.8]) {
      const race = new Race(options)
      const p = race.player
      race.cars = [p]
      p.d = -95
      p.x = x
      p.v = 30
      for (let i = 0; i < 180; i++) race.step(dt, { gas: true })
      assert.ok(p.d > -43)
      assert.ok(Math.abs(p.x - x) < 1e-6)
      assert.equal(p.wheelAngle, 0)
    }
  }
})
test('brake assistance acts independently from steering and stability', () => {
  for (const brakeAssist of [0, 1]) {
    const race = new Race({ assist: false, tune: { brakeAssist } })
    const p = race.player
    race.cars = [p]
    p.d = 230
    p.v = 72
    race.step(dt, { right: true })
    assert.equal(p.braking > 0, !!brakeAssist)
    assert.ok(p.wheelAngle > 0)
  }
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
test('AI brakes early for slow traffic on the same or a different lap', () => {
  for (const extra of [0, length, -length]) {
    const r = new Race()
    r.time = 10
    const c = r.cars[0]
    r.cars = [c, r.player]
    Object.assign(c, {
      d: length,
      v: 76,
      x: 0,
      target: 85,
      nextPlan: 11,
      apex: 0,
    })
    Object.assign(r.player, { d: length + extra + 80, v: 5, x: 0 })
    assert.ok(ai(r, c).brake > 0.5)
    r.player.x = 4
    assert.equal(ai(r, c).brake, 0)
  }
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
test('keyboard and analogue inputs can complete clean laps at 10 Hz', () => {
  for (const digital of [true, false]) {
    const race = new Race({ laps: 1, weather: digital ? 0 : 1 })
    const p = race.player
    race.cars = [p]
    while (!p.finished && race.time < 150) {
      const input = driver(race, digital)
      for (let i = 0; i < 12; i++) race.step(dt, input)
    }
    assert.ok(p.finished && !p.invalid && !p.hitPoint)
  }
})
test('a retired driver stays behind the finishers after a heavy impact', () => {
  const r = new Race({ laps: 1 })
  const p = r.player
  const other = r.cars[5]
  r.cars = [p, other]
  r.time = 5 // Beyond the start-line grace period.
  p.d = other.d - 5.3
  p.v = 60
  r.step(dt, { gas: true })
  assert.ok(p.dnf && p.hitPoint)
  other.finished = 95
  other.penalty = 5
  assert.deepEqual(
    r.order().map((c) => c.id),
    [other.id, p.id],
  )
  const position = p.d
  r.step(dt, { gas: true })
  assert.equal(p.d, position)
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
        const input = driver(race, true)
        for (let i = 0; i < 12; i++) race.step(dt, input)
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
