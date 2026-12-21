import * as T from 'three'
import { add, batch, paint, flat } from './materials.js'
import { frame } from './circuit.js'

// Track control vehicle and breakaway carbon shards. The vehicle tracks the
// same safety-car distance that governs the leader's pace.
export function trackside(scene) {
  const car = new T.Group()
  const body = paint(0xafd2d1, 0.22, 0.48),
    dark = paint(0x10131b, 0.29, 0.4)
  const red = flat(0xff1510)
  red.color.multiplyScalar(4)
  const beacon = flat(0xff9911)
  const box = (m, x, y, z, a, b, c) =>
    add(car, new T.BoxGeometry(a, b, c), m, x, y, z)
  box(body, 0, 0.49, 0, 1.9, 0.48, 4.25)
  box(dark, 0, 0.23, 0, 1.95, 0.09, 4.34)
  box(dark, 0, 0.97, 0.06, 1.68, 0.49, 2.18)
  box(body, 0, 1.21, 0.17, 1.64, 0.07, 1.76)
  box(beacon, 0, 1.3, 0.26, 1.22, 0.085, 0.19)
  box(dark, 0, 0.94, 1.97, 1.8, 0.055, 0.24)
  for (const s of [-1, 1]) {
    box(dark, s * 0.68, 0.83, 1.97, 0.06, 0.2, 0.11)
    box(red, s * 0.63, 0.62, 2.136, 0.54, 0.097, 0.028)
    box(body, s * 0.844, 0.92, 0.43, 0.055, 0.55, 0.072)
    box(body, s * 0.834, 0.962, -1, 0.06, 0.57, 0.1).rotation.x = 0.6
    box(dark, s * 0.979, 0.91, -0.87, 0.19, 0.1, 0.12)
    for (const z of [-1.4, 1.4]) {
      add(
        car,
        new T.CylinderGeometry(0.34, 0.34, 0.32, 20),
        dark,
        s * 0.85,
        0.34,
        z,
      ).rotation.z = Math.PI / 2
      add(
        car,
        new T.CylinderGeometry(0.217, 0.217, 0.33, 10),
        body,
        s * 0.85,
        0.34,
        z,
      ).rotation.z = Math.PI / 2
    }
  }
  batch(car)
  scene.add(car)
  const bits = new T.InstancedMesh(
    new T.BoxGeometry(0.117, 0.017, 0.083),
    dark,
    80,
  )
  bits.frustumCulled = false
  scene.add(bits)
  const item = new T.Object3D()
  return (r) => {
    car.visible = r.level === 3 && Number.isFinite(r.safetyD)
    if (car.visible) {
      const { p, t, angle } = frame(r.safetyD)
      car.position.copy(p)
      car.rotation.set(Math.asin(t.y), -angle, 0, 'YXZ')
      beacon.color.setRGB(r.time % 0.24 < 0.1 ? 10 : 0.8, 1.9, 0.018)
    }
    let count = 0
    for (const c of r.cars) {
      const age = r.time - c.hitUntil + 1
      if (!c.hitPoint || age > 1.65 || age < 0 || c.inactive) continue
      const { p, t, r: side } = frame(c.hitPoint.d)
      for (let j = 0; j < 4; j++) {
        item.position
          .copy(p)
          .addScaledVector(t, c.hitPoint.v * 0.29 * age)
          .addScaledVector(side, c.hitPoint.x + (j - 1.52) * age * 2)
        item.position.y += Math.max(
          0.035,
          0.32 + age * (3 + j * 0.9) - 6 * age * age,
        )
        item.rotation.set(12 * age, j + 7 * age, j * age * 8)
        item.updateMatrix()
        bits.setMatrixAt(count++, item.matrix)
      }
    }
    bits.count = count
    if (count) bits.instanceMatrix.needsUpdate = true
  }
}
