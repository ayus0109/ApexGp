import * as T from 'three'
import { paint, painted, buffer, flat, add } from './materials.js'

const weave = paint(0x0a0e14, 0.31, 0.54)
const hardware = paint(0x79818c, 0.23, 0.76)
const gold = paint(0xbd8d50, 0.32, 0.86)
const black = paint(0x040406, 0.75, 0.1)
const blade = paint(0x17181e, 0.265, 0.52)
const silver = paint(0xbbb9af, 0.28, 0.62)
const panel = paint(0x06070a, 0.55, 0.3)

export function finish(color) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: 0.218,
    metalness: 0.36,
    clearcoat: 1,
    clearcoatRoughness: 0.118,
    envMapIntensity: 1.13,
  })
}
export function livery(color, engine) {
  const mat = finish(0xffffff)
  mat.map = painted(512, 512, (c, w, h) => {
    c.fillStyle = '#' + new T.Color(color).getHexString()
    c.fillRect(0, 0, w, h)
    // Top of the body lies on the first quarter of each contour.
    for (const side of [-1, 1]) {
      c.save()
      c.translate(128, 0)
      c.scale(side, 1)
      c.beginPath()
      c.moveTo(9, 0)
      c.lineTo(engine ? 75 : 46, 278)
      c.lineTo(104, 390)
      c.lineTo(170, 0)
      c.closePath()
      c.fillStyle = '#090c12'
      c.fill()
      c.strokeStyle = '#f4f0e8'
      c.lineWidth = 3
      c.stroke()
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#f2e9dc'
        c.beginPath()
        c.moveTo(38 + i * 6, 139)
        c.lineTo(43 + i * 6, 139)
        c.lineTo(49 + i * 6, 170)
        c.lineTo(44 + i * 6, 170)
        c.fill()
      }
      if (engine) {
        c.lineWidth = 2
        c.strokeStyle = '#fff3dd'
        c.beginPath()
        c.moveTo(7, 0)
        c.lineTo(42, 230)
        c.lineTo(42, 350)
        c.stroke()
      }
      c.restore()
    }
  })
  return mat
}

function wingPrint(id) {
  const names = [
    'NORTHSTAR',
    'V E L O X',
    'S T R A T A',
    'ORBITAL',
    'S E N E C A',
    'SOLAR   27',
    'V E C T O R',
    'APEX',
    'R A D I A N',
    'SKYLINE',
  ]
  const map = painted(1024, 150, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#323642')
    g.addColorStop(0.4, '#10141d')
    g.addColorStop(0.96, '#040508')
    g.addColorStop(1, '#292830')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#eee'
    c.font = 'italic 1000 111px Arial'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    if (id === 7) {
      c.save()
      c.translate(442, 81)
      c.scale(1.43, 1)
      c.fillText('APEX', 0, 0)
      c.fillStyle = '#fe1f23'
      c.fillText('GP', 224, 0)
      c.restore()
      c.fillStyle = '#ff1823'
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        const x = 79 + j * 32
        c.moveTo(x, 116)
        c.lineTo(x + 43, 35)
        c.lineTo(x + 69, 35)
        c.lineTo(x + 25, 116)
        c.fill()
      }
    } else c.fillText(names[id], 510, 86, 832)
    for (const x of [18, 1005])
      for (const y of [18, 129]) {
        c.fillStyle = '#8d8a89'
        c.beginPath()
        c.arc(x, y, 5, 0, Math.PI * 2)
        c.fill()
      }
  })
  return paint(0xffffff, 0.27, 0.24, { map, side: T.DoubleSide })
}

