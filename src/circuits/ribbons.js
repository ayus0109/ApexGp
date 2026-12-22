import * as T from 'three'

// The Blender pack stores actual mesh coordinates for both road edges and
// shares the same adjacent kerb/rail cross-sections across every venue.
export function readCourse(bytes, name, length) {
  const data = new DataView(bytes)
  const ascii = (pos, n) =>
    new TextDecoder().decode(new Uint8Array(bytes, pos, n)).split('\0')[0]
  if (ascii(0, 4) !== 'GPV1') throw Error('Unsupported course mesh')
  const profiles = []
  let cursor = 8
  for (let i = 0; i < data.getUint16(4, true); i++) {
    profiles.push([
      ascii(cursor, 8),
      ...Array.from(new Float32Array(bytes, cursor + 8, 6)),
    ])
    cursor += 32
  }
  for (let i = 0; i < data.getUint16(6, true); i++) {
    const title = ascii(cursor, 24),
      count = data.getUint32(cursor + 24, true),
      meters = data.getFloat32(cursor + 28, true)
    cursor += 32
    if (title !== name) {
      cursor += 12 * count
      continue
    }
    if (Math.abs(meters - length) > 0.002 || count !== Math.ceil(length / 2))
      throw Error('Rebuild Blender road for ' + name)
    const vertices = new Float32Array((count + 1) * 6)
    const coord = new Int32Array(6)
    for (let n = 0; n < count * 6; n++) {
      coord[n % 6] += data.getInt16(cursor + 2 * n, true)
      vertices[n] = coord[n % 6] * 0.001
    }
    vertices.copyWithin(6 * count, 0, 6)
    return { profiles, count, vertices, length }
  }
  throw Error('Missing course geometry for ' + name)
}

export function roadMeshes(scene, course, palette) {
  const { profiles, vertices, count, length } = course
  const materials = new Map()
  let surface
  for (const [type, a, h, b, k, repeat, across] of profiles) {
    const material = palette[type]
    if (!materials.has(material)) materials.set(material, [])
    for (const sign of type === 'Road' ? [1] : [-1, 1]) {
      materials.get(material).push([sign * a, h, sign * b, k, repeat, across])
    }
  }
  for (const [mat, sections] of materials) {
    const size = sections.length * (count + 1) * 2
    const pos = new Float32Array(size * 3),
      uv = new Float32Array(size * 2)
    const idx = new Uint16Array(count * 6 * sections.length)
    for (const [part, [a, h, b, k, repeat, across]] of sections.entries()) {
      const base = 2 * (count + 1) * part
      for (let j = 0; j <= count; j++) {
        const m = j * 6
        const x = vertices[m],
          z = vertices[m + 2]
        const rx = (vertices[m + 3] - x) / 15.2,
          rz = (vertices[m + 5] - z) / 15.2
        const i = base + j * 2
        if (mat === palette.Road) {
          for (let n = 0; n < 6; n++) pos[3 * i + n] = vertices[m + n]
        } else {
          pos[3 * i] = x + (a + 7.6) * rx
          pos[3 * i + 1] = vertices[m + 1] + h
          pos[3 * i + 2] = z + (a + 7.6) * rz
          pos[3 * i + 3] = x + (b + 7.6) * rx
          pos[3 * i + 4] = vertices[m + 4] + k
          pos[3 * i + 5] = z + (b + 7.6) * rz
        }
        uv[2 * i + 2] = across
        uv[2 * i + 1] = uv[2 * i + 3] =
          (j / count) * (repeat ? length / repeat : 106)
        if (j === count) continue
        const n = 6 * (part * count + j)
        idx[n] = i
        idx[n + 1] = idx[n + 4] = i + 1
        idx[n + 2] = idx[n + 3] = i + 2
        idx[n + 5] = i + 3
      }
    }
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.BufferAttribute(pos, 3))
    mesh.setAttribute('uv', new T.BufferAttribute(uv, 2))
    mesh.setIndex(new T.BufferAttribute(idx, 1))
    mesh.computeVertexNormals()
    mat.side = T.DoubleSide
    const strip = new T.Mesh(mesh, mat)
    strip.receiveShadow = true
    scene.add(strip)
    if (mat === palette.Road) surface = strip
  }
  return surface
}
