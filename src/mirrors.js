import * as T from 'three'
import { add, flat } from './materials.js'
import { gap } from './race.js'

// One wide rear camera feeds the two mirrors. Each glass samples a different
// side of its image, overlapping slightly to keep a following car in view.
export function mirrors(renderer, scene, models, hero) {
  const target = new T.WebGLRenderTarget(384, 68)
  const camera = new T.PerspectiveCamera(17, 512 / 90, 0.12, 1850)
  for (const s of [-1, 1]) {
    const geo = new T.PlaneGeometry(0.171, 0.047)
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < 4; i++)
      uv.setX(i, (s === 1 ? 0.59 : 1) - 0.59 * uv.getX(i))
    const glass = add(
      hero.chassis,
      geo,
      flat(0xbac2ce, { map: target.texture, fog: false }),
      s * 0.544,
      0.69,
      -0.439,
      false,
    )
    glass.receiveShadow = false
  }
  let last = -1
  return (race, active) => {
    if (!active) {
      last = -1
      return
    }
    if (race.time >= last && race.time - last < 0.071) return
    last = race.time
    const { group } = hero
    camera.position
      .set(0, 1.07, 1.55)
      .applyEuler(group.rotation)
      .add(group.position)
    camera.rotation.set(
      -0.062 - group.rotation.x,
      group.rotation.y + Math.PI,
      0,
      'YXZ',
    )
    const shown = models.map((m) => m.group.visible)
    for (const c of race.cars) {
      const distance = gap(race.player, c)*(Math.cos(race.player.yaw)<0?-1:1)
      models[c.id].group.visible =
        !race.qualifying &&
        !c.inactive &&
        !c.dnf &&
        c !== race.player &&
        distance < 0 &&
        distance > -135 &&
        !c.finished
    }
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = true
    models.forEach((m, i) => (m.group.visible = shown[i]))
  }
}
