import * as T from 'three'
import { clamp, length, track, wrap } from './circuit.js'
import { painted, random } from './materials.js'

// Secondary UVs follow the approach, apex and exit. The road's own coordinates
// stay fixed, so the asphalt and its seams don't bend across the racing line.
export function rubberLine(geometry) {
  const n = geometry.getAttribute('position').count / 2 - 1
  const intervals = Math.round(length / 74)
  const path = new Float32Array((n + 1) * 2 * 3)
  const cells = new Uint16Array(n + 1)
  const wear = new T.Uint8BufferAttribute(new Uint8Array((n + 1) * 2), 1, true)
  wear.setUsage(T.DynamicDrawUsage)
  const curve = (d) => {
    let k = 0
    for (let j = -24; j <= 24; j += 4)
      k += track[Math.floor((wrap(d + j) / length) * track.length)].bend
    return clamp(k * (52 / 13), -1, 1)
  }
  for (let i = 0; i <= n; i++) {
    const d = i === n ? 0 : (length * i) / n
    const here = curve(d)
    const ahead = curve(d + 64)
    const offset = clamp(
      6.1 * here - 3.6 * ahead - 2.8 * curve(d - 62),
      -4.6,
      4.6,
    )
    const braking = clamp(Math.abs(ahead) + Math.abs(here) * 0.48 - 0.09, 0, 1)
    cells[i] = Math.floor(d / 8)
    for (let edge = 0; edge < 2; edge++) {
      // 25 m wide artwork spans both edges even at the tightest apex.
      const u = 0.5 + ((edge - 0.5) * 15.2 - offset) / 25
      path.set([u, (i * intervals) / n, braking], (i * 2 + edge) * 3)
    }
  }
  geometry.setAttribute('linePath', new T.BufferAttribute(path, 3))
  geometry.setAttribute('buildup', wear)
  let last, time
  return (race) => {
    if (!race?.rubber || (race === last && Math.abs(race.time - time) < 0.5))
      return
    last = race
    time = race.time
    for (let i = 0; i <= n; i++) {
      const amount = Math.round(race.rubber[cells[i]] * 255)
      wear.array[2 * i] = wear.array[2 * i + 1] = amount
    }
    wear.needsUpdate = true
  }
}

// One unlit, packed mask for both ordinary slick tyre deposits (red) and
// intermittent heavy lock-ups (green). The two layers use different strengths
// on the straights and under braking. No additional road draw calls.
export function tyreDeposits() {
  const rng = random(52942)
  const map = painted(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.scale(w / 25, h / 74)
    ctx.translate(12.5, 0)
    for (let i = 0; i < 190; i++) {
      const x = (rng() + rng() + rng() - 1.5) * 1.85
      const start = rng() * 74
      const size = 7 + rng() * 41
      const drift = rng() * 0.85 - 0.425
      const heavy = i < 6
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.translate(x + s * 0.83, start)
        ctx.transform(1, 0, drift / size, 1, 0, 0)
        const thickness = 0.28 + rng() * 0.11
        const paint = ctx.createLinearGradient(0, 0, 0, size)
        const colour = heavy ? '#00ff00' : '#ff0000'
        paint.addColorStop(0, '#000')
        paint.addColorStop(0.18, colour)
        paint.addColorStop(0.55, colour)
        paint.addColorStop(1, '#000')
        ctx.fillStyle = paint
        for (let stripe = 0; stripe < 9; stripe++) {
          ctx.globalAlpha = (0.46 + rng() * 0.54) * (heavy ? 0.86 : 0.105)
          const pos = (stripe / 9 - 0.5) * thickness
          ctx.fillRect(pos, 0, thickness / 9, size)
          if (start + size > 74) {
            ctx.save()
            ctx.translate((drift * 74) / size, -74)
            ctx.fillRect(pos, 0, thickness / 9, size)
            ctx.restore()
          }
        }
        ctx.restore()
      }
    }
  })
  map.wrapT = T.RepeatWrapping
  map.colorSpace = T.NoColorSpace
  return map
}
