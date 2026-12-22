import { clamp, wrap, length } from './circuit.js'
export const tops = [0, 26, 37, 48, 58, 67, 75, 82, 96]
export const gearLabel = (c) => (c.gear < 0 ? 'R' : c.gear || 'N')
export function shift(c, delta) {
  if (!c.setup.manual || c.shift > 0) return
  const next = clamp(c.gear + delta, -1, 8)
  if (
    ((next <= 0 || c.gear < 0) && Math.abs(c.v) > 1) ||
    (next > 0 && c.v > tops[next] * 1.025)
  )
    return
  c.gear = next
  c.shift = 0.065
}
export function zones() {
  return [
    [length - 260, length - 155, 166],
    [375, 485, 805],
    [1040, 1150, 1300],
  ]
}
export function wing(c, race, before, brake) {
  const d = wrap(c.d)
  let active = false
  const eligible = c.times.length > 0 && !race.wet && !race.flag && !c.pit && Math.cos(c.yaw) > 0 && c.gear >= 0 && c.rearDamage < .45
  for (const [detect, start, end] of race.zones) {
    if (wrap(before) < detect && d >= detect && d - detect < 3) {
      c.detected =
        eligible &&
        race.cars.some((o) => {
          if (
            o.inactive ||
            o.dnf ||
            o === c ||
            o.finished ||
            o.d < c.d ||
            o.d - c.d > 105
          )
            return false
          const gap = race.interval(c, o)
          return gap !== null && gap >= 0 && gap <= 1
        })
    }
    if (start > end ? d >= start || d < end : d >= start && d < end)
      active = true
  }
  c.drsReady = eligible && active && !!c.detected
  c.drs = c.drsReady && !brake && c.throttle > 0.6 && c.v > 20
  if (brake && active) c.detected = false
}
export function power(c, input, dt, auto) {
  const speed = Math.abs(c.v),
    s = c.setup
  if (!s.manual && c.gear !== -1) {
    if (auto < c.gear && speed > tops[auto] - 3 && auto > 0) auto = c.gear
    if (auto !== c.gear && c.gear > 0) c.shift = 0.052
    c.gear = auto || +!!input.gas
  }
  c.shift = Math.max(0, c.shift - dt)
  const limit = c.gear === -1 ? 8 : tops[c.gear]
  c.clutch = input.clutch ? 0 : clamp(0.55 + speed * 0.1, 0, 1)
  c.rev = clamp(
    Math.max(
      0.22 + c.throttle * 0.31 * (1 - c.clutch),
      limit ? speed / limit : c.throttle,
    ),
    0.22,
    1.04,
  )
  c.limiter = limit && speed >= limit * 1.01
  const mode = input.boost ? 3 : s.ers
  c.boost = !!(
    mode === 3 &&
    input.gas &&
    !input.brake &&
    c.charge > 0 &&
    c.grass < 0.35 &&
    c.gear > 0 &&
    c.clutch
  )
  const deploy =
    c.gear > 0 && c.charge > 0 && c.clutch && c.grass < 0.35
      ? [0, 0.16, 0.61, 1][mode] * c.throttle
      : 0
  c.deploy = deploy
  const regen =
    (c.braking * 0.147 + (mode === 0 ? 0.036 : 0.008) * (1 - c.throttle)) *
    Math.min(1, speed / 9)
  c.charge = clamp(c.charge + dt * (regen - deploy * 0.115), 0, 1)
  c.fuel = Math.max(0, c.fuel - dt * (0.0015 + c.throttle * 0.024))
  if (!c.gear || c.limiter || !c.fuel) return 0
  const kw = (712 * (c.power ?? 1) + deploy * 126) * 1000
  return (
    Math.min(16 + deploy * 4, kw / (c.mass * Math.max(15, speed))) *
    c.throttle *
    c.clutch *
    (c.shift ? 0.4 : 1)
  )
}
