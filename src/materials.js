import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function painted(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export function random(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const flat = (color, options = {}) =>
  new T.MeshBasicMaterial({ color, ...options })
export const paint = (color, roughness = 0.52, metalness = 0.1, options = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...options })
export const matte = (color, options = {}) =>
  new T.MeshLambertMaterial({ color, ...options })
export function label(text, bg, fg = '#fff', ratio = 5) {
  return painted(1024, Math.round(1024 / ratio), (ctx, w, h) => {
    if (bg) {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = fg
    ctx.font = 'italic 1000 ' + h * 0.84 + 'px Arial'
    ctx.fillText(text, w * 0.49, h * 0.56, w * 0.89)
  })
}
export function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = shadow
  m.receiveShadow = true
  parent.add(m)
  return m
}
export function batch(parent) {
  const groups = new Map()
  for (const mesh of [...parent.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue
    const m = mesh.material
    mesh.updateMatrix()
    // Preserve the vertex cache for the wheel tori and curved body panels.
    const g = mesh.geometry.clone()
    if (!g.index)
      g.setIndex(
        Array.from({ length: g.attributes.position.count }, (_, i) => i),
      )
    g.applyMatrix4(mesh.matrix)
    for (const key of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key)
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m).push(g)
    parent.remove(mesh)
  }
  for (const [mat, geos] of groups) add(parent, mergeGeometries(geos), mat)
}
export function buffer(vertices, uv, index) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export function smudge() {
  return painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 64)
    g.addColorStop(0, '#000f')
    g.addColorStop(0.58, '#000c')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
