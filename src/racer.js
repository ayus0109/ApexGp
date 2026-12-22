import * as T from 'three'
import pack from './racer.bin?url&inline'

// Both faces of the cambered DRS element carry the same sign. Give its
// forward-facing triangles their own UVs so the text reads from either end.
function wingFaces(g) {
  const index = g.index.array
  const p = g.attributes.position
  const mirrored = new Map()
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    const nz =
      (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) -
      (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))
    if (nz >= 0) continue
    for (let j = i; j < i + 3; j++) {
      const k = index[j]
      if (!mirrored.has(k)) mirrored.set(k, p.count + mirrored.size)
      index[j] = mirrored.get(k)
    }
  }
  for (const [name, attr] of Object.entries(g.attributes)) {
    const n = attr.itemSize
    const array = new attr.array.constructor((p.count + mirrored.size) * n)
    array.set(attr.array)
    for (const [from, to] of mirrored) {
      array.copyWithin(to * n, from * n, (from + 1) * n)
      if (name === 'uv') array[to * n] = 65535 - array[to * n]
    }
    g.setAttribute(name, new T.BufferAttribute(array, n, attr.normalized))
  }
}

// Compression matches tools/car.py. Share each indexed submesh across teams,
// varying only the colours of paint panels and the visor stripe.
let parts
export async function loadRacer() {
  if (parts) return
  const bytes = await (await fetch(pack)).arrayBuffer()
  const view = new DataView(bytes)
  if (view.getUint32(0) !== 0x52323730) throw Error('Invalid car pack')
  const result = {}
  let k = 8
  for (let b = 0; b < view.getUint32(4, true); b++) {
    const name = new TextDecoder()
      .decode(new Uint8Array(bytes, k, 12))
      .split('\0')[0]
    const n = view.getUint32(k + 12, true),
      m = view.getUint32(k + 16, true)
    k += 20
    const pos = new Float32Array(n * 3),
      norm = new Int8Array(n * 3),
      uv = new Uint16Array(n * 2),
      finish = new Uint8Array(n)
    for (let i = 0; i < n; i++, k += 14) {
      for (let j = 0; j < 3; j++) {
        pos[3 * i + j] = view.getInt16(k + j * 2, true) * 0.0001
        norm[3 * i + j] = view.getInt8(k + 6 + j)
      }
      finish[i] = view.getUint8(k + 9)
      uv[i * 2] = view.getUint16(k + 10, true)
      uv[i * 2 + 1] = view.getUint16(k + 12, true)
    }
    const index = new T.BufferAttribute(new Uint16Array(bytes, k, m), 1)
    k += 2 * m
    const position = new T.BufferAttribute(pos, 3),
      normal = new T.BufferAttribute(norm, 3, true),
      texcoord = new T.BufferAttribute(uv, 2, true)
    const cache = new Map()
    result[name] = (team, alternate = false) => {
      const key = team === undefined ? -1 : team + (alternate ? 0x1000000 : 0)
      if (cache.has(key)) return cache.get(key)
      const g = new T.BufferGeometry()
      g.setAttribute('position', position)
      g.setAttribute('normal', normal)
      g.setAttribute('uv', texcoord)
      if (team !== undefined) {
        const palette = [
          0x14171c,
          0x30343d,
          0x06070a,
          alternate ? 0x56d1ff : 0xf4f4ed,
          0x989fa9,
          0xff920d,
          team,
          0x72615b,
        ].map((hex) => new T.Color(hex))
        const colors = new Float32Array(3 * n)
        for (let i = 0; i < n; i++) palette[finish[i]].toArray(colors, i * 3)
        g.setAttribute('color', new T.BufferAttribute(colors, 3))
      }
      g.setIndex(name === 'Flap' ? index.clone() : index)
      if (name === 'Flap') wingFaces(g)
      cache.set(key, g)
      return g
    }
  }
  if (k !== bytes.byteLength) throw Error('Incomplete car pack')
  parts = result
}
export function racer(name, color, alternate) {
  return parts[name](color, alternate)
}
