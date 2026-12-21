import { clamp, frame, pace } from '../src/circuit.js'

// Test driver only. Follow the upcoming bend and correct heading error with
// ordinary stick or keyboard inputs, leaving the game's steering untouched.
export function driver(r, digital = false) {
  const p = r.player
  const speed = pace(p.d + 10, r.wet ? 18 : 19, r.wet)
  const v = Math.max(10, p.v)
  const maxRate =
    Math.min(v * 0.093, (21.4 + v * v * 0.0057) / v) * (r.wet ? 0.72 : 1)
  const ahead = frame(p.d + v * 0.18)
  const rateError = p.yawRate - frame(p.d).bend * v
  const heading = p.yaw + 0.11 * p.sideslip + 0.08 * rateError
  const correction = Math.atan((2 * p.x) / v)
  const rate = ahead.bend * v - 4.7 * (heading + correction)
  const axis = clamp(rate / maxRate, -1, 1)
  const pedals = { gas: p.v < speed, brake: p.v > speed + 0.6 }
  return digital
    ? { ...pedals, left: axis < -0.13, right: axis > 0.13 }
    : { ...pedals, axis }
}
