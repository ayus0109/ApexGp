import { venue } from './circuit.js'
import { zones } from './power.js'
import * as T from 'three'
import { frame, position, length, track } from './circuit.js'
import { grid, lane } from './race.js'
import {
  matte,
  flat,
  painted,
  label,
  random,
  add,
  buffer,
} from './materials.js'
import { sunset, pavement } from './sunset.js'
import { rubberLine } from './asphalt.js'
import atlasURL from './paddock.webp'
import groveURL from './grove.webp'
import skyURL from './sky.webp'
import coursesURL from './circuits/venues.bin?url&inline'
import { readCourse, roadMeshes } from './circuits/ribbons.js'
import { landmarks, styleFor } from './circuits/landmarks.js'

const rng = random(34)
function grassSurface() {
  const map = painted(1024, 1024, (ctx, w, h) => {
    const data = ctx.createImageData(w, h)
    for (let j = 0; j < w * h; j++) {
      const x = (j % w) / w
      const l = (rng() - 0.5) * 55 + 7 * Math.sin(x * 63)
      data.data[j * 4] = 104 + l
      data.data[j * 4 + 1] = 119 + l
      data.data[j * 4 + 2] = 58 + l
      data.data[j * 4 + 3] = 255
    }
    ctx.putImageData(data, 0, 0)
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = rng() < 0.5 ? '#00000016' : '#ffffff12'
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 1.8, rng() * 7)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return matte(0xffffff, { map, side: T.DoubleSide })
}

function gridPaint(scene) {
  const noise = random(991)
  const map = painted(384, 768, (c, w, h) => {
    // Forward is up the bitmap. Use metres for the box and front axle locator.
    c.translate(w / 2, h * 0.6875)
    c.scale(w / 4, -h / 8)
    c.fillStyle = '#eeeede'
    c.fillRect(-1.55, 2.8, 3.1, 0.14)
    for (const side of [-1, 1]) {
      c.fillRect(side * 1.5 - 0.05, 1.55, 0.1, 1.25)
      c.fillStyle = '#ffc227'
      c.fillRect(side * 1.5 - 0.29, 1.68, 0.58, 0.095)
      c.fillStyle = '#eeeede'
    }
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 2700; i++)
      c.fillRect(noise() * 3.3 - 1.65, 1.52 + noise() * 1.45, 0.011, 0.017)
    c.globalCompositeOperation = 'source-over'
    for (const side of [-1, 1]) {
      const tread = c.createLinearGradient(0, -2.5, 0, 5.5)
      tread.addColorStop(0, '#0f0d1400')
      tread.addColorStop(0.1, '#0f0d1442')
      tread.addColorStop(0.34, '#0f0d1421')
      tread.addColorStop(1, '#0f0d1400')
      c.fillStyle = tread
      for (let i = 0; i < 56; i++) {
        c.globalAlpha = 0.2 + noise() * 0.45
        c.fillRect(
          side * 0.82 + (noise() + noise() - 1) * 0.37,
          -2.5,
          noise() * 0.072,
          8,
        )
      }
    }
  })
  const vertices = [],
    uv = [],
    indices = []
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j <= 4; j++) {
      const d = grid(i) - 2.5 + j * 2
      for (const edge of [-1, 1]) {
        const p = position(d, lane(i) + edge * 2, 0.014)
        vertices.push(p.x, p.y, p.z)
      }
      uv.push(0, j / 4, 1, j / 4)
      const k = i * 10 + j * 2
      if (j > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  const marking = matte(0xffffff, { map, transparent: true, depthWrite: false })
  add(scene, buffer(vertices, uv, indices), marking, 0, 0, 0, false)
}

export async function scenery(scene) {
  const loader = new T.TextureLoader()
  const [sky, grove, atlas, bytes] = await Promise.all([
    ...[skyURL, groveURL, atlasURL].map((url) => loader.loadAsync(url)),
    fetch(coursesURL).then((response) => response.arrayBuffer()),
  ])
  const course = readCourse(bytes, venue.name, length)
  const style = styleFor(venue.theme)
  grove.colorSpace = T.SRGBColorSpace
  sky.colorSpace = T.SRGBColorSpace
  const light = sunset(scene, sky)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 8
  const road = pavement(),
    grass = grassSurface()
  const street = venue.theme === 'street' || venue.theme === 'neon'
  if (style.ground) grass.color.setHex(style.ground)
  if (venue.theme === 'mesa') grass.color.setHex(0xdf9453)
  if (venue.theme === 'moor') grass.color.setHex(0xaccded)
  const white = matte(0xf5f5ea),
    metal = matte(0x85878e),
    dark = matte(0x20232c),
    scarlet = matte(style.accent)
  const kerbTex = painted(256, 1024, (c, w, h) => {
    c.fillStyle = style.kerb
    c.fillRect(0, 0, w, h / 2)
    c.fillStyle = '#f6f6ec'
    c.fillRect(0, h / 2, w, h / 2)
    for (let j = 0; j < 24; j++) {
      const y = (j * h) / 24
      const relief = c.createLinearGradient(0, y, 0, y + h / 24)
      relief.addColorStop(0, '#10091687')
      relief.addColorStop(0.14, '#10091610')
      relief.addColorStop(0.91, '#ffffff16')
      relief.addColorStop(1, '#ffedd763')
      c.fillStyle = relief
      c.fillRect(0, y, w, h / 24)
      c.fillStyle = '#16121966'
      c.fillRect(0, y, w, 2)
      c.fillStyle = '#ffffff67'
      c.fillRect(0, y + 2, w, 3)
    }
    for (let i = 0; i < 48000; i++) {
      c.fillStyle = rng() < 0.62 ? '#19171e36' : '#e3ccae33'
      c.fillRect(rng() * w, rng() * h, 1 + rng() * 2, rng() * 6)
    }
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = '#0d0d1a0d'
      c.fillRect(rng() ** 2 * w, rng() * h, 1 + rng() * 5, rng() * 220)
    }
  })
  kerbTex.wrapT = T.RepeatWrapping
  const kerb = matte(0xffffff, { map: kerbTex })
  const meshTex = painted(128, 128, (c, w, h) => {
    c.strokeStyle = '#3b3b41'
    c.lineWidth = 1.4
    for (let i = -128; i < 256; i += 16) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i + 128, h)
      c.moveTo(i, h)
      c.lineTo(i + 128, 0)
      c.stroke()
    }
  })
  meshTex.wrapS = meshTex.wrapT = T.RepeatWrapping
  const fence = matte(0xffffff, {
    map: meshTex,
    transparent: true,
    depthWrite: false,
  })
  const signs = [
    ['APEX   GP', '#191d28'],
    ['VELOCITY', '#c71426'],
    ['NORTHSTAR', '#18355d'],
    ['SOLAR  27', '#ffca19', '#14141b'],
  ].map((args) => {
    const map = label(...args)
    const { width, height } = map.image
    const c = map.image.getContext('2d')
    const grime = c.createLinearGradient(0, 0, 0, height)
    grime.addColorStop(0, '#fff1')
    grime.addColorStop(0.08, '#0000')
    grime.addColorStop(0.65, '#13101a09')
    grime.addColorStop(1, '#100e1b94')
    c.fillStyle = grime
    c.fillRect(0, 0, width, height)
    c.strokeStyle = '#17142188'
    c.lineWidth = 6
    c.strokeRect(0, 0, width, height)
    for (const x of [11, width - 11])
      for (const y of [10, height / 2, height - 10]) {
        c.fillStyle = '#0b0c1288'
        c.fillRect(x - 3, y - 2, 7, 7)
        c.fillStyle = '#c5c5ccba'
        c.fillRect(x - 2, y - 2, 4, 4)
      }
    return matte(0xffffff, { map })
  })
  function strip(
    mat,
    xa,
    ya,
    xb,
    yb,
    repeat = 6,
    start = 0,
    end = length,
    across = 1,
  ) {
    const count = Math.ceil((end - start) / 2),
      verts = [],
      uv = [],
      ids = []
    for (let i = 0; i <= count; i++) {
      const d = start + ((end - start) * i) / count
      const { p, r } = frame(d)
      for (const [x, y] of [
        [xa, ya],
        [xb, yb],
      ])
        verts.push(p.x + x * r.x, p.y + y, p.z + x * r.z)
      uv.push(0, d / repeat, across, d / repeat)
      const j = i * 2
      if (i > 0) ids.push(j - 2, j - 1, j, j, j - 1, j + 1)
    }
    mat.side = T.DoubleSide
    return add(scene, buffer(verts, uv, ids), mat, 0, 0, 0, false)
  }
  const turf = matte(style.turf)
  const surfaceMesh = roadMeshes(scene, course, {
    Road: road,
    Kerb: kerb,
    Grass: grass,
    Turf: turf,
    Steel: metal,
    Fence: fence,
  })
  const updateRubber = rubberLine(surfaceMesh.geometry)
  // frame() wraps negative distances. The lane only needs one continuous strip.
  const laneMat = matte(0xe7e7ef, { map: road.map })
  const pit = strip(laneMat, 7.4, 0.075, 11.85, 0.075, 32, -201, 160)
  const laneUV = pit.geometry.getAttribute('uv')
  for (let i = 0; i < laneUV.count; i++)
    laneUV.setX(i, 0.35 + laneUV.getX(i) * 0.3)
  strip(white, 8.15, 0.085, 8.26, 0.085, 6, -113, 84)
  strip(white, 8.9, 0.09, 11.36, 0.09, 6, -41, -40.82)
  strip(white, 8.9, 0.09, 11.36, 0.09, 6, -35, -34.82)
  const blocks = new Map()
  const obj = new T.Object3D()
  function block(mat, d, x, y, w, h, l, tilt = 0, rot = 0) {
    const { p, r, angle } = frame(d)
    obj.position.copy(p).addScaledVector(r, x)
    obj.position.y += y
    obj.rotation.set(0, -angle + rot, tilt, 'YXZ')
    obj.scale.set(w, h, l)
    obj.updateMatrix()
    if (!blocks.has(mat)) blocks.set(mat, [])
    blocks.get(mat).push(obj.matrix.clone())
  }
  const trees = []
  // Follow the rail instead of intersecting the inside of tight corners with
  // eight-metre straight boxes. Each sponsor shares one indexed mesh per lap.
  const panels = signs.map(() => ({ vertices: [], uv: [], indices: [] }))
  const panelCount = Math.round(length / 8)
  const span = length / panelCount
  for (const side of [-1, 1]) {
    const s = side
    for (let d = 0; d < length; d += 5.5)
      block(metal, d, s * 12, 1.6, 0.093, 3.2, 0.1)
    for (let i = 0; i < panelCount; i++) {
      const d = i * span
      if (d % 220 >= 89 && d >= 96 && d <= length - 80) continue
      const index =
        (Math.floor((d + 80) / 110) + (s < 0 ? 1 : 0)) % signs.length
      const { vertices, uv, indices } = panels[index]
      for (let j = 0; j <= 4; j++) {
        const k = vertices.length / 3
        const p = position(d - s * span * (j / 4 - 0.5), s * 11.74)
        vertices.push(p.x, p.y - 0.02, p.z, p.x, p.y + 1.13, p.z)
        uv.push(j / 4, 0, j / 4, 1)
        if (j) indices.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
    }
    for (let i = 0; i < 570; i++) {
      const d = rng() * length
      if (d < 270 || d > length - 230) continue
      if (street || (style.sparse && i % style.sparse !== 0)) continue
      const x = 28 + rng() * 29,
        size = (10 + rng() * 14) * (0.72 + 0.28 * Math.sin(d * 0.008))
      const p = position(d, s * x, -2)
      if (
        track.some(
          ({ p: q }, i) => i % 16 === 0 && p.distanceToSquared(q) < 825,
        )
      )
        continue
      for (const rot of [0, Math.PI / 2]) {
        obj.position.copy(p)
        obj.position.y += size / 2
        obj.scale.set(size * 1.34, size, 1)
        obj.rotation.set(0, rot + rng() * 0.5, 0)
        obj.updateMatrix()
        trees.push(obj.matrix.clone())
      }
    }
  }
  panels.forEach(({ vertices, uv, indices }, i) =>
    add(scene, buffer(vertices, uv, indices), signs[i], 0, 0, 0, false),
  )
  const forest = new T.InstancedMesh(
    new T.PlaneGeometry(),
    flat(0xe1edff, { map: grove, side: T.DoubleSide, alphaTest: 0.52 }),
    trees.length,
  )
  // Limit instanced batches to nearby scenery without multiplying draw calls.
  const clusters = []
  function cull(mesh, matrices, radius) {
    if (matrices.length < 75) return
    mesh.frustumCulled = false
    const groups = new Map()
    for (const m of matrices) {
      const x = Math.round(m.elements[12] / 72) * 72,
        z = Math.round(m.elements[14] / 72) * 72
      const k = x + ',' + z
      if (!groups.has(k)) groups.set(k, { x, z, list: [] })
      groups.get(k).list.push(m)
    }
    clusters.push({ mesh, groups, radius })
  }
  trees.forEach((t, i) => forest.setMatrixAt(i, t))
  cull(forest, trees, 450)
  scene.add(forest)
  gridPaint(scene)
  for (let i = 0; i < 48; i++)
    for (let j = 0; j < 3; j++)
      block(
        (i + j) % 2 ? dark : white,
        j * 0.3,
        i * 0.3 - 7.05,
        0.022,
        0.302,
        0.017,
        0.304,
      )
  const stands = atlas.clone()
  stands.repeat.y = 0.49
  stands.offset.y = 0.505
  const crowd = flat(0xdddfe8, { map: stands })
  const garages = atlas.clone()
  garages.repeat.y = 0.484
  garages.offset.y = 0.006
  const glass = flat(0xffffff, { map: garages })
  const flags = matte(0xffffff, {
    map: painted(128, 96, (c) => {
      style.flags.forEach((col, i) => {
        c.fillStyle = col
        c.fillRect(0, 32 * i, 128, 32)
      })
    }),
  })
  for (let j = -7; j < 9; j++) {
    const d = j * 21
    block(dark, d, -21, 1.25, 12, 2.5, 20.92)
    block(metal, d, -25.48, 6.2, 0.12, 11.63, 20.98)
    for (const s of [-1, 1])
      block(metal, d + s * 10.24, -22.1, 3.8, 0.113, 6.7, 0.113)
    block(crowd, d, -20, 6.3, 21, 13, 0.25, 0, Math.PI / 2)
    const bank = blocks.get(crowd).at(-1)
    bank.decompose(obj.position, obj.quaternion, obj.scale)
    obj.rotateX(-0.966)
    obj.updateMatrix()
    bank.copy(obj.matrix)
    block(metal, d, -25, 6.3, 0.26, 12.6, 0.34)
    block(metal, d, -15, 6.15, 0.16, 12.3, 0.16)
    block(dark, d, -20, 12.21, 14, 0.34, 0.22, 0.11)
    block(dark, d, -15.74, 11.54, 0.18, 2.51, 0.19, -0.75)
    block(white, d, -20, 12.55, 15, 0.33, 20.96, 0.11)
    block(scarlet, d, -12.6, 13.34, 0.27, 0.6, 21)
    block(dark, d, -14, 2, 21, 1.81, 0.28, 0, Math.PI / 2)
    block(scarlet, d, -13.84, 2.8, 0.06, 0.15, 21)
    for (const z of [-7, 0, 7])
      block(metal, d + z, -13.83, 2.05, 0.07, 1.6, 0.12)
    block(metal, d, -14, 4, 0.06, 8, 0.06)
    block(flags, d + 1.23, -14, 7.05, 2.5, 1.55, 0.042, 0, Math.PI / 2 + 0.33)
    block(white, d, 23, 4.8, 14, 9.6, 20.95)
    block(glass, d, 15.93, 5, 20.98, 10, 0.12, 0, -Math.PI / 2)
    for (const level of [3.36, 6.65, 10]) {
      block(dark, d, 15.55, level, 1.1, 0.14, 21)
      block(metal, d, 15.1, level + 0.1, 0.08, 0.11, 21)
    }
    for (const n of [-10.45, -3.5, 3.5])
      block(metal, d + n, 15.8, 1.68, 0.35, 3.36, 0.28)
    block(scarlet, d, 15.35, 10.12, 2.5, 0.18, 21)
    if (j % 2 === 0) {
      block(metal, d, 16, 11.86, 0.08, 3.5, 0.08)
      block(flags, d + 1.31, 16, 12.73, 2.6, 1.54, 0.04, 0, Math.PI / 2 + 0.54)
    }
  }
  const eventLogo = matte(0xffffff, {
    map: label(venue.name.toUpperCase(), '#121a27', '#fff'),
  })
  for (const [i, d] of [
    0,
    203,
    ...[0.21, 0.37, 0.54, 0.73, 0.88].map((u) => length * u),
  ].entries()) {
    for (const side of [-1, 1]) block(metal, d, side * 11.4, 3, 0.5, 6, 1.25)
    block(dark, d, 0, 6.85, 24, 2.5, 1.25)
    block(i ? signs[i % 4] : eventLogo, d, 0, 6.85, 12, 2.45, 1.32)
    for (const s of [-1, 1]) {
      block(metal, d + s * 0.61, 0, 5.52, 23.1, 0.15, 0.14)
      block(metal, d + s * 0.61, 0, 8.19, 23.1, 0.12, 0.16)
      for (let x = -10; x < 11; x += 2)
        block(metal, d + s * 0.62, x, 5.58, 0.09, 0.32, 0.1)
    }
    for (const s of [-1, 1]) block(scarlet, d, 8.9 * s, 6.85, 5.75, 2.46, 1.31)
  }
  // Lattice towers, floodlights, service tents and marshals' posts.
  const bulb = flat(0xffffff)
  const pitLight = flat(0xffffff)
  for (let j = -7; j < 9; j++) {
    for (const side of [-1, 1]) {
      block(
        pitLight,
        j * 21,
        side < 0 ? -13.1 : 14.35,
        side < 0 ? 12.3 : 10.01,
        0.19,
        0.14,
        18.5,
      )
    }
  }
  const lamps = []
  const pools = [
    new T.PointLight(0xeef6ff, 0, 45),
    new T.PointLight(0xc5ddff, 0, 45),
  ]
  scene.add(...pools)
  bulb.color.setRGB(3, 2.51, 1.8)
  for (let d = 0; d < length; d += 45) {
    const side = Math.floor(d / 45) % 2 === 0 ? -1 : 1
    const pit = d < 202 || d > length - 170
    const x = side * (pit ? 14 : 16.4),
      height = pit ? 16 : 10
    lamps.push(position(d, x, height))
    block(metal, d, x, height / 2, 0.17, height, 0.17)
    block(dark, d, x, height, 3.45, 1, 0.19, 0, side * Math.PI * 0.36)
    for (let j = -2; j <= 2; j++) {
      const a = side * Math.PI * 0.36
      block(
        bulb,
        d + 0.628 * j * Math.sin(a) - 0.11 * Math.cos(a),
        x + 0.628 * j * Math.cos(a) + 0.11 * Math.sin(a),
        height,
        0.52,
        0.66,
        0.035,
        0,
        a,
      )
    }
    if (pit) continue
    block(metal, d, x, 1.2, 3, 2.4, 4)
    block(dark, d, x, 2.4, 3.3, 0.15, 4.3)
    block(
      glass,
      d,
      x - side * 1.51,
      1.6,
      3.85,
      1.07,
      0.1,
      0,
      (-side * Math.PI) / 2,
    )
    for (const offset of [7, 11.3, 15.6]) {
      block(white, d + offset, x, 2.45, 4, 0.18, 4)
      for (const col of [-1, 1]) {
        block(white, d + offset, x + col, 2.91, 2.23, 0.15, 4, -col * 0.46)
        block(metal, d + offset - 1.94, x + col * 1.91, 1.2, 0.074, 2.4, 0.074)
      }
    }
  }
  const gravel = matte(0xb7a284)
  const drs = matte(0xffffff, { map: label('DRS', '#fefefe', '#161824', 2) })
  for (const [, start, end] of zones()) {
    block(drs, start, 11.55, 2.25, 2, 1, 0.14)
    block(metal, start, 11.55, 1, 0.09, 2, 0.09)
    block(white, end, 0, 0.014, 14, 0.01, 0.14)
  }
  if (street) {
    const windows = painted(256, 512, (c) => {
      c.fillStyle = '#0b172e'
      c.fillRect(0, 0, 256, 512)
      for (let y = 0; y < 512; y += 18)
        for (let x = 0; x < 256; x += 16) {
          c.fillStyle =
            rng() < 0.27 ? (rng() < 0.7 ? '#eed197' : '#b0eeff') : '#1e3249'
          c.fillRect(x + 2, y + 3, 11, 10)
        }
    })
    const tower = flat(0xffffff, { map: windows })
    for (let d = 212; d < length - 210; d += 41)
      for (const side of [-1, 1]) {
        const h = 18 + 58 * rng()
        block(tower, d, side * (41 + 14 * rng()), h / 2, 24, h, 32)
        block(scarlet, d, side * 11.3, 0.75, 0.8, 1.5, 41)
      }
  }
  const boards = [150, 100, 50].map((dist) => [
    dist,
    matte(0xffffff, { map: label(String(dist), '#fff', '#050613', 1.6) }),
  ])
  for (let d = 150; d < length; d += 10) {
    const k = frame(d).bend
    if (Math.abs(k) < 0.011) continue
    if (!street) {
      const side = -Math.sign(k)
      strip(gravel, side * 9.15, 0.027, side * 11.83, 0.027, 4, d - 5, d + 32)
      for (let j = 0; j < 3; j++)
        block(scarlet, d + 4 * j, -side * 8.75, 0.4, 0.15, 0.8, 0.15)
    }
    for (const [dist, m] of boards) {
      block(m, d - dist, -Math.sign(k) * 13.55, 3.83, 1.95, 1.02, 0.084)
      block(metal, d - dist, -Math.sign(k) * 13.55, 1.72, 0.085, 3.51, 0.085)
    }
    d += 180
  }
  for (const [m, matrices] of blocks) {
    const set = new T.InstancedMesh(new T.BoxGeometry(), m, matrices.length)
    matrices.forEach((matrix, i) => set.setMatrixAt(i, matrix))
    set.castShadow = matrices.length < 160
    set.receiveShadow = true
    cull(set, matrices, 375)
    scene.add(set)
  }
  const updateLandmarks = landmarks(scene, venue, style)
  const seen = new T.Vector3(9999, 0, 0)
  const update = (camera, p, weather = 0, race) => {
    updateRubber(race)
    road.userData.water.moisture.value = race?.water ?? Number(weather > 0)
    if (seen.distanceToSquared(p) > 24 * 24) {
      seen.copy(p)
      for (const { mesh, groups, radius } of clusters) {
        let n = 0
        for (const g of groups.values()) {
          if ((g.x - p.x) ** 2 + (g.z - p.z) ** 2 > radius * radius) continue
          for (const m of g.list) mesh.setMatrixAt(n++, m)
        }
        mesh.count = n
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    light(camera, p, weather)
    const night = weather === 2
    updateLandmarks(night)
    eventLogo.emissive.setHex(night ? 0x101524 : 0)
    forest.material.color.setHex([0xe1edff, 0x9caeb7, 0x293454][weather])
    crowd.color.setHex([0xdddfe8, 0xbfc8dd, 0x7e90b9][weather])
    pitLight.color.setRGB(...(night ? [10, 13, 17] : [0.41, 0.43, 0.47]))
    bulb.color.setRGB(...(night ? [19, 23, 26] : [3, 2.51, 1.8]))
    for (const m of signs) m.emissive.setHex(night ? 0x101524 : 0)
    let first,second
    if(night){
      let near=Infinity,next=Infinity
      for(const point of lamps){
        const d=point.distanceToSquared(p)
        if(d<near) {
          second=first
          next=near
          first=point
          near=d
        } else if(d<next) {
          second=point
          next=d
        }
      }
    }
    pools.forEach((lamp, i) => {
      lamp.visible = night
      if (night) {
        lamp.position.copy(i ? second : first)
        lamp.intensity =
          940 *
          Math.min(1, Math.max(0, (36 - lamp.position.distanceTo(p)) / 10))
      }
    })
  }
  update.surface = surfaceMesh
  return update
}
