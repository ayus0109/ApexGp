import * as T from 'three'
import { finish, livery, rearAssembly, lights } from './aero.js'
import {
  random,
  paint,
  flat,
  add,
  painted,
  label,
  batch,
  buffer,
  smudge,
} from './materials.js'

const carbon = paint(0x13151c, 0.38, 0.39),
  dark = paint(0x08090c, 0.74),
  alloy = paint(0x777980, 0.27, 0.74)
const white = paint(0xf3f3ed, 0.27, 0.36)

const rubber = painted(512, 256, (c, w, h) => {
  const rand = random(75)
  c.fillStyle = '#15171e'
  c.fillRect(0, 0, w, h)
  for (let y = 0; y < 256; y++) {
    c.fillStyle = rand() < 0.5 ? '#82868e16' : '#07091360'
    c.fillRect(0, y, w, 1)
  }
  for (let i = 0; i < 16000; i++) {
    c.fillStyle = rand() < 0.5 ? '#acb3ca14' : '#05070c33'
    c.fillRect(rand() * w, rand() * h, 1 + rand() * 9, 1)
  }
})
const tyre = paint(0xffffff, 0.59, 0.14, {
  map: rubber,
  bumpMap: rubber,
  bumpScale: 0.005,
})
const carbonPrint = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#0c0f13'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#232631'
  for (let i = 0; i < 64; i++)
    for (let j = 0; j < 32; j++) c.fillRect(i * 4, j * 8 + (i % 2) * 4, 4, 4)
})
const composite = paint(0xffffff, 0.34, 0.35, { map: carbonPrint })
// The halo's UV runs continuously from the left shoulder to the right.
function haloFinish(color) {
  const map = painted(2048, 192, (ctx, w, h) => {
    ctx.fillStyle = '#14171c'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#252930'
    for (let x = 0; x < w; x += 5)
      for (let y = -15; y < h; y += 20) ctx.fillRect(x, y + (x % 20), 5, 9)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(w / 2, 0)
      ctx.scale(side, 1)
      ctx.fillStyle = '#' + new T.Color(color).getHexString()
      ctx.fillRect(314, 0, 710, h)
      ctx.fillRect(1, 0, 18, h)
      ctx.fillStyle = '#f5f2e8'
      ctx.fillRect(318, 0, 7, h)
      ctx.fillRect(27, 0, 4, h)
      for (let j = 0; j < 4; j++) {
        ctx.fillRect(336 + j * 13, 0, 9 - j * 2, h)
      }
      ctx.fillStyle = '#121316'
      ctx.fillRect(422, 0, 151, h)
      ctx.fillRect(756, 0, 268, h)
      ctx.fillStyle = '#f1ede3'
      for (let y = 7; y < h; y += 48) {
        for (let j = 0; j < 3; j++) {
          ctx.beginPath()
          const x = 448 + j * 29
          ctx.moveTo(x, y)
          ctx.lineTo(x + 20, y)
          ctx.lineTo(x + 34, y + 26)
          ctx.lineTo(x + 14, y + 26)
          ctx.fill()
        }
      }
      ctx.restore()
    }
  })
  return paint(0xffffff, 0.29, 0.29, { map })
}
const light = flat(0xffffff, {
  map: painted(64, 96, (ctx, w, h) => {
    ctx.fillStyle = '#590211'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = '#ff1224'
        ctx.fillRect(i * 16 + 1, j * 16 + 1, 14, 14)
        ctx.fillStyle = '#ffb496'
        ctx.fillRect(i * 16 + 4, j * 16 + 4, 8, 8)
      }
  }),
})
const decal = paint(0xffffff, 0.3, 0.24, {
  map: label('V E L O X', null, 'white', 5),
  alphaTest: 0.35,
})
const visor = paint(0xff900e, 0.12, 0.8)
const shadow = flat(0xffffff, {
  map: smudge(),
  transparent: true,
  depthWrite: false,
})
const wheelFace = paint(0xffffff, 0.47, 0.18, {
  map: painted(512, 512, (c) => {
    c.fillStyle = '#19191c'
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    for (const [r, col, width] of [
      [242, '#2c2b2d', 7],
      [219, '#ffca22', 4],
      [168, '#e4b326', 5],
      [154, '#060609', 13],
      [143, '#434147', 4],
      [57, '#090911', 6],
      [30, '#aeafb5', 8],
    ]) {
      c.lineWidth = width
      c.strokeStyle = col
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * Math.PI)
      c.stroke()
    }
    c.fillStyle = '#ffca22'
    c.font = 'italic 1000 36px Arial'
    c.textAlign = 'center'
    for (let j = 0; j < 2; j++) {
      c.rotate(-0.46)
      for (const ch of 'V E L O X') {
        c.fillText(ch, 0, -181)
        c.rotate(0.115)
      }
      c.rotate(Math.PI - 0.575)
    }
  }),
})
const logo = paint(0xffffff, 0.33, 0.3, {
  map: label('27', null, 'white', 1.5),
  alphaTest: 0.4,
})
const wetRubber = painted(512, 256, (ctx, w, h) => {
  ctx.drawImage(rubber.image, 0, 0)
  ctx.strokeStyle = '#03050a'
  ctx.lineWidth = 5
  for (let k = -1; k <= 24; k++) {
    for (const s of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo((k * w) / 24, 128)
      ctx.lineTo((k * w) / 24 + 16, 128 + s * 31)
      ctx.lineTo((k * w) / 24 + 29, 128 + s * 104)
      ctx.stroke()
    }
  }
  for (const y of [68, 109, 147, 188]) {
    ctx.fillStyle = '#030407'
    ctx.fillRect(0, y, w, 6)
  }
})
const drySide = wheelFace.map
const wetSide = painted(512, 512, (ctx, w, h) => {
  ctx.drawImage(drySide.image, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > data[i + 2] * 1.3) {
      data[i + 2] = data[i]
      data[i + 1] *= 0.87
      data[i] *= 0.05
    }
  }
  ctx.putImageData(pixels, 0, 0)
})
// Each car keeps its own sidewall compound throughout weather changes.
const faces = [0xff2339, 0xf9c928, 0xfafafa, 0x47e061, 0x16aeff].map(
  (rgb, i) => {
    const m = wheelFace.clone()
    m.map =
      i === 1
        ? drySide
        : i === 4
          ? wetSide
          : painted(512, 512, (ctx, w, h) => {
              ctx.drawImage(drySide.image, 0, 0)
              const img = ctx.getImageData(0, 0, w, h),
                px = img.data
              for (let j = 0; j < px.length; j += 4)
                if (px[j] > px[j + 2] * 1.3) {
                  px[j] = rgb >> 16
                  px[j + 1] = (rgb >> 8) & 255
                  px[j + 2] = rgb & 255
                }
              ctx.putImageData(img, 0, 0)
            })
    return m
  },
)
const wetTyre = tyre.clone()
wetTyre.map = wetTyre.bumpMap = wetRubber
wetTyre.roughness = 0.37
export function fitTyres(model, compound) {
  if (model.compound === compound) return
  model.compound = compound
  for (const wheel of model.wheels) {
    wheel.tread.material = compound >= 3 ? wetTyre : tyre
    wheel.face.material = faces[compound]
  }
}
const axis = new T.Vector3(0, 1, 0)
function wheel(width) {
  const g = new T.Group()
  const profile = [
    [0.28, -0.5],
    [0.33, -0.492],
    [0.356, -0.45],
    [0.365, -0.36],
    [0.365, 0.36],
    [0.356, 0.45],
    [0.33, 0.492],
    [0.28, 0.5],
  ].map(([r, x]) => new T.Vector2(r, x * width))
  add(g, new T.LatheGeometry(profile, 48), tyre).rotation.z = Math.PI / 2
  for (const s of [-1, 1])
    add(
      g,
      new T.CircleGeometry(0.356, 48),
      wheelFace,
      s * width * 0.5,
    ).rotation.y = (s * Math.PI) / 2
  for (const s of [-1, 1]) {
    const rimX = s * (width * 0.5 + 0.001)
    add(g, new T.TorusGeometry(0.227, 0.006, 6, 40), alloy, rimX).rotation.y =
      Math.PI / 2
    add(g, new T.TorusGeometry(0.207, 0.012, 6, 40), carbon, rimX).rotation.y =
      Math.PI / 2
    add(
      g,
      new T.CylinderGeometry(0.043, 0.047, 0.029, 6),
      alloy,
      rimX,
    ).rotation.z = Math.PI / 2
    add(
      g,
      new T.CylinderGeometry(0.032, 0.032, 0.032, 12),
      dark,
      rimX,
    ).rotation.z = Math.PI / 2
  }
  batch(g)
  return g
}
const front = wheel(0.327),
  rear = wheel(0.414)
