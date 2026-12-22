import { read, write } from './storage.js'
import { grid, lane } from './race.js'
import { length } from './circuit.js'
export const stages = ['Practice', 'Q1', 'Q2', 'Q3', 'Race']
export function lineUp(r, order, stage, single = false) {
  r.qualifying = stage > 0 && stage < 4
  const count = single ? 20 : [20, 20, 15, 10, 20][stage]
  for (const c of r.cars) {
    const pos = order.indexOf(c.id)
    c.seed = pos
    c.d = grid(pos)
    c.x = lane(pos)
    c.inactive = pos >= count
    // Each qualifying lap is an independent run from the same flying start.
    if (r.qualifying) {
      c.d = 0
      c.x = 0
      c.v = 48
      c.gear = 4
      c.rev = 1
    }
  }
}
export function advance(w, order) {
  if (w.stage === 0) {
    w.stage = 1
    return
  }
  w.order = [...order.map((c) => c.id), ...w.order.slice(order.length)]
  w.stage++
  if (w.stage < 4 && w.order.indexOf(7) >= [20, 20, 15, 10][w.stage])
    w.stage = 4
}
export function solo(r) {
  for (const c of r.cars) c.inactive = c !== r.player
  r.player.d = 0
  r.player.x = 0
  r.trial = true
  r.key = 'ghost-' + r.options.circuit + '-' + r.options.weather
  r.record = read(r.key, null)
  r.trace = []
}
export function trace(r) {
  const p = r.player,
    t = r.time - p.lapStart,
    d = p.d - p.times.length * length
  if (r.trace.length && r.trace.at(-1)[0] > t) {
    const time = p.times.at(-1)
    if (!p.invalid && (!r.record || r.record.time > time)) {
      r.record = { time, points: r.trace }
      write(r.key, r.record)
    }
    r.trace = []
    p.invalid = false
    p.fuel = p.setup.fuel
  }
  if (!r.trace.length || t - r.trace.at(-1)[0] > 0.055)
    r.trace.push([t, d, p.x, p.yaw])
  if (!r.record) return
  const points = r.record.points
  let l = 0,
    h = points.length - 1
  while (h - l > 1) {
    const k = (l + h) >> 1
    if (points[k][0] < t) l = k
    else h = k
  }
  const a = points[l],
    b = points[h],
    f = Math.min(1, (t - a[0]) / Math.max(0.001, b[0] - a[0]))
  r.ghost =
    t < r.record.time
      ? [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3]]
      : null
  let j = 0,
    k = points.length - 1
  while (k - j > 1) {
    const m = (j + k) >> 1
    if (points[m][1] < d) j = m
    else k = m
  }
  r.delta =
    t -
    points[j][0] -
    ((points[k][0] - points[j][0]) * (d - points[j][1])) /
      Math.max(0.01, points[k][1] - points[j][1])
}
// Keep timing arrays out of frequent deep copies. Discard future entries on rewind.
export class Recorder {
  history = []
  film = []
  next = 0
  record(r) {
    if (r.time < this.next) return
    this.next = r.time + 0.12
    if (!r.trial)
      this.film.push({
        time: r.time,
        weather: r.options.weather,
        wet: r.wet,
        level: r.level,
        safetyD: r.safetyD,
        poses: r.cars.map((c) => [
          c.d,
          c.x,
          c.yaw,
          c.travel,
          c.v,
          c.wheelAngle,
          c.drs,
          c.pitch,
          c.roll,
          c.braking,
          c.wingDamage,
          c.dnf,
          c.pit,
          c.stop,
          c.stopTotal,
          c.tyres[0].compound,
          c.hitPoint,c.damagedSide,c.rearDamage,c.impactSide,c.bendDamage,
          c.tyres.reduce((mask,t,i)=>mask | (+t.puncture<<i),0),
        ]),
      })
    const { cars, player, options, trace, record, ...state } = r
    const snapshot = cars.map(({ marks, ...c }) => c)
    this.history.push(
      structuredClone({
        state,
        snapshot,
        weather: options.weather,
        traceLength: trace?.length,
      }),
    )
    if (this.history.length > 101) this.history.shift()
  }
  rewind(r, seconds = 12) {
    const i = this.history.findLastIndex(
      (x) => x.state.time <= r.time - seconds,
    )
    if (!this.history.length) return
    const { state, snapshot, weather, traceLength } =
      this.history[Math.max(i, 0)]
    this.history.splice(Math.max(i, 0))
    Object.assign(r, state)
    r.options.weather = weather
    snapshot.forEach((c, k) => {
      const car = r.cars[k]
      car.marks.fill(0, Math.max(0, Math.floor(c.d / 5) + 41))
      for (const key in car) if (key !== 'marks' && !(key in c)) delete car[key]
      Object.assign(car, c)
    })
    this.film = this.film.filter((x) => x.time < r.time)
    if (r.trace) {
      r.trace = r.trace.slice(0, traceLength)
      r.player.invalid = true
    }
    this.next = r.time
  }
  play(r, t) {
    const i = this.film.findIndex((f) => f.time >= t)
    if (i < 0) return false
    const b = this.film[i],
      a = this.film[Math.max(0, i - 1)]
    const f = Math.max(0, (t - a.time) / Math.max(0.001, b.time - a.time))
    r.time = t
    r.options.weather = b.weather
    r.wet = b.wet
    r.level = b.level
    r.safetyD = b.safetyD
    const keys = [
      'd',
      'x',
      'yaw',
      'travel',
      'v',
      'wheelAngle',
      'drs',
      'pitch',
      'roll',
      'braking',
      'wingDamage',
      'dnf',
      'pit',
      'stop',
      'stopTotal',
    ]
    r.cars.forEach((c, j) => {
      const sample=b.poses[j][16]?.time <= t?b.poses[j]:a.poses[j]
      c.hitPoint=sample[16]
      c.damagedSide=sample[17]
      c.rearDamage=sample[18]
      c.impactSide=sample[19]
      c.bendDamage=sample[20]
      for (const [i,w] of c.tyres.entries()) {
        w.compound = sample[15]
        w.puncture=!!(sample[21]&(1<<i))
      }
      keys.forEach((key, k) => {
        const v = a.poses[j][k]
        c[key] =
          typeof v !== 'number' || typeof b.poses[j][k] !== 'number'
            ? v
            : v + (b.poses[j][k] - v) * f
      })
    })
    return true
  }
}
