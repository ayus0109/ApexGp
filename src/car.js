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
} from './materials.js'

import { racer } from './racer.js'

const carbon = paint(0x12151a, 0.32, 0.4),
  hardware = paint(0xffffff, 0.35, 0.41, { vertexColors: true }),
  rim = paint(0xffffff, 0.26, 0.66, { vertexColors: true }),
  helmetPaint = paint(0xffffff, 0.22, 0.4, { vertexColors: true })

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
function wheel(name) {
  const g = new T.Group()
  g.tread = add(g, racer(name + 'Tread'), tyre)
  g.face = add(g, racer(name + 'Face'), wheelFace)
  add(g, racer(name + 'Rim', 0xffffff), rim)
  return g
}
export function makeCar(color, hero, id) {
  const chassis = new T.Group(),
    group = new T.Group()
  chassis.add(group)
  const body = finish(color)
  add(group, racer('Body'), body)
  add(group, racer('Hood'), livery(color, true))
  add(group, racer('Pods'), livery(color, false))
  add(group, racer('Hardware', 0xffffff), hardware)
  group.helmet = add(group, racer('Helmet', color, id >= 10), helmetPaint)
  group.front = []
  add(group, racer('Halo'), hero ? haloFinish(color) : carbon)
  const stickers = new T.Group()
  if (hero) {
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
      false,
      'catmullrom',
    )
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
      add(stickers, buffer(verts, uv, index), decal)
    }
  }
  for (const s of [-1, 1]) {
    const wing = new T.Group()
    wing.position.z = -2.18
    group.front.push(wing)
    group.add(wing)
    const sticker = add(
      stickers,
      new T.PlaneGeometry(0.54, 0.124),
      decal,
      s * 0.811,
      0.376,
      -0.11,
    )
    sticker.rotation.y = (s * Math.PI) / 2
    if (hero) {
      const plate = add(
        stickers,
        new T.PlaneGeometry(0.206, 0.224),
        logo,
        s * 0.577,
        0.806,
        2.115,
      )
      plate.rotation.y = (s * Math.PI) / 2
    }
  }
  rearAssembly(group, id % 10, body)
  if (hero) {
    const num = add(
      stickers,
      new T.PlaneGeometry(0.205, 0.327),
      logo,
      0,
      0.45,
      -1.874,
    )
    num.rotation.x = -Math.PI / 2 - Math.atan(0.15 / 0.69)
  }
  batch(stickers)
  group.add(stickers)
  const illuminate = lights(group, light.map)
  const wheels = []
  for (const z of [-1.694, 1.762])
    for (const s of [-1, 1]) {
      const tire = wheel(z < 0 ? 'Front' : 'Rear')
      tire.position.set(s * (z < 0 ? 0.846 : 0.812), 0.365, z)
      if (hero) {
        tire.disc = add(
          tire,
          new T.RingGeometry(0.088, 0.176, 32),
          flat(0x272427, { side: T.DoubleSide }),
          -s * (z < 0 ? 0.17 : 0.214),
          0,
          0,
          false,
        )
        tire.disc.rotation.y = Math.PI / 2
      }
      chassis.add(tire)
      wheels.push(tire)
    }
  return { group: chassis, chassis: group, wheels, illuminate, color }
}