export function makeCar(color, hero, id) {
  const chassis = new T.Group()
  const group = new T.Group()
  chassis.add(group)
  const body = finish(color)
  const pod = livery(color, false)
  const hood = livery(color, true)
  const box = (m, x, y, z, w, h, l, slope = 0) => {
    const part = add(group, new T.BoxGeometry(w, h, l), m, x, y, z)
    part.rotation.x = slope
    return part
  }
  const oval = (m, x, y, z, w, h, l) => {
    const part = add(group, new T.SphereGeometry(1, 24, 18), m, x, y, z)
    part.scale.set(w, h, l)
  }
  const rod = (m, a, b, r = 0.023) => {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b)
    const part = add(
      group,
      new T.CylinderGeometry(r, r, u.distanceTo(v), 8),
      m,
      ...u.clone().lerp(v, 0.5).toArray(),
    )
    part.quaternion.setFromUnitVectors(axis, v.sub(u).normalize())
  }
  function loft(m, profiles, e = 0.73) {
    const vertices = [],
      uv = [],
      ids = [],
      n = hero ? 64 : 32
    const shape = (x) => Math.sign(x) * Math.pow(Math.abs(x), e)
    for (const [i, [z, w, y0, y1, mid = 0]] of profiles.entries()) {
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2
        vertices.push(
          mid + w * shape(Math.cos(a)),
          (y1 + y0) / 2 + ((y1 - y0) / 2) * shape(Math.sin(a)),
          z,
        )
        uv.push(j / n, i / (profiles.length - 1))
        const k = i * (n + 1) + j
        if (i && j) ids.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
      }
    }
    add(group, buffer(vertices, uv, ids), m)
  }
  loft(
    carbon,
    [
      [-1.48, 0.24, 0.13, 0.17],
      [-0.84, 0.78, 0.063, 0.15],
      [-0.59, 0.88, 0.054, 0.126],
      [1.22, 0.86, 0.055, 0.126],
      [1.5, 0.55, 0.08, 0.14],
      [2.31, 0.48, 0.14, 0.24],
    ],
    0.24,
  )
  loft(body, [
    [-2.76, 0.01, 0.2, 0.22],
    [-2.71, 0.112, 0.17, 0.27],
    [-2.32, 0.15, 0.15, 0.34],
    [-1.63, 0.193, 0.23, 0.49],
    [-0.99, 0.29, 0.19, 0.613],
    [-0.63, 0.359, 0.125, 0.648],
    [-0.54, 0.36, 0.12, 0.38],
    [0.19, 0.377, 0.12, 0.38],
    [0.31, 0.37, 0.12, 0.64],
    [0.68, 0.355, 0.12, 0.67],
    [1.31, 0.304, 0.115, 0.53],
    [1.9, 0.2, 0.2, 0.45],
    [2.15, 0.04, 0.27, 0.39],
  ])
  loft(hood, [
    [0.25, 0.12, 0.44, 0.82],
    [0.39, 0.228, 0.37, 1.015],
    [0.56, 0.217, 0.35, 1.02],
    [1.07, 0.175, 0.34, 0.873],
    [1.62, 0.12, 0.34, 0.685],
    [2.03, 0.068, 0.335, 0.54],
    [2.14, 0.028, 0.38, 0.416],
  ])
  loft(body, [
    [0.47, 0.01, 0.8, 1.02],
    [0.7, 0.015, 0.69, 1],
    [1.7, 0.013, 0.5, 0.796],
    [1.76, 0.01, 0.5, 0.55],
  ])
  oval(dark, 0, 0.906, 0.316, 0.127, 0.096, 0.076)
  box(carbon, 0, 1.074, 0.49, 0.029, 0.113, 0.038)
  box(body, 0, 1.127, 0.49, 0.36, 0.046, 0.061)
  box(dark, 0, 0.395, -0.17, 0.557, 0.067, 0.79)
  box(composite, 0, 0.486, -0.546, 0.555, 0.225, 0.05)
  for (const s of [-1, 1]) {
    oval(body, s * 0.316, 0.477, -0.127, 0.07, 0.17, 0.57)
    oval(carbon, s * 0.25, 0.51, -0.158, 0.046, 0.14, 0.484)
    rod(composite, [s * 0.242, 0.637, -0.538], [s * 0.24, 0.662, 0.16], 0.022)
  }
  const helmet = new T.Group()
  const before = group.children.length
  oval(white, 0, 0.741, -0.044, 0.155, 0.162, 0.162)
  oval(body, 0, 0.79, -0.043, 0.158, 0.117, 0.167)
  oval(id >= 10 ? visor : white, 0, 0.791, -0.042, 0.038, 0.119, 0.17)
  oval(carbon, 0, 0.795, -0.042, 0.012, 0.118, 0.171)
  oval(visor, 0, 0.759, -0.128, 0.16, 0.063, 0.098)
  for (const item of group.children.slice(before)) helmet.add(item)
  helmet.position.set(0, -0.017, 0.125)
  batch(helmet)
  group.add(helmet)
  group.helmet = helmet
  group.front = []
  const halo = new T.CatmullRomCurve3(
    [
      [-0.32, 0.63, 0.197],
      [-0.3, 0.816, -0.048],
      [-0.207, 0.855, -0.456],
      [0, 0.854, -0.556],
      [0.207, 0.855, -0.456],
      [0.3, 0.816, -0.048],
      [0.32, 0.63, 0.197],
    ].map((p) => new T.Vector3(...p)),
  )
  add(
    group,
    new T.TubeGeometry(halo, hero ? 68 : 38, 0.024, hero ? 16 : 8),
    hero ? haloFinish(color) : carbon,
  )
  if (hero) {
    for (const s of [-1, 1]) {
      const verts = [],
        uv = [],
        index = []
      for (let i = 0; i <= 16; i++) {
        const u = 0.5 + s * 0.074 + (i / 16 - 0.5) * 0.075
        const p = halo.getPointAt(u)
        const t = halo.getTangentAt(u)
        for (const a of [0.22, 1.26]) {
          const offset = new T.Vector3(
            -t.z * Math.sin(a),
            Math.cos(a),
            t.x * Math.sin(a),
          )
          verts.push(...p.clone().addScaledVector(offset, 0.029).toArray())
          uv.push(i / 16, a < 1 ? 1 : 0)
        }
        const k = 2 * i
        if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1)
      }
      add(group, buffer(verts, uv, index), decal)
    }
  }
  rod(carbon, [0, 0.854, -0.556], [0, 0.608, -0.73], 0.022)
  for (const s of [-1, 1]) {
    loft(
      pod,
      [
        [-0.64, 0.046, 0.38, 0.503, s * 0.46],
        [-0.555, 0.207, 0.28, 0.525, s * 0.519],
        [-0.2, 0.253, 0.17, 0.56, s * 0.546],
        [0.21, 0.255, 0.15, 0.543, s * 0.53],
        [0.73, 0.227, 0.13, 0.435, s * 0.485],
        [1.235, 0.19, 0.125, 0.264, s * 0.375],
        [1.6, 0.05, 0.12, 0.18, s * 0.306],
      ],
      0.63,
    )
    for (let j = 0; j < 7; j++) {
      const slot = box(
        composite,
        s * (0.524 - j * 0.008),
        0.559 - j * 0.0054 - Math.max(0, j - 4) * 0.007,
        0.012 + j * 0.074,
        0.212,
        0.013,
        0.042,
        0.106,
      )
      slot.rotation.y = -s * 0.2
    }
    const stripe = box(
      white,
      s * 0.604,
      0.552,
      -0.217,
      0.19,
      0.009,
      0.048,
      -0.06,
    )
    stripe.rotation.y = -s * 0.19
    const sticker = add(
      group,
      new T.PlaneGeometry(0.54, 0.124),
      decal,
      s * 0.793,
      0.36,
      -0.03,
    )
    sticker.rotation.y = (s * Math.PI) / 2
    oval(carbon, s * 0.542, 0.393, -0.544, 0.176, 0.103, 0.062)
    rod(carbon, [s * 0.26, 0.56, -0.583], [s * 0.536, 0.684, -0.51], 0.014)
    oval(body, s * 0.544, 0.69, -0.505, 0.119, 0.047, 0.047)
    box(composite, s * 0.544, 0.69, -0.459, 0.193, 0.061, 0.014)
    box(alloy, s * 0.544, 0.69, -0.448, 0.163, 0.041, 0.012)
    for (const z of [-1.694, 1.762]) {
      for (const h of [0.198, 0.452])
        for (const sign of [-1, 1])
          rod(
            carbon,
            [
              s * 0.1,
              z < 0 && sign < 0 ? (h < 0.3 ? 0.22 : 0.328) : h,
              z + 0.43 * sign,
            ],
            [s * 0.852, h - 0.016, z],
            0.024,
          )
      rod(alloy, [s * 0.161, 0.498, z + 0.2], [s * 0.823, 0.256, z], 0.018)
    }
    const wing = new T.Group()
    wing.position.z = -2.18
    group.front.push(wing)
    group.add(wing)
  }
  rearAssembly(group, id % 10, body, box, rod)
  box(composite, 0, 0.652, 1.433, 0.042, 0.015, 0.494, 0.282)
  for (const s of [-1, 1]) {
    rod(white, [s * 0.115, 0.918, 0.706], [s * 0.078, 0.741, 1.287], 0.012)
    rod(carbon, [s * 0.103, 0.92, 0.705], [s * 0.064, 0.741, 1.287], 0.008)
    box(composite, s * 0.499, 0.382, 2.26, 0.039, 0.096, 0.3, -0.2)
    rod(alloy, [s * 0.243, 0.32, 1.921], [s * 0.352, 0.762, 2.207], 0.011)
  }
  if (hero) {
    const top = add(
      group,
      new T.PlaneGeometry(0.183, 0.238),
      logo,
      0,
      0.942,
      0.899,
    )
    top.rotation.x = -Math.PI / 2 + 0.28
    const num = add(
      group,
      new T.PlaneGeometry(0.235, 0.34),
      logo,
      0,
      0.454,
      -1.874,
    )
    num.rotation.x = -Math.PI / 2 - 0.2
  }
  batch(group)
  const illuminate = lights(group, light.map)
  const wheels = []
  for (const z of [-1.694, 1.762])
    for (const s of [-1, 1]) {
      const tire = (z < 0 ? front : rear).clone()
      tire.face = tire.children.find((o) => o.material === wheelFace)
      tire.tread = tire.children.find((o) => o.material === tyre)
      tire.position.set(s * (z < 0 ? 0.846 : 0.812), 0.365, z)
      if (hero) {
        tire.disc = add(
          tire,
          new T.RingGeometry(0.088, 0.176, 32),
          flat(0x272427, { side: T.DoubleSide }),
          -s * (z < 0 ? 0.166 : 0.209),
          0,
          0,
          false,
        )
        tire.disc.rotation.y = Math.PI / 2
      }
      chassis.add(tire)
      wheels.push(tire)
      add(
        chassis,
        new T.PlaneGeometry(0.83, 1.32),
        shadow,
        tire.position.x,
        0.024,
        z,
        false,
      ).rotation.x = -Math.PI / 2
    }
  add(
    chassis,
    new T.PlaneGeometry(3.48, 6.96),
    shadow,
    0,
    0.027,
    0,
    false,
  ).rotation.x = -Math.PI / 2
  return { group: chassis, chassis: group, wheels, illuminate, color }
}
