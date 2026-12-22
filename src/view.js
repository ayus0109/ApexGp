import { trackside } from './trackside.js'
import { crashFX } from './impact.js'
import { contactLighting } from './contact.js'
import * as T from 'three'
import { length, frame, damp, clamp } from './circuit.js'
import { gap } from './race.js'
import { fitTyres, makeCar } from './car.js'
import { loadAero } from './bodywork.js'
import { racingLine } from './line.js'
import { puddles } from './water.js'
import { cockpit } from './cockpit.js'
import { mirrors } from './mirrors.js'
import { distantModel } from './distant.js'
import { effects } from './effects.js'
import { optics } from './optics.js'
import { scenery } from './track.js'

export async function world(canvas, cars) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const camera = new T.PerspectiveCamera(54, 1, 0.065, 2100)
  const scene = new T.Scene()
  const update = await scenery(scene)
  const present = optics(renderer)
  // Capture local reflections before placing the cars. The pit straight has
  // tall structures at both sides, while most of the lap is open countryside.
  const staticObjects = new Set(scene.children)
  let reflectionWeather = -1,
    reflections = []
  function captureWeather(weather) {
    scene.matrixWorldAutoUpdate = true
    const dynamic = scene.children.filter(
      (o) => !staticObjects.has(o) && o.visible,
    )
    for (const o of dynamic) o.visible = false
    scene.environment = null
    update.surface.material.userData.water.wet.value = 0
    for (const map of reflections) map.dispose()
    const probe = new T.WebGLCubeRenderTarget(256, {
      type: renderer.extensions.has('EXT_color_buffer_float')
        ? T.HalfFloatType
        : T.UnsignedByteType,
    })
    const capture = new T.CubeCamera(0.12, 1850, probe)
    const pmrem = new T.PMREMGenerator(renderer)
    reflections = [-54, 462].map((d) => {
      const { p } = frame(d)
      capture.position.copy(p)
      capture.position.y += 1.1
      update(capture, p, weather)
      capture.update(renderer, scene)
      return pmrem.fromCubemap(probe.texture)
    })
    probe.dispose()
    pmrem.dispose()
    reflectionWeather = weather
    for (const o of dynamic) o.visible = true
  }
  const attachAero = await loadAero()
  const models = cars.map((c) => {
    const model = makeCar(c.color, c.name === 'You', c.id)
    attachAero(model, c.color)
    // Small trim and brake details fall below a texel in the directional
    // shadow map. Let the bodywork, tread and wings carry the silhouette.
    model.group.traverse((part) => {
      if (part.isMesh && part.geometry.attributes.position.count < 240)
        part.castShadow = false
    })
    model.near = [
      model.chassis,
      ...model.wheels,
      ...model.wheels.slice(0, 2).map((w) => w.upright),
    ]
    model.far = distantModel(c.color)
    // Only the roots of the live car meshes need transforms each frame.
    model.group.traverse((o) => {
      if (o.isMesh && !model.near.includes(o)) {
        o.updateMatrix()
        o.matrixAutoUpdate = false
      }
    })
    model.group.add(model.far)
    // Write car depth before the road so covered asphalt skips its expensive
    // reflection and microfacet shader. Group sort keys reset at nested groups.
    model.group.traverse((part) => {
      if (part.isGroup) part.renderOrder = c.name === 'You' ? -3 : -1
    })
    for (const flap of [...model.chassis.front,model.chassis.flap]) flap.matrixAutoUpdate = true
    model.group.userData.vehicle=true
    scene.add(model.group)
    return model
  })
  const ghost = distantModel(0x43ffef)
  ghost.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone()
      o.material.transparent = true
      o.material.opacity = 0.35
      o.material.depthWrite = false
      o.castShadow = false
    }
  })
  scene.add(ghost)
  const hero = models[cars.find((c) => c.name === 'You').id]
  const updateCockpit = await cockpit(hero)
  const reflectWater = puddles(renderer, scene, update.surface, hero.group)
  const updateControl = trackside(scene)
  const debris = crashFX(scene,models)
  const contacts=contactLighting(scene,models)
  const line = racingLine(scene)
  const updateEffects = effects(scene)
  const reflect = mirrors(renderer, scene, models, hero)
  let swing = 0,
    boostZoom = 0
  let quality = -1
  let w,
    h,
    scale = 1,
    frameTime = 1 / 60,
    count = 0
  function render(race, mode, dt) {
    if (quality !== (race.options.quality ?? 1)) {
      quality = race.options.quality ?? 1
      scale = quality === 0 ? 0.76 : 1
      frameTime = 1 / 60
      count = 0
      w = 0
    }
    if (innerWidth !== w || innerHeight !== h) {
      w = innerWidth
      h = innerHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          quality === 2 ? 2 : 1.5,
          Math.sqrt(
            (quality === 2 ? 2400000 : quality === 0 ? 1550000 : 2000000) /
              (w * h),
          ),
        ) * scale,
      )
      renderer.setSize(w, h, false)
    }
    const sky = race.options.night ? 2 : race.options.weather
    if (sky !== reflectionWeather) captureWeather(sky)
    const p = race.player
    const backwards = Math.cos(p.yaw)<0

    const onboard = mode === 1 || mode === 3 || mode === 4
    const far = mode === 2
    const distances = race.cars
      .filter((c) => c !== p && !c.dnf && !c.inactive)
      .map((c) => gap(p, c)*(backwards?-1:1))
      .filter((d) => d > -4)
      .sort((a, b) => Math.abs(a) - Math.abs(b))
    const limit = Math.min(
      quality === 0 ? 11 : quality === 2 ? 26 : 18,
      Math.abs(distances[quality === 0 ? 0 : quality!==2 && scale < 0.88 ? 1 : 3] ?? 30) +
        0.01,
    )
    for (const c of race.cars) {
      const { group, wheels, chassis, illuminate } = models[c.id]
      const delta = gap(p, c)*(backwards?-1:1)
      group.visible =
        (!race.qualifying || c === p) &&
        !c.inactive &&
        (!c.dnf || c === p || race.time-(c.hitPoint?.time??-10)<4) &&
        delta >= (mode === 6 ? -310 : onboard ? -135 : -12) &&
        delta < (mode === 6 ? 12 : 320) &&
        (!c.finished || c === p || c.d < race.options.laps * length + 450)
      if (!group.visible) continue
      const { p: center, r, t, angle, bank } = frame(c.d)
      group.position.copy(center).addScaledVector(r, c.x)
      if (c.pit)
        group.position.y +=
          0.08 +
          (c.stop ? 0.105 * Math.sin((Math.PI * c.stop) / c.stopTotal) : 0)
      group.rotation.set(Math.asin(t.y)*Math.cos(c.yaw), -angle - c.yaw, -Math.asin(t.y)*Math.sin(c.yaw), 'YXZ')
      const detail =
        c === p ||
        (Math.abs(delta) < limit && delta > -4) ||
        (mode === 7 && Math.abs(c.d - (Math.floor(p.d / 95) * 95 + 79)) < 55)
      models[c.id].far.visible = !detail
      const flash =
        (race.wet && (race.time + c.id * 0.119) % 0.32 < 0.17) ||
        c.braking > 0.35 ||
        (c.boost && race.time % 0.28 < 0.12)
      models[c.id].flash=flash

      for (const part of models[c.id].near) part.visible = detail
      if (!detail) continue
      fitTyres(models[c.id], c.tyres[0].compound)
      chassis.flap.rotation.x = (c.drs ? 1.02 : 0) - c.rearDamage*.45
      chassis.flap.rotation.z = c.rearDamage*(c.impactSide||1)*.17
      chassis.flap.visible = c.rearDamage < .93
      chassis.helmet.visible = !(c === p && mode === 4)
      chassis.position.y = c.heave
      for (const [j, flap] of chassis.front.entries()) {
        flap.visible = !(
          c.wingDamage >= 0.68 && j === (c.damagedSide > 0 ? 1 : 0)
        )
        const affected=j===(c.damagedSide>0?1:0)
        flap.rotation.x = -0.000002 * c.v * c.v - (affected?.24:.025) * c.wingDamage
        flap.rotation.z = (affected ? (j?1:-1)*.15 : 0) * c.wingDamage
      }
      chassis.rotation.set(c.pitch, 0, c.roll - bank * 0.55)
      illuminate(flash ? (race.wet ? 18 : 6.7) : 1.4)
      for (const [i, wheel] of wheels.entries()) {
        wheel.visible = !(
          c.stop &&
          c.stop / c.stopTotal < 0.74 &&
          c.stop / c.stopTotal > 0.32
        )
        // Lose rolling radius on both axes so a punctured wheel doesn't wobble.
        const flat = c.tyres[i].puncture
        wheel.scale.set(1, flat ? 0.83 : 1, flat ? 0.83 : 1)
        if (wheel.disc) {
          const heat = clamp((c.tyres[i].brake - 380) / 460, 0, 1)
          wheel.disc.material.color.setRGB(
            0.075 + heat * 4,
            0.068 + 0.49 * heat * heat,
            0.065,
          )
        }
        wheel.rotation.order = 'YXZ'
        if (!c.tyres[i].lock) wheel.rotation.x = -c.travel / (flat?.303:.365)
        const edge = Math.abs(
          c.x + wheel.position.x - wheel.position.z * Math.sin(c.yaw),
        )
        wheel.position.y =
          (flat ? 0.303 : 0.365) +
          0.05 * clamp(1 - Math.abs(edge - 8.08) / 0.72, 0, 1)
        if (i < 2) {
          const upright = wheel.upright
          upright.position.copy(wheel.position)
          upright.rotation.y = wheel.rotation.y = -c.wheelAngle - (i===(c.damagedSide>0?1:0)?c.bendDamage*1.9:0)
        }
      }
    }
    ghost.visible = !!race.ghost
    if (ghost.visible) {
      const [d, x, yaw] = race.ghost,
        { p: center, r, t, angle } = frame(d)
      ghost.position.copy(center).addScaledVector(r, x)
      ghost.rotation.set(Math.asin(t.y), -angle - yaw, 0, 'YXZ')
    }
    const car = models[p.id].group

    // The camera follows chassis heading, even when crossing the track.
    // Filter a small slip / turn lead in car space, never the circuit tangent.
    const look = clamp(p.sideslip * 0.42 - p.yawRate * 0.072, -0.13, 0.13)
    swing = dt ? damp(swing, look, 10, dt) : look
    boostZoom = dt ? damp(boostZoom, p.boost ? 2.75 : 0, 6, dt) : 0
    const angle = -car.rotation.y + (mode === 0 || far ? swing : 0)
    const shake =
      ((Math.abs(p.x) > 7.45 ? 0.019 : 0.002) * p.v) / 60 +
      p.impact * 0.059 +
      p.flat * Math.min(1, p.v / 25) * 0.031
    const back =
      mode === 4
        ? 0.012
        : mode === 5
          ? -2.28
          : mode === 6
            ? 2.55
            : onboard
              ? 0.345
              : far
                ? 7.55
                : 5.61
    const up =
      (mode === 4
        ? 0.976 + p.setup.seat * 0.001
        : mode === 5
          ? 0.55
          : mode === 6
            ? 0.96
            : onboard
              ? 1.195 + p.setup.seat * 0.001
              : far
                ? 3.13
                : 1.94) +
      p.heave * (onboard ? 0.94 : 0.32)
    const pitch =
      car.rotation.x -
      (mode === 4
        ? 0.092
        : mode === 5
          ? 0.041
          : mode === 6
            ? 0.055
            : onboard
              ? 0.161
              : far
                ? 0.247
                : 0.139) +
      p.pitch * (onboard ? 0.78 : 0.29)
    camera.position
      .copy(car.position)
      .add(
        new T.Vector3(
          -Math.sin(angle) * back,
          up -
            back * Math.sin(car.rotation.x) +
            shake * Math.sin(124 * race.time),
          Math.cos(angle) * back,
        ),
      )
    camera.rotation.set(pitch, -angle, p.roll * (onboard ? 0.68 : 0.31), 'YXZ')
    if (mode === 3) camera.position.addScaledVector(frame(p.d).r, 0.115)
    if (mode === 4) camera.rotation.y -= clamp(p.yawRate * 0.065, -0.075, 0.075)
    if (mode === 6)
      camera.rotation.set(-car.rotation.x - 0.09, -angle + Math.PI, 0, 'YXZ')
    camera.fov =
      (onboard ? p.setup.fov : far ? 55 : 52) +
      p.v * 0.056 +
      boostZoom +
      clamp((1.27 - camera.aspect) * 32, 0, 30)
    if (mode === 7) {
      const { p: center, r } = frame(Math.floor(p.d / 95) * 95 + 79)
      camera.position.copy(center).addScaledVector(r, 10.5)
      camera.position.y += 4.3
      camera.lookAt(car.position)
      camera.fov = clamp(340 / camera.position.distanceTo(car.position), 13, 44)
    }
    camera.updateProjectionMatrix()
    update(camera, car.position, sky, race)
    const d = (p.d + length) % length
    scene.environment = reflections[Number(d > 198 && d < length - 175)].texture
    updateCockpit(race, onboard)
    updateEffects(race, camera, dt)
    updateControl(race)
    debris(race,camera)
    line(race)
    // Reuse one world transform update across all three cameras.
    scene.matrixWorldAutoUpdate = false
    for(const o of scene.children) {
      if(!o.visible)continue
      if(o.userData.vehicle) {
        // Three's normal recursive update also visits the inactive LOD tree.
        o.updateWorldMatrix(false,false)
        for(const part of o.children) if(part.visible) part.updateWorldMatrix(false,true)
      }else o.updateMatrixWorld()
    }
    // Stagger the two secondary scene draws. Keep off-screen cars on the cheap model.
    contacts(race,camera)
    if (!race.wet || !onboard || count % 2 === 0 || !dt)
      reflectWater(race, camera, mode, quality)
    if (count % 2 === 1 || !dt) reflect(race, onboard)
    renderer.shadowMap.autoUpdate =
      dt === 0 || count % (scale < 0.84 ? 3 : 2) === 0
    present(
      scene,
      camera,
      p,
      race.time,
      quality,
      race.options.blur !== false,
      race.wet,
    )
    if (dt > 0) {
      frameTime = damp(frameTime, Math.min(dt, 0.05), 4, dt)
      if (++count % 36 === 0 && quality!==2) {
        const next = clamp(
          scale +
            (frameTime > 0.0195
              ? -0.075
              : frameTime < 0.01672 && count % 144 === 0
                ? 0.04
                : 0),
          0.6,
          quality === 0 ? 0.8 : 1,
        )
        if (next !== scale) {
          scale = next
          w = 0
        }
      }
    }
  }
  render.dispose = () => {
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    reflections.forEach((m) => m.dispose())
    renderer.dispose()
  }
  return render
}
