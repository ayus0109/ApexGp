import * as T from 'three'
import { paint, painted, flat, add } from './materials.js'

import { racer } from './racer.js'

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
const liveries = new Map()
export function livery(color, engine) {
  const key = color + (engine ? 0x1000000 : 0)
  if (liveries.has(key)) return liveries.get(key)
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
  liveries.set(key, mat)
  return mat
}

const sponsors = new Map()
function wingPrint(id) {
  if (sponsors.has(id)) return sponsors.get(id)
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
  const material = paint(0xffffff, 0.27, 0.24, { map, side: T.DoubleSide })
  sponsors.set(id, material)
  return material
}

export function rearAssembly(group, id, body) {
  add(group, racer('Rear'), body)
  const flap = new T.Group()
  flap.position.set(0, 0.994, 2.399)
  add(flap, racer('Flap'), wingPrint(id), 0, -0.994, -2.399)
  add(flap, racer('Lip'), body, 0, -0.994, -2.399)
  group.add(flap)
  group.flap = flap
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
