import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { frame, length, track } from '../circuit.js'

const styles = {
  alpine: [0xd40c1d, 0x47785e],
  street: [0x3986c7, 0x165586],
  mesa: [0xc93913, 0xba5434],
  moor: [0x3c66a7, 0x24654a],
  park: [0xc92023, 0x148353],
  dunes: [0xfd6c17, 0x374391, 0xffce91, 6],
  sakura: [0xbf2039, 0x2c716a, 0xc6e0cd],
  oasis: [0x138782, 0x042c48, 0xffbc79, 12],
  jungle: [0x029162, 0xf3bd21, 0x79e082],
  neon: [0x8e29be, 0x253e8f, 0x777d85],
}
export function styleFor(theme) {
  const [accent, turf, ground, sparse] = styles[theme] || styles.alpine
  const kerb = '#' + new T.Color(accent).getHexString()
  return {
    accent,
    turf,
    ground,
    sparse,
    kerb,
    flags: [
      kerb,
      '#fff',
      theme === 'alpine' ? kerb : '#' + new T.Color(turf).getHexString(),
    ],
  }
}

// Bake static structures into one lit mesh and one emissive trim batch.
// The broad start straight offers clear sight lines to the signature towers.
export function landmarks(scene, venue, style) {
  const groups = [[], []]
  const white = 0xf4f2e9,
    dark = 0x192435,
    glass = 0x285366,
    steel = 0x8894a2
  const { theme } = venue
  const accent = style.accent
  const location = new T.Object3D()
  const place = (d, side, x = 45) => {
    const { p, r, angle } = frame(d)
    location.position.copy(p).addScaledVector(r, side * x)
    location.rotation.y = -angle
    location.updateMatrix()
    return !track.some(
      ({ p }, i) =>
        !(i % 8) && p.distanceToSquared(location.position) < 32 * 32,
    )
  }
  const emit = (geo, color, x, y, z, lamp = false, angle = 0) => {
    geo.rotateZ(angle)
    geo.translate(x, y, z)
    geo.applyMatrix4(location.matrix)
    const c = new T.Color(color)
    const values = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < values.length; i += 3) c.toArray(values, i)
    geo.setAttribute('color', new T.BufferAttribute(values, 3))
    groups[+lamp].push(geo)
  }
  const box = (color, y, w, h, d, x = 0, z = 0, lit = false, tilt = 0) =>
    emit(new T.BoxGeometry(w, h, d), color, x, y, z, lit, tilt)
  const cone = (color, y, top, base, h, n = 16, lit = false) =>
    emit(new T.CylinderGeometry(top, base, h, n), color, 0, y, 0, lit)
  const turn = Math.PI * 2
  function pagoda() {
    for (let i = 0; i < 6; i++) {
      const r = 16 - 1.34 * i,
        y = 3 + i * 7
      box(accent, y, r, 8, r)
      box(white, y + 0.6, r + 0.2, 3, r + 0.2)
      cone(dark, y + 3.6, r * 0.21, r * 1.18, 4, 4)
      cone(accent, y + 1.8, r * 1.18, r * 1.18, 0.46, 4, true)
      for (let s = -1; s <= 1; s++)
        box(dark, y + 0.6, 1, 2.7, r + 0.45, s * r * 0.33)
    }
    cone(steel, 49, 0.1, 0.74, 15)
    cone(0xfba054, 49, 0.64, 0.64, 5, 8, true)
  }
  function turbine(scale) {
    const y = scale
    cone(white, y * 0.48, 1.4, 2.9, y * 1.05)
    box(white, y, 4, 4, 9)
    for (let i = 0; i < 3; i++) {
      const tilt = (i * turn) / 3 + scale
      const r = y * 0.31
      box(
        white,
        y + r * Math.cos(tilt),
        1.5,
        y * 0.62,
        0.95,
        -r * Math.sin(tilt),
        5,
        false,
        tilt,
      )
      box(
        0xe6431e,
        y + r * 1.94 * Math.cos(tilt),
        1.65,
        2.8,
        1,
        -r * 1.94 * Math.sin(tilt),
        5,
        true,
        tilt,
      )
    }
    emit(new T.SphereGeometry(2.2, 10, 8), white, 0, y, 5)
  }
  function spire(height) {
    cone(steel, height * 0.5, 2.2, 6, height, 12)
    for (let i = 0; i < 5; i++) {
      const y = height - 14 + i * 3
      cone(glass, y, 10 + i, 9 + i, 3, 20)
      cone(i % 2 ? white : accent, y - 1, 10 + i, 10 + i, 0.55, 20, true)
    }
    cone(white, height + 1, 3, 15, 4)
    cone(steel, height + 10, 0.16, 0.87, 16)
    cone(0xff271c, height + 18, 0.36, 0.36, 0.9, 6, true)
  }
  function yachtTower(h) {
    for (let i = 0; i < 12; i++) {
      const x = Math.sin(i * 0.22) * 8
      box(glass, (h * (i + 0.5)) / 12, 20, h / 12, 25, x)
      box(white, (h * i) / 12, 23, 1.1, 26, x)
      box(accent, (h * i) / 12 + 0.35, 22, 0.35, 26.2, x, 0, true)
    }
  }
  const right = ['dunes', 'jungle'].includes(theme) ? 1 : -1
  if (place(205, right, 52)) {
    if (theme === 'sakura') pagoda()
    else if (theme === 'dunes') turbine(59)
    else if (theme === 'oasis' || theme === 'neon') yachtTower(82)
    else spire(theme === 'street' ? 83 : 53)
  }
  for (let j = 0; j < 7; j++) {
    const d = length * (0.14 + 0.11 * j)
    if (!place(d, j % 2 ? 1 : -1, 56)) continue
    if (theme === 'dunes') turbine(48 + j * 3)
    else if (theme === 'oasis' || theme === 'neon')
      yachtTower(50 + 17 * (j % 4))
    else if (theme === 'sakura' && j === 3) pagoda()
    else if (theme === 'jungle') {
      // Terraced stadium with staggered sunshades.
      for (let tier = 0; tier < 6; tier++) {
        const y = 1 + tier * 4.8
        box(dark, y, 53, 5, 18)
        box(tier % 2 ? accent : style.turf, y + 2, 54, 1, 20, 0, 0, true)
        for (let i = -5; i <= 5; i++) box(white, y, 0.4, 4.8, 18.1, i * 5)
      }
    }
  }
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  groups.forEach((g, i) => {
    if (!g.length) return
    const geometry = mergeGeometries(g)
    const mesh = new T.Mesh(
      geometry,
      i ? lit : new T.MeshLambertMaterial({ vertexColors: true }),
    )
    scene.add(mesh)
  })
  return (night) => lit.color.setScalar(night ? 3.8 : 0.87)
}
