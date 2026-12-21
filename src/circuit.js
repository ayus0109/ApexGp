import { CatmullRomCurve3, Vector3 } from 'three'

import { calendar } from './circuits/index.js'
export let length, track, mapPath, venue
let n
export const wrap = (d) => ((d % length) + length) % length
export function selectCircuit(i = 0) {
  venue = calendar[i] || calendar[0]
  const path = new CatmullRomCurve3(
    venue.points.map(([x, z, y = 0]) => new Vector3(x, y, z)),
    true,
  )
  path.arcLengthDivisions = 8000
  length = path.getLength()
  n = Math.ceil(length)
  const samples = path.getSpacedPoints(n)
  const at = (i) => samples[(i + n) % n]
  track = samples.slice(0, n).map((p, i) => {
    const a = at(i - 1),
      b = at(i + 1)
    const t = b.clone().sub(a).normalize()
    const angle = Math.atan2(t.x, -t.z)
    const r = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const bend =
      at(i + 5)
        .clone()
        .add(at(i - 5))
        .addScaledVector(p, -2)
        .dot(r) / 25
    return {
      p,
      t,
      angle,
      r,
      bend,
      bank: Math.min(0.09, Math.max(-0.09, bend * 4)),
    }
  })
  mapPath =
    track
      .filter((_, i) => !(i % 6))
      .map(
        ({ p }, i) => (i ? 'L' : 'M') + mapPoint(p).map(Math.round).join(' '),
      )
      .join('') + 'Z'
}
export function frame(d) {
  const u = (wrap(d) * n) / length,
    i = Math.floor(u) % n
  const a = track[i],
    b = track[(i + 1) % n],
    f = u - Math.floor(u)
  const t = a.t.clone().lerp(b.t, f)
  return {
    p: a.p.clone().lerp(b.p, f),
    t,
    angle: Math.atan2(t.x, -t.z),
    r: a.r.clone().lerp(b.r, f),
    bank: a.bank + (b.bank - a.bank) * f,
    bend: a.bend + (b.bend - a.bend) * f,
  }
}
export const position = (d, x, y = 0) => {
  const { p, r } = frame(d)
  p.y += y
  return p.addScaledVector(r, x)
}
export const mapPoint = (p) => [p.x, p.z]
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const damp = (a, b, s, dt) => a + (b - a) * (1 - Math.exp(-s * dt))
export function pace(d, grip = 31, wet = false) {
  let target = wet ? 80 : 86
  for (let ahead = 0; ahead <= 220; ahead += 10) {
    const k = Math.abs(
      track[Math.floor((wrap(d + ahead) * n) / length) % n].bend,
    )
    target = Math.min(
      target,
      Math.sqrt(
        (grip * (wet ? 0.51 : 0.78)) / (k + 0.0001) + ahead * (wet ? 27 : 40),
      ),
    )
  }
  return target
}

selectCircuit()
