import * as T from 'three'
import { clamp, length, pace, position, track, wrap } from './circuit.js'
import { flat } from './materials.js'

// Spread each corner's approach and exit across the track. The line crosses
// from the outside to the apex and unwinds as curvature falls away.
const n = Math.ceil(length / 3)
const spacing = length / n
const offsets = Array.from({ length: n }, (_, i) => {
  let x = 0
  for (let j = -18; j <= 18; j += 2) {
    const bend =
      track[Math.floor((wrap(i * spacing + j) / length) * track.length)].bend
    x += clamp(bend * 58, -1, 1)
  }
  return x / 19
})
const at = (i) => offsets[(i + n) % n]
const route = offsets.map((v, i) =>
  clamp(v * 10 - 5 * at(i + 19) - 4 * at(i - 18), -4.75, 4.75),
)
export function racingLine(scene) {
  const count = 52
  const paint = flat(0xffffff, {
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
    side: T.DoubleSide,
  })
  const tile = new T.PlaneGeometry(1, 1)
  const marks = new T.InstancedMesh(tile, paint, count)
  marks.frustumCulled = false
  scene.add(marks)
  const dummy = new T.Object3D(),
    tint = new T.Color()
  const guide = route.map((x, i) => {
    const a = position(i * spacing, x, 0.036)
    const b = position((i + 1) * spacing, route[(i + 1) % n], 0.036)
    const dir = b.clone().sub(a)
    dummy.position.lerpVectors(a, b, 0.5)
    dummy.rotation.set(
      -Math.PI / 2 + Math.asin(dir.y / dir.length()),
      -Math.atan2(dir.x, -dir.z),
      0,
      'YXZ',
    )
    dummy.scale.set(0.68, dir.length() * 0.81, 1)
    dummy.updateMatrix()
    return {
      matrix: dummy.matrix.clone(),
      target: [false, true].map((wet) => pace(i * spacing + 14, 28, wet)),
    }
  })
  return (race) => {
    marks.visible = !!race.options.line
    if (!marks.visible) return
    const start = Math.floor(wrap(race.player.d) / spacing)
    for (let j = 0; j < count; j++) {
      const { matrix, target } = guide[(start + j) % n]
      const excess = race.player.v - target[+race.wet]
      marks.setMatrixAt(j, matrix)
      if (race.options.line === 2 && target[+race.wet] > 75) {
        dummy.scale.setScalar(0)
        dummy.updateMatrix()
        marks.setMatrixAt(j, dummy.matrix)
      }
      marks.setColorAt(
        j,
        tint.setHex(excess > 0 ? 0xff1726 : excess > -7 ? 0xffcc00 : 0x09f398),
      )
    }
    marks.instanceMatrix.needsUpdate = marks.instanceColor.needsUpdate = true
  }
}
