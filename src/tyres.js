import { clamp } from './circuit.js'
// Relative dry grip, optimum surface temperature, wear per km, water clearing.
const data = [
  [1.055, 96, 0.054, 0.05],
  [1, 94, 0.034, 0.07],
  [0.963, 99, 0.021, 0.08],
  [0.902, 76, 0.042, 0.63],
  [0.82, 66, 0.031, 1],
]
export const fit = (compound = 1) =>
  Array.from({ length: 4 }, () => ({
    compound,
    core: data[compound][1] - 8,
    surface: data[compound][1] - 5,
    wear: 0,
    grain: 0,
    blister: 0,
    flat: 0,
    brake: 275,
    lock: false,
    load: 0,
    ratio: 0,
    puncture: false,
  }))
export function magic(x) {
  return Math.sin(1.55 * Math.atan(x - 0.18 * (x - Math.atan(x))))
}
export function patch(w, i, c, normal, request, angle, stiffness, dt, water) {
  const [mu, opt, rate, drain] = data[w.compound]
  const v = Math.abs(c.v),
    s = c.setup
  const puddle = water * Math.max(0, Math.sin(c.d * 0.057 + (i % 2) * 1.2)) ** 8
  const hydro = clamp(
    ((water + 0.24 * puddle - drain * 0.65) * Math.max(0, v - 35)) / 73,
    0,
    0.62,
  )
  const condition =
    1 -
    0.0021 * Math.abs(w.surface - opt) -
    0.25 * w.wear -
    0.14 * w.grain -
    0.18 * w.blister -
    0.15 * w.flat -
    0.004 * (s.pressure - 23) ** 2
  const grip =
    mu *
    (c.surfaceGrip || 1) *
    (1 - 0.22 * water) *
    Math.max(0.45, condition) *
    (1 - hydro) *
    (w.puncture ? 0.2 : 1)
  // Forces normalised by vehicle mass. The load exponent accounts for load sensitivity.
  w.load = normal * c.mass
  const cap = Math.max(
    0.03,
    normal *
      (1 + 11.9 / (9.81 + c.aero)) *
      grip *
      (1 - 0.65 * c.grass - 0.08 * c.kerb - water * 0.11 * c.kerb) *
      Math.pow(3 / normal, 0.05),
  )
  const braking = request < 0
  const fade = 1 - clamp((w.brake - 840) / 650, 0, 0.55)
  let demand = (request * (braking ? fade : 1)) / cap
  const bound = braking ? (s.abs ? 0.925 : 4) : [4, 1.32, 0.98][s.tc]
  w.lock = braking && !s.abs && demand < -1.18 && v > 5
  demand = clamp(demand, -bound, bound)
  const ratio = w.lock
    ? -1
    : demand *
      (0.052 +
        0.019 * Math.min(1, demand * demand) +
        0.038 * Math.min(1, demand ** 6))
  w.ratio = ratio
  const x = ratio * 12.4,
    y = (stiffness * angle) / (cap * 1.55)
  const fx = cap * magic(x)
  const fy =
    cap *
    magic(y) *
    Math.sqrt(Math.max(0.045, 1 - (fx / cap) ** 2)) *
    (w.lock ? 0.15 : 1)
  const slip = Math.abs(ratio * fx) + Math.abs(angle * fy)
  const work = slip * v
  w.brake +=
    dt *
    (Math.max(0, -fx) * v * 1.48 -
      (w.brake - 25) * (0.028 + 0.0014 * v + 0.13 * water))
  w.surface +=
    dt *
    (work * 0.155 +
      0.009 * v +
      0.001 * w.brake -
      (w.surface - w.core) * 0.55 -
      (w.surface - 22) * (0.015 + 0.026 * water))
  w.core += dt * ((w.surface - w.core) * 0.059 - (w.core - 25) * 0.003)
  w.wear = clamp(
    w.wear +
      ((rate * v * dt) / 1000) *
        (0.68 + slip * 0.68 + Math.abs(s.pressure - 23) * 0.05) *
        (c.management ?? 1),
    0,
    1,
  )
  w.grain = clamp(
    w.grain + dt * (Math.max(0, opt - 13 - w.surface) * slip * 0.001 - 0.001),
    0,
    1,
  )
  w.blister = clamp(
    w.blister + dt * Math.max(0, w.surface - opt - 26) * 0.0015,
    0,
    1,
  )
  if (w.lock) w.flat = Math.min(1, w.flat + dt * 0.22)
  w.fx = fx
  w.fy = fy
}
