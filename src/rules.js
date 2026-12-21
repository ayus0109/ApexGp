import { clamp, wrap, length } from './circuit.js'
export function signal(r, c, message) {
  if (c === r.player) {
    r.radio = message
    r.radioEnd = r.time + 3
  }
}
export function penalty(r, c, msg) {
  c.penalty += 5
  signal(r, c, msg + ' +5s')
}
export function limitCheck(r, c) {
  const out = Math.abs(c.x) > 8.24 + 1.8 * Math.abs(Math.sin(c.yaw)) && !c.pit
  if (out && !c.out && c.d > 0) {
    c.invalid = true
    c.warnings++
    if (c.warnings % 3 === 0) penalty(r, c, 'Track limits')
    else signal(r, c, 'Track limits warning ' + (c.warnings % 3) + '/3')
  }
  c.out = out
}
export function impact(r, c, speed, side = 0) {
  if (speed < 5 || r.time < c.hitUntil) return
  c.hitPoint = { d: c.d, v: c.v, x: c.x }
  c.hitUntil = r.time + 1
  const severity = speed / (c.durability || 1)
  c.wingDamage = clamp(c.wingDamage + severity / 55, 0, 1)
  c.floorDamage = clamp(c.floorDamage + severity / 105, 0, 1)
  if (severity > 18) c.bendDamage = Math.sign(side || 1) * 0.06
  if (severity > 24) c.tyres[side > 0 ? 1 : 0].puncture = true
  if (severity > 43) c.dnf = true
  const level = severity > 33 ? 3 : severity > 19 ? 2 : 1
  if (level >= r.level) {
    r.level = level
    r.flag = ['', 'Yellow', 'VSC', 'Safety car'][level]
    r.clearAt = r.time + [0, 5, 12, 23][level]
    r.incident = c.d
  }
}
export function control(r, dt = 1 / 120) {
  if (r.level === 3)
    r.safetyD = Math.max((r.safetyD ?? r.leader + 18) + 20 * dt, r.leader + 13)
  if (r.level && r.time > r.clearAt) {
    r.safetyD = null
    r.level = 0
    r.flag = ''
    signal(r, r.player, 'Green flag')
  }
  if (r.options.dynamic) {
    const t = r.time / (80 * r.options.laps)
    r.water = clamp(Math.min((t - 0.16) * 4, (0.94 - t) * 4), 0, 1)
    r.wet = r.water > 0.18
    r.options.weather = r.wet ? 1 : 0
  }
}
export function speedCap(r, c) {
  if (r.level === 1 && wrap(r.incident - c.d) < 160) return 36
  if (r.level === 2) return 32
  if (r.level === 3) {
    const gap = (r.safetyD ?? r.leader + 13) - 13 - c.d
    return gap < 10 ? 20 : Math.min(44, 21 + gap * 0.15)
  }
  return Infinity
}
