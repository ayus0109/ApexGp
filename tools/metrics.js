import { Race } from '../src/race.js'
import { drive, suspension } from '../src/dynamics.js'
import { pace, frame } from '../src/circuit.js'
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
    const v = pace(p.d + 10, r.wet ? 18 : 19, r.wet),
      x = p.x + p.yaw * p.v * 0.23
    r.step(dt, {
      gas: p.v < v,
      brake: p.v > v + 0.6,
      axis: Math.max(-1, Math.min(1, -x * 0.19)),
    })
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
