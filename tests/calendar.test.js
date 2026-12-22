import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { readCourse, roadMeshes } from '../src/circuits/ribbons.js'
import { landmarks, styleFor } from '../src/circuits/landmarks.js'
import { calendar } from '../src/circuits/index.js'
import { selectCircuit, frame, length, pace } from '../src/circuit.js'
test('ten closed circuits with continuous distance and valid braking advice', () => {
  const lengths = new Set()
  for (let i = 0; i < calendar.length; i++) {
    selectCircuit(i)
    lengths.add(length)
    assert.ok(frame(-0.001).p.distanceTo(frame(0.001).p) < 0.01)
    for (let d = 0; d < length; d += 5) {
      assert.ok(Number.isFinite(frame(d).bank))
      assert.ok(pace(d) > 5)
    }
  }
  selectCircuit()
  assert.equal(lengths.size, 10)
})
test('Blender roads align with every driving line including the lap seam', () => {
  const file = readFileSync(
    new URL('../src/circuits/venues.bin', import.meta.url),
  )
  const bytes = file.buffer.slice(
    file.byteOffset,
    file.byteOffset + file.byteLength,
  )
  for (const [i, venue] of calendar.entries()) {
    selectCircuit(i)
    const course = readCourse(bytes, venue.name, length)
    const scene = new T.Scene()
    const materials = Object.fromEntries(
      course.profiles.map(([name]) => [name, new T.MeshLambertMaterial()]),
    )
    const road = roadMeshes(scene, course, materials)
    const update = landmarks(scene, venue, styleFor(venue.theme))
    update(true)
    const attr = road.geometry.attributes.position
    assert.equal(attr.count, 2 * (course.count + 1))
    for (let k = 0; k <= course.count; k++) {
      const { p, r } = frame((k * length) / course.count)
      for (const j of [0, 1]) {
        const point = new T.Vector3().fromBufferAttribute(attr, 2 * k + j)
        assert.ok(
          point.distanceTo(p.clone().addScaledVector(r, j ? 7.6 : -7.6)) <
            0.002,
        )
      }
    }
    for (const child of scene.children) {
      child.geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(child.geometry.boundingSphere.radius))
    }
  }
  selectCircuit()
})
