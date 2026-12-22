import * as T from 'three'
import { loadRacer } from './racer.js'
import asset from './aero.bin?url&inline'
import { add, paint } from './materials.js'

// Packed Blender geometry from tools/bodywork.py. Keep positions, normals and
// indices shared across the field. Only the colour attribute varies by team.
const material = paint(0xffffff, 0.32, 0.4, { vertexColors: true })
export async function loadAero() {
  const [bytes] = await Promise.all([
    fetch(asset).then((r) => r.arrayBuffer()),
    loadRacer(),
  ])
  const data = new DataView(bytes)
  if (data.getUint32(0) !== 0x41475031) throw Error('Unknown aero mesh version')
  let offset = 4
  const parts = Array.from({ length: 5 }, (_, part) => {
    const n = data.getUint32(offset, true),
      indices = data.getUint32(offset + 4, true)
    offset += 8
    const pos = new Float32Array(3 * n),
      norm = new Int8Array(3 * n),
      paintId = new Uint8Array(n)
    for (let i = 0; i < n; i++, offset += 10) {
      for (let j = 0; j < 3; j++) {
        pos[3 * i + j] = data.getInt16(offset + 2 * j, true) * 0.0001
        norm[3 * i + j] = data.getInt8(offset + 6 + j)
      }
      if (part === 1 || part === 2) pos[3 * i + 2] += 2.18
      paintId[i] = data.getUint8(offset + 9)
    }
    const position = new T.BufferAttribute(pos, 3)
    const normal = new T.BufferAttribute(norm, 3, true)
    const index = new T.BufferAttribute(
      new Uint16Array(bytes, offset, indices),
      1,
    )
    offset += 2 * indices
    const cache = new Map()
    return (team) => {
      if (!cache.has(team)) {
        const palette = [
          0x181b21,
          0x30343d,
          0x09090b,
          0xf4f4ed,
          0xa2a4aa,
          0xde9d45,
          team,
          0x645f59,
        ].map((hex) => new T.Color(hex))
        const tint = new Float32Array(3 * n)
        for (let i = 0; i < n; i++) palette[paintId[i]].toArray(tint, 3 * i)
        const g = new T.BufferGeometry()
        g.setAttribute('position', position)
        g.setAttribute('normal', normal)
        g.setAttribute('color', new T.BufferAttribute(tint, 3))
        g.setIndex(index)
        cache.set(team, g)
      }
      return cache.get(team)
    }
  })
  return (model, team) => {
    // Keep the two front wings articulated for flex, impact damage and loss.
    add(model.chassis, parts[0](team), material)
    for (const [i, wing] of model.chassis.front.entries()) {
      add(wing, parts[i + 1](team), material)
      const hub = add(model.group, parts[i + 3](team), material)
      model.wheels[i].upright = hub
    }
  }
}
