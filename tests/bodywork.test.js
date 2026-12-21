import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('Blender aero export has five complete indexed meshes with unit normals', () => {
  const file = readFileSync(new URL('../src/aero.bin', import.meta.url))
  assert.equal(file.toString('ascii', 0, 4), 'AGP1')
  let offset = 4
  const sizes = []
  for (let part = 0; part < 5; part++) {
    const vertices = file.readUInt32LE(offset)
    const indices = file.readUInt32LE(offset + 4)
    offset += 8
    assert.ok(vertices > 0 && vertices <= 65536)
    assert.ok(indices > 0 && indices % 3 === 0)
    sizes.push([vertices, indices])
    for (let i = 0; i < vertices; i++, offset += 10) {
      const length = Math.hypot(
        file.readInt8(offset + 6),
        file.readInt8(offset + 7),
        file.readInt8(offset + 8),
      )
      assert.ok(Math.abs(length - 127) < 1)
      assert.ok(file[offset + 9] < 8)
    }
    for (let i = 0; i < indices; i++, offset += 2) {
      assert.ok(file.readUInt16LE(offset) < vertices)
    }
  }
  assert.equal(offset, file.length)
  assert.deepEqual(sizes[1], sizes[2])
  assert.deepEqual(sizes[3], sizes[4])
})
