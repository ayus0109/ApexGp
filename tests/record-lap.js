// Build a controller recording for the browser smoke test from a fresh
// one-lap race. The browser plays it through the standard Gamepad API.
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { driver } from '../tools/lap-driver.js'

const frameMs = 150
const race = new Race({ laps: 1 })
const frames = []
const car = race.player

while (!car.finished && !car.dnf && race.time < 150) {
  const { axis, gas, brake } = driver(race)
  // Convert the driver's command to a physical stick position. Simulate
  // exactly the axis value that survives the pad's dead zone and curve.
  const x = Math.sign(axis) * (0.09 + 0.91 * Math.abs(axis) ** (1 / 1.45))
  const stick = Math.sign(x) * Math.max(0, (Math.abs(x) - 0.09) / 0.91) ** 1.45
  frames.push([x, +gas, +brake])
  for (let step = 0; step < (frameMs * 120) / 1000 && !car.finished; step++)
    race.step(1 / 120, { axis: stick, gas: +gas, brake: +brake })
}
assert.ok(car.finished, 'Reference driver failed to finish the lap')
assert.equal(car.warnings, 0, 'Reference driver exceeded track limits')
process.stdout.write(JSON.stringify({ frameMs, frames, lapTime: car.finished }))
