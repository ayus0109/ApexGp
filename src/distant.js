import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, add } from './materials.js'

const simple = paint(0xffffff, 0.34, 0.3, { vertexColors: true })
// Consolidate distant cars into a single draw call, keeping the exposed
// wheels, underfloor, sidepods, helmet, wings and suspension silhouette.
export function distantModel(color) {
  const pieces = []
  const rubber = 0x12131a
  function piece(shape, c, x, y, z, tilt = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const rgb = new T.Color(c)
    const colors = new T.BufferAttribute(
      new Float32Array(g.attributes.position.count * 3),
      3,
    )
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    g.setAttribute('color', colors)
    g.rotateX(tilt)
    g.translate(x, y, z)
    pieces.push(g)
  }
  function block(c, x, y, z, w, h, d, tilt) {
    piece(new T.BoxGeometry(w, h, d), c, x, y, z, tilt)
  }
  function oval(c, x, y, z, w, h, d) {
    piece(new T.SphereGeometry(1, 10, 7).scale(w, h, d), c, x, y, z)
  }
  block(rubber, 0, 0.115, 0.33, 1.69, 0.092, 2.44)
  oval(color, 0, 0.37, 0.1, 0.366, 0.28, 1.42)
  const nose = new T.CylinderGeometry(0.248, 0.104, 1.91, 10).scale(1, 1, 0.73)
  piece(nose, color, 0, 0.405, -1.77, 1.38)
  block(color, 0, 1.1, 0.46, 0.34, 0.053, 0.06)
  oval(rubber, 0, 0.91, 0.31, 0.14, 0.087, 0.12)
  block(color, 0, 1.047, 0.43, 0.065, 0.094, 0.07)
  piece(
    new T.TorusGeometry(0.296, 0.025, 5, 19),
    rubber,
    0,
    0.843,
    -0.2,
    Math.PI / 2,
  )
  block(rubber, 0, 0.724, -0.54, 0.043, 0.26, 0.045, -0.39)
  for (let j = 0; j < 3; j++)
    block(
      j === 1 ? color : rubber,
      0,
      0.16 + 0.044 * j,
      -2.49 + 0.094 * j,
      1.95,
      0.025,
      0.11,
      -0.19,
    )
  block(color, 0, 1.005, 2.318, 1.126, 0.024, 0.098)
  block(rubber, 0, 0.697, 2.22, 1.12, 0.047, 0.31, -0.22)
  for (const side of [-1, 1]) {
    block(color, side * 0.55, 0.681, -0.47, 0.194, 0.065, 0.07)
    block(rubber, side * 0.55, 0.681, -0.422, 0.177, 0.05, 0.01)
    oval(rubber, side * 0.484, 0.375, -0.564, 0.186, 0.102, 0.08)
    block(0xe61922, side * 0.574, 0.77, 2.421, 0.035, 0.18, 0.046)
    for (let j = 0; j < 4; j++)
      block(0x34343a, side * (0.08 + j * 0.119), 0.19, 2.28, 0.018, 0.22, 0.45)
  }
  piece(
    new T.CylinderGeometry(0.085, 0.085, 0.39, 12),
    0x696970,
    0,
    0.53,
    2.172,
    Math.PI / 2,
  )
  piece(new T.CircleGeometry(0.071, 12), rubber, 0, 0.53, 2.369)
  oval(color, 0, 0.584, 0.85, 0.232, 0.425, 0.865)
  oval(0xe6e5df, 0, 0.744, 0, 0.163, 0.156, 0.17)
  oval(rubber, 0, 0.78, -0.147, 0.155, 0.059, 0.08)
  block(rubber, 0, 0.91, 2.28, 1.17, 0.21, 0.16, -0.23)
  block(rubber, 0, 0.13, -2.445, 1.97, 0.12, 0.42, -0.21)
  block(rubber, 0, 0.34, 2.18, 1.12, 0.156, 0.33)
  block(0xff1022, 0, 0.24, 2.399, 0.094, 0.13, 0.05)
  for (const z of [-1.69, 1.76]) {
    block(rubber, 0, 0.285, z, 1.67, 0.085, 0.17)
    block(rubber, 0, 0.421, z, 1.67, 0.052, 0.15)
    for (const s of [-1, 1]) {
      const shape = new T.CylinderGeometry(0.363, 0.363, z > 0 ? 0.4 : 0.32, 14)
      const x = s * (z > 0 ? 1.025 : 0.985)
      piece(
        new T.CircleGeometry(0.208, 16).rotateY((s * Math.PI) / 2),
        0x39393d,
        x,
        0.365,
        z,
      )
      piece(
        new T.TorusGeometry(0.246, 0.012, 4, 18).rotateY((s * Math.PI) / 2),
        0xcfa026,
        x,
        0.365,
        z,
      )
      piece(shape.rotateZ(Math.PI * 0.5), rubber, s * 0.82, 0.365, z)
    }
  }
  for (const s of [-1, 1]) {
    block(color, s * 0.56, 0.742, 2.2, 0.048, 0.54, 0.41)
    block(color, s * 0.96, 0.2, -2.44, 0.047, 0.21, 0.44)
    oval(color, s * 0.47, 0.341, 0.2, 0.314, 0.244, 0.93)
    block(rubber, s * 0.138, 0.57, 2.13, 0.049, 0.67, 0.097)
  }
  const far = new T.Group()
  add(far, mergeGeometries(pieces), simple)
  return far
}
