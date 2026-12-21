import { frame, pace, clamp, length, wrap } from './circuit.js'
export const teams = [
  'Ardena',
  'Sunforge',
  'Strata',
  'Orbital',
  'Seneca',
  'Solar',
  'Vector',
  'Apex',
  'Radian',
  'Skyline',
]
// Only the computer drivers use the line and the road tangent as targets.
export function aiTurnRate(c, curvature) {
  const v = Math.abs(c.v)
  const heading = (c.bendDamage + c.steer) * clamp(14 / (v + 14), 0.12, 0.33)
  return curvature * v * 1.04 + (heading - c.yaw) * 5.9
}
export function ai(r, c) {
  if (!r.qualifying && r.time < 0.12 + 0.012 * c.id) return {}
  const { v, d, x, id, skill } = c
  if (c.nextPlan <= r.time) {
    c.nextPlan = r.time + 0.09
    const ahead = frame(d + 24)
    const strength = r.options.strength ?? [25, 65, 100][r.options.difficulty]
    const speed =
      (0.71 + strength * 0.00235) * skill.pace * (r.wet ? skill.wet : 1)
    c.target = pace(d + 8, 28, r.wet) * speed
    c.apex = clamp(ahead.bend * 104, -2.75, 2.75)
    if (
      !c.box &&
      d > 0 &&
      wrap(d) > length - 370 &&
      d < length * (r.options.laps - 1)
    ) {
      const swap = c.tyres[0].compound >= 3 !== r.wet
      if (
        swap ||
        c.tyres.some((w) => w.puncture || w.wear > 0.55) ||
        (!c.stops &&
          r.options.laps >= 3 &&
          c.times.length >= Math.floor(r.options.laps / 2) - 1 + (id % 2))
      ) {
        c.box = true
        c.nextTyre = r.wet ? 4 : c.tyres[0].compound === 1 ? 2 : 1
      }
    }
  }
  let target = c.target,
    aim = (id % 2 ? 1 : -1) * (d < 150 ? 2.85 : 1.29) + c.apex
  let pass = false
  for (const o of r.cars) {
    if (r.qualifying) break
    if (o.inactive || o === c || o.finished || o.dnf || o.pit) continue
    // Compare physical gaps even when lapping traffic. A fixed 43 m lookout
    // leaves less than a second to react to a stopped car on a straight.
    const distance = o.d - d
    const ds = distance - Math.round(distance / length) * length
    if (ds < -22 || ds > 230) continue
    if (ds > 0 && v - o.v > 14 && Math.abs(o.x - x) < 2.45) {
      const clear = Math.max(0, ds - 6 - 0.14 * v)
      const safeClosingSpeed = Math.sqrt(2 * (r.wet ? 10 : 16) * clear)
      target = Math.min(target, Math.max(0, o.v) + safeClosingSpeed)
    }
    if (ds > 43) continue
    const side = x > o.x ? 1 : -1
    if (Math.abs(ds) < 7 && Math.abs(x - o.x) < 2.65) aim = o.x + side * 2.78
    if (ds > 0 && Math.abs(o.x - x) < 2.45) {
      if (ds < 32 * skill.craft && (d > 110 || v - o.v > 3)) {
        pass = true
        aim = o.x + (Math.abs(o.x) < 0.75 ? side : o.x > 0 ? -1 : 1) * 3.15
      }
      if (ds < 10 + Math.max(0, v - o.v) * 0.68)
        target = Math.min(target, Math.max(4, o.v + (ds - 10) * 0.73))
    } else if (ds < -9 && Math.abs(o.x - x) < 1.5)
      aim += Math.sign(c.apex) * 0.48 * skill.craft
  }
  const error = Math.sin(0.173 * r.time + id * 13.1) > skill.consistency
  const axis = clamp(
    (clamp(aim, -5, 5) - x - (c.yaw + c.sideslip) * v * 0.23) * 0.19 +
      (error ? 0.17 : 0),
    -1,
    1,
  )
  const brake = clamp((v - target) * 0.35, 0, error ? 0.54 : 1)
  c.setup.abs = +!error
  return {
    gas: brake ? 0 : clamp((target + 1 - v) * 0.36, 0, 1),
    brake,
    axis,
    boost: pass && v > 28 && c.charge > 0.25,
  }
}
