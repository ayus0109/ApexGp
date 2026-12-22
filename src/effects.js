import * as T from 'three'
import { random, flat, painted } from './materials.js'
import { frame } from './circuit.js'
import { gap } from './race.js'

// Fixed-size pools. Dust hangs in world space and sparks lose speed in flight.
export function effects(scene) {
  const rng = random(254)
  const limit = 640
  const particles = Array.from({ length: limit }, () => ({
    v: new T.Vector3(),
    p: new T.Vector3(),
    age: 0,
    life: 0,
  }))
  const streaks = new T.BufferGeometry()
  const ends = new T.BufferAttribute(new Float32Array(limit * 6), 3)
  const colors = new T.BufferAttribute(new Float32Array(limit * 6), 3)
  streaks.setAttribute('position', ends)
  streaks.setAttribute('color', colors)
  const sparks = new T.LineSegments(
    streaks,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sparks.frustumCulled = false
  scene.add(sparks)
  const dustMap = painted(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fffffff0')
    g.addColorStop(0.6, '#ffffff66')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
  const dust = new T.InstancedMesh(
    new T.CircleGeometry(.51,16),
    flat(0xffffff, {
      map: dustMap,
      depthWrite: false,
      transparent: true,
      opacity: 0.22,
    }),
    limit,
  )
  dust.frustumCulled = false
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage)
  dust.setColorAt(0,new T.Color())
  dust.instanceColor.setUsage(T.DynamicDrawUsage)
  scene.add(dust)
  const obj = new T.Object3D(),
    tint = new T.Color()
  const markPos = new T.BufferAttribute(new Float32Array(6 * 3 * 650), 3)
  const rubber = new T.BufferGeometry()
  rubber.setAttribute('position', markPos)
  const marks = new T.Mesh(
    rubber,
    flat(0x0a0911, {
      transparent: true,
      depthWrite: false,
      opacity: 0.28,
      side: T.DoubleSide,
    }),
  )
  marks.frustumCulled = false
  scene.add(marks)
  let cursor = 0,
    mark = 0,hasMarks=false,
    prior = null
  const last = []
  function layRubber(id, side, pos, axis) {
    const key = id * 2 + (side === 1 ? 1 : 0)
    const prev = last[key]
    if (prev && prev.distanceToSquared(pos) < 0.025) return
    if (prev && prev.distanceToSquared(pos) < 12) {
      for (const [i, point] of [prev, pos, prev, prev, pos, pos].entries()) {
        const edge = (i === 2 || i === 3 || i === 5 ? 1 : -1) * 0.139
        markPos.setXYZ(
          mark * 6 + i,
          point.x + axis.x * edge,
          point.y + 0.013,
          point.z + axis.z * edge,
        )
      }
      mark = (mark + 1) % 650
      hasMarks=true
      markPos.needsUpdate = true
    }
    last[key] = pos
  }
  return (race, camera, dt) => {
    if (race !== prior) {
      for (const a of particles) a.life = 0
      last.length = 0
      mark=0
      hasMarks=false
      markPos.array.fill(0)
      markPos.needsUpdate = true
      prior = race
    }
    dust.material.opacity = race.wet ? 0.115 : 0.22
    for (const car of race.cars) {
      if (race.qualifying && car !== race.player) continue
      const { v, d, x } = car
      if (
        car.inactive ||
        v < 9 ||
        Math.abs(gap(race.player,car)) > 100 ||
        car.dnf ||
        car.finished
      )
        continue
      const { p, r, t } = frame(d - 1.77)
      const contact = car.impact > 0.03 && Math.abs(x) > 9.8
      const floor =
        v > 57 &&
        (car.kerb > 0.12 ||
          car.bottom > 0.12 ||
          car.heave < -0.014 ||
          Math.sin(0.31 * d + car.id) > 0.946)
      const smoking =
        car.tyres.some((w) => w.lock) ||
        car.skid > 0.55 ||
        (car.braking > 0.89 && car.load > 0.35)
      if (smoking && !car.grass && !race.wet)
        for (const side of [-1, 1])
          layRubber(
            car.id,
            side,
            p.clone().addScaledVector(r, x + side * 0.81),
            r,
          )
      const spray = race.wet && !car.grass && !contact
      const emission =
        dt *
        ((spray ? Math.min(97, v * 2.2) : contact ? 144 : floor ? 72 : 0) +
          (car.grass ? 48 : smoking ? 19 : 0))
      for (let i = 0; i < Math.floor(emission + rng()); i++) {
        const a = particles[cursor++ % limit]
        const hot =
          !spray &&
          (contact || floor) &&
          (!(car.grass || smoking) || rng() > 0.21)
        const side = contact ? Math.sign(x) : rng() < 0.5 ? -1 : 1
        const offset = hot ? (contact ? 1.03 : 0.26) : 0.82
        a.p.copy(p).addScaledVector(r, x + side * offset)
        a.ground = p.y
        a.p.y += hot ? (contact ? 0.26 : 0.08) : 0.21
        a.spray = spray
        a.hot = hot
        a.dirty = car.grass > 0.02
        a.life = spray
          ? 0.42 + rng() * 0.39
          : hot
            ? 0.18 + rng() * 0.3
            : 0.43 + rng() * 0.37
        a.age = 0
        a.v
          .copy(t)
          .multiplyScalar(v * (hot ? 0.39 : spray ? 0.54 : 0.11))
          .addScaledVector(r, (rng() - 0.5) * (hot ? 8 : 3))
        if (spray) a.v.addScaledVector(r, side * (rng() * 2 + 0.85))
        a.v.y += spray
          ? 1.2 + rng() * 2.65
          : hot
            ? 1 + rng() * 3.2
            : rng() * 1.2
      }
    }
    let i = 0,
      j = 0
    for (const a of particles) {
      a.age += dt
      if (a.age >= a.life) continue
      a.p.addScaledVector(a.v, dt)
      const fade = 1 - a.age / a.life
      if (a.hot) {
        a.v.y -= 12 * dt
        if (a.p.y < a.ground) {
          a.p.y = a.ground + 0.02
          a.v.y = Math.abs(a.v.y) * 0.39
        }
        ends.setXYZ(i, a.p.x, a.p.y, a.p.z)
        colors.setXYZ(i++, fade * 6, fade * 2.7, fade * 0.51)
        ends.setXYZ(
          i,
          a.p.x - a.v.x * 0.016,
          a.p.y - a.v.y * 0.016,
          a.p.z - a.v.z * 0.016,
        )
        colors.setXYZ(i++, fade * 0.76, fade * 0.062, 0)
      } else {
        if (a.spray && a.p.distanceToSquared(camera.position) < 2.5) continue
        obj.position.copy(a.p)
        obj.quaternion.copy(camera.quaternion)
        if (a.spray) {
          const width = (0.73 + 5.6 * a.age) * Math.min(1, fade * 3)
          obj.scale.set(width * 1.2, width, 1)
        } else obj.scale.setScalar((0.34 + 3.4 * a.age) * Math.min(1, fade * 3))
        obj.updateMatrix()
        dust.setMatrixAt(j, obj.matrix)
        dust.setColorAt(
          j++,
          tint.setHex(
            a.spray
              ? race.options.weather === 2
                ? 0x556887
                : 0xb6c5d4
              : a.dirty
                ? 0xb8976b
                : 0xb8b9c2,
          ),
        )
      }
    }
    dust.count = j
    dust.visible=!!j
    sparks.visible=!!i
    marks.visible = hasMarks
    if (j) {
      dust.instanceMatrix.clearUpdateRanges()
      dust.instanceColor.clearUpdateRanges()
      dust.instanceMatrix.addUpdateRange(0,j*16)
      dust.instanceColor.addUpdateRange(0,j*3)
      dust.instanceMatrix.needsUpdate = true
      dust.instanceColor.needsUpdate = true
    }
    streaks.setDrawRange(0, i)
    if (i) ends.needsUpdate = colors.needsUpdate = true
  }
}
