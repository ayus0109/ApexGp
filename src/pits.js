import { wrap, length, clamp } from './circuit.js'
import { fit } from './tyres.js'
import { penalty, signal } from './rules.js'
const smooth = (x) => x * x * (3 - 2 * x)
export const pitX = (d) =>
  4 + 6.1 * smooth(clamp(Math.min((d + 200) / 86, (158 - d) / 70), 0, 1))
export function pitStep(r, c, dt, command) {
  const dist = wrap(c.d + length / 2) - length / 2
  if (
    !c.pit &&
    c.box &&
    dist >= -200 &&
    dist < -145 &&
    c.d > 0 &&
    (c.setup.pitAssist || c.x > 5)
  ) {
    c.pit = true
    c.serviced = false
    c.speeding = false
    c.stop = 0
    c.entry = c.x
    signal(r, c, 'Pit lane - 80 km/h')
  }
  if (!c.pit) return command
  if (dist > 158) {
    if (
      r.cars.some(
        (o) =>
          o !== c &&
          !o.pit &&
          o.d < c.d &&
          c.d - o.d < 7 &&
          Math.abs(c.x - o.x) < 2.2,
      )
    )
      penalty(r, c, 'Unsafe release')
    c.pit = c.box = false
    c.pitLimiter = false
    c.yaw = 0
    return command
  }
  c.x =
    pitX(dist) + (c.entry - 4) * (1 - smooth(clamp((dist + 200) / 85, 0, 1)))
  c.yaw = c.sideslip = c.yawRate = 0
  const limited = dist >= -96 && dist < 95
  if (limited && c.v > 22.65 && !c.speeding) {
    penalty(r, c, 'Pit speeding')
    c.speeding = true
  }
  if (!c.serviced && dist >= -38) {
    if (!c.stop) {
      c.stop = c.stopTotal =
        2.25 +
        ((r.time * 127 + c.id) % 1) * 1.48 +
        (Math.sin(r.time * 34) > 0.98 ? 1.4 : 0) +
        (c.repair ? 1.6 : 0) -
        0.17 * (c.crew || 0)
    }
    c.v = 0
    c.stop = Math.max(0, c.stop - dt)
    if (!c.stop) {
      c.tyres = fit(c.nextTyre)
      c.serviced = true
      c.stops++
      if (c.repair) {
        c.wingDamage = 0
        c.damagedSide = 0
      }
      c.repair = false
      signal(r, c, 'Go, go, go')
    }
    return { brake: true }
  }
  if (c.setup.pitAssist) c.pitLimiter = true
  if (c.setup.pitAssist || c.pitLimiter) {
    const target = c.serviced
      ? 22
      : Math.min(22, Math.sqrt(Math.max(12, 24 * (-37 - dist))))
    if (limited) c.v = Math.min(c.v, 22.22)
    return { gas: c.v < target, brake: c.v > target + 0.2 }
  }
  return command
}