export function rearAssembly(group, id, body, box, rod) {
  // A cambered centre section curls into two vertical endplates.
  function foil(
    material,
    span,
    height,
    depth,
    baseY,
    baseZ,
    lift,
    curve,
    thickness,
  ) {
    const verts = [],
      uv = [],
      idx = [],
      n = 40,
      rows = 6
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        x = 2 * u - 1,
        bend = Math.pow(x, 6)
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        verts.push(
          x * span,
          baseY + height * v + lift * bend + curve * v * (v - 1),
          baseZ + depth * v - 0.075 * bend - 0.016 * Math.sin(v * Math.PI),
        )
        uv.push(u, v)
        const k = i * (rows + 1) + j
        if (j && i)
          idx.push(k - rows - 2, k - 1, k, k - rows - 2, k, k - rows - 1)
      }
    }
    const g = buffer(verts, uv, idx)
    add(group, g, material)
    if (thickness) {
      const underside = g.clone()
      underside.translate(0, -thickness, thickness * 0.2)
      add(group, underside, blade)
    }
  }
  blade.side = weave.side = T.DoubleSide
  foil(weave, 0.574, 0.132, 0.38, 0.688, 1.975, 0.122, 0.12, 0.025)
  const first = group.children.length
  foil(wingPrint(id), 0.555, 0.17, 0.057, 0.824, 2.342, 0.046, -0.014, 0)
  foil(body, 0.56, 0.017, 0.015, 0.994, 2.399, 0.046, 0, 0)
  const flap = new T.Group()
  flap.position.set(0, 0.994, 2.399)
  for (const o of group.children.slice(first)) {
    o.position.sub(flap.position)
    flap.add(o)
  }
  group.add(flap)
  group.flap = flap
  foil(weave, 0.56, 0.011, 0.014, 0.815, 2.342, 0.046, 0, 0)
  foil(blade, 0.55, 0.078, 0.24, 0.38, 2.156, 0.033, 0.07, 0.015)
  foil(weave, 0.55, 0.04, 0.18, 0.346, 2.182, 0.009, 0.06, 0.009)
  box(black, 0, 0.871, 2.276, 0.94, 0.085, 0.043)
  box(black, 0, 0.226, 2.371, 0.141, 0.21, 0.145)
  for (const s of [-1, 1]) {
    const endplate = new T.Shape()
    endplate.moveTo(1.932, 0.484)
    endplate.lineTo(1.92, 0.882)
    endplate.quadraticCurveTo(1.94, 1.041, 2.088, 1.044)
    endplate.lineTo(2.36, 1.044)
    endplate.lineTo(2.422, 0.68)
    endplate.lineTo(2.363, 0.54)
    endplate.lineTo(2.195, 0.48)
    endplate.closePath()
    const plate = new T.ExtrudeGeometry(endplate, {
      depth: 0.022,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 3,
    })
    plate.rotateY(-Math.PI / 2)
    add(group, plate, body, s * 0.562 + 0.011)
    rod(weave, [s * 0.12, 0.31, 1.999], [s * 0.154, 0.778, 2.197], 0.033)
    rod(hardware, [s * 0.205, 0.332, 1.87], [s * 0.19, 0.718, 2.172], 0.012)
    rod(weave, [s * 0.54, 0.438, 2.187], [s * 0.57, 0.89, 2.264], 0.022)
    for (let i = 0; i < 3; i++) {
      box(weave, s * 0.55, 0.549 + i * 0.047, 2.39, 0.045, 0.012, 0.092, -0.24)
    }
    box(hardware, s * 0.558, 0.939, 2.346, 0.023, 0.024, 0.024)
    box(panel, s * 0.556, 0.746, 2.418, 0.044, 0.192, 0.02)
    box(panel, s * 0.319, 0.177, 2.265, 0.36, 0.194, 0.16, -0.16)
    for (let i = 0; i < 5; i++) {
      const fin = box(
        weave,
        s * (0.113 + i * 0.104),
        0.141,
        2.14,
        0.014,
        0.168,
        0.556,
        -0.215,
      )
      fin.rotation.y = s * i * 0.027
      box(
        blade,
        s * (0.113 + i * 0.107),
        0.205,
        2.268,
        0.051,
        0.013,
        0.256,
        -0.17,
      )
    }
    for (const j of [0, 1]) {
      const a = [s * (0.184 + j * 0.029), 0.255, 2.27]
      rod(hardware, a, [s * 0.452, 0.42, 1.78], 0.009)
      rod(
        weave,
        [s * 0.141, 0.506, 2.04],
        [s * 0.713, 0.356 + j * 0.092, 1.828],
        0.022,
      )
    }
  }
  // Heat-stained exhaust outlet with a rolled lip, sleeve and a deep bore.
  function ring(m, r, t, z) {
    add(group, new T.TorusGeometry(r, t, 8, 36), m, 0, 0.548, z)
  }
  const pipe = new T.CylinderGeometry(0.086, 0.091, 0.262, 40, 1, true)
  pipe.rotateX(Math.PI / 2)
  add(group, pipe, hardware, 0, 0.548, 2.176)
  add(group, new T.CircleGeometry(0.081, 40), black, 0, 0.548, 2.306)
  ring(weave, 0.08, 0.009, 2.308)
  ring(silver, 0.089, 0.004, 2.31)
  ring(gold, 0.088, 0.006, 2.285)
  ring(hardware, 0.089, 0.009, 2.225)
  box(weave, 0, 0.842, 2.023, 0.062, 0.083, 0.27, 0.01)
  rod(silver, [0, 0.872, 2.134], [0, 0.925, 2.293], 0.009)
}

export function lights(group, texture) {
  const lamp = flat(0xffffff, { map: texture })
  const bar = flat(0xde0811)
  add(group, new T.BoxGeometry(0.089, 0.147, 0.012), lamp, 0, 0.22, 2.45, false)
  for (const s of [-1, 1])
    add(
      group,
      new T.BoxGeometry(0.019, 0.157, 0.012),
      bar,
      s * 0.556,
      0.746,
      2.434,
      false,
    )
  return (intensity) => {
    lamp.color.setRGB(intensity, intensity * 0.7, intensity * 0.4)
    bar.color.setRGB(intensity * 0.63, 0.002, 0.001)
  }
}
