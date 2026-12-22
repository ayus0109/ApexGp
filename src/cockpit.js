import { gearLabel } from './power.js'
import * as T from 'three'
import meshUrl from './wheel.bin?url&inline'
import { add, flat, paint, painted } from './materials.js'

// Packed by tools/wheel.py. Use a single draw for all of the glove, grip,
// control and paddle geometry. Blender millimetres become metres here.
async function loadWheel() {
  const buf = await (await fetch(meshUrl)).arrayBuffer()
  const view = new DataView(buf)
  const count = view.getUint32(0, true)
  const pos = [],
    norm = [],
    colors = []
  for (let i = 0; i < count; i++) {
    const k = 4 + 12 * i
    for (let j = 0; j < 3; j++) {
      pos.push(view.getInt16(k + 2 * j, true) * 0.00001)
      norm.push(view.getInt8(k + 6 + j) / 127)
      colors.push((view.getUint8(k + 9 + j) / 255) ** 2.2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf, 4 + 12 * count), 1))
  return g
}
// Pivot the sleeves from the elbows to the actual moving Blender glove cuffs.
function driver(model, column, wheel) {
  const suit = painted(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#' + new T.Color(model.color).getHexString()
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < h; i += 4) {
      ctx.fillStyle = '#08091218'
      ctx.fillRect(0, i, w, 2)
    }
    for (const x of [0, 128]) {
      ctx.fillStyle = '#13171e'
      ctx.fillRect(x, 0, 28, h)
      ctx.fillStyle = '#fff9ed'
      ctx.fillRect(x + 29, 0, 4, h)
    }
    ctx.fillStyle = '#1a1c21'
    ctx.fillRect(0, 23, w, 35)
    ctx.fillStyle = '#faf8ea'
    for (let x = 0; x < w; x += 18) ctx.fillRect(x, 29, 12, 5)
  })
  const fabric = paint(0xffffff, 0.84, 0.01, { map: suit })
  const arms = [-1, 1].map((s) => {
    const ring = [
      [0.058, 0],
      [0.068, 0.16],
      [0.065, 0.29],
      [0.069, 0.34],
      [0.064, 0.39],
      [0.064, 0.57],
      [0.056, 0.72],
      [0.059, 0.76],
      [0.052, 0.84],
      [0.046, 1],
    ]
    const sleeve = add(
      model.chassis,
      new T.LatheGeometry(
        ring.map(([r, y]) => new T.Vector2(r, y)),
        18,
      ),
      fabric,
      0,
      0,
      0,
      false,
    )
    return { s, sleeve, elbow: new T.Vector3(s * 0.204, 0.425, -0.04) }
  })
  const dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  return (active) => {
    for (const { s, sleeve, elbow } of arms) {
      sleeve.visible = active
      if (!active) continue
      dir
        .set(s * 0.169, -0.087, 0.046)
        .applyQuaternion(wheel.quaternion)
        .applyQuaternion(column.quaternion)
        .add(column.position)
        .sub(elbow)
      sleeve.position.copy(elbow)
      sleeve.scale.y = dir.length()
      sleeve.quaternion.setFromUnitVectors(up, dir.normalize())
    }
  }
}

export async function cockpit(model) {
  const column = new T.Group()
  column.position.set(0, 0.636, -0.4)
  column.rotation.x = -0.48
  model.chassis.add(column)
  const wheel = add(
    column,
    await loadWheel(),
    paint(0xffffff, 0.52, 0.16, { vertexColors: true }),
    0,
    0,
    0,
    false,
  )
  const arms = driver(model, column, wheel)
  const map = painted(512, 352, () => {})
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const ctx = map.image.getContext('2d')
  add(
    wheel,
    new T.PlaneGeometry(0.134, 0.092),
    flat(0xffffff, { map }),
    0,
    0.025,
    0.025,
    false,
  )
  const text = (v, x, y, px, color = '#f9ffff') => {
    ctx.font = '900 ' + px + 'px Arial'
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(v, x, y)
  }
  let last = -1
  return (race, active) => {
    column.visible = active
    const p = race.player
    wheel.rotation.z = -Math.min(1.64, Math.max(-1.64, p.wheelAngle * 8.5))
    arms(active)
    if (!active) return
    if (race.time >= last && race.time - last < 0.041) return
    last = race.time
    ctx.fillStyle = '#070b10'
    ctx.fillRect(0, 0, 512, 352)
    const rev = Math.round(Math.max(0, p.rev - 0.61) * 39)
    for (let i = 0; i < 15; i++) {
      ctx.fillStyle =
        i >= rev
          ? '#262b33'
          : i < 5
            ? '#00ff80'
            : i < 10
              ? '#ff1a28'
              : '#b898ff'
      ctx.beginPath()
      ctx.arc(25 + i * 33, 22, 12, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.fillStyle = '#253144'
    ctx.fillRect(162, 58, 188, 217)
    text(gearLabel(p), 256, 240, 205)
    text('KM/H', 81, 100, 32, '#87eaff')
    text(Math.round(Math.abs(p.v) * 3.6), 81, 175, 70)
    text('ERS', 432, 100, 32, '#88ff83')
    text(Math.round(p.charge * 100), 432, 175, 65)
    text(
      p.drs ? 'DRS' : p.setup.bias + '%',
      80,
      245,
      47,
      p.drs ? '#22ff8d' : '#ffdf58',
    )
    ctx.fillStyle = '#ff8239'
    ctx.fillRect(16, 263, Math.min(125, p.tyres[0].surface), 10)
    if (race.delta != null) text(race.delta.toFixed(2), 256, 269, 24, '#aff')
    text(
      p.boost ? 'PUSH' : ['SAVE', 'MED', 'HOT', 'PASS'][p.setup.ers],
      430,
      248,
      42,
      p.boost ? '#0ff' : '#ffdf58',
    )
    ctx.fillStyle = '#ff2641'
    ctx.fillRect(12, 294, 486 * p.braking, 19)
    ctx.fillStyle = '#00e895'
    ctx.fillRect(12, 321, 486 * p.throttle, 19)
    map.needsUpdate = true
  }
}
