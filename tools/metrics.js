import { Race } from '../src/race.js'
import { drive, suspension } from '../src/dynamics.js'
import { driver } from './lap-driver.js'
const dt = 1 / 120
for (const wet of [false, true]) {
  const r = new Race({ weather: +wet }),
    p = r.player
  let v100 = 0
  for (let i = 1; i < 3500; i++) {
    drive(
      p,
      { gas: 1, boost: true },
      true,
      dt,
      { bend: 0, t: { y: 0 } },
      0,
      wet,
    )
    suspension(p, dt)
    if (i === 120) console.log('1s', p.v, p.charge)
    if (!v100 && p.v >= 100 / 3.6) v100 = i * dt
    if (p.v >= 300 / 3.6 || i === 3499) {
      console.log({ wet, v100, t: i * dt, speed: p.v * 3.6 })
      break
    }
  }
}
for (const compound of process.argv.slice(2).map(Number)) {
  const r = new Race({ weather: compound >= 4 ? 1 : 0, tune: { compound } }),
    p = r.player
  r.cars = [p]
  let off = 0
  while (r.time < 390 && p.times.length < 3) {
    r.step(dt, driver(r))
    if (Math.abs(p.x) > 7.5) off += dt
  }
  console.log(
    compound,
    p.times,
    'off',
    off,
    p.tyres.map((w) =>
      [w.core, w.surface, w.wear, w.brake].map((v) => v.toFixed(2)),
    ),
  )
}
