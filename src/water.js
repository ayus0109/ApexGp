import * as T from 'three'
import { frame } from './circuit.js'

// Reflect around the tangent plane under the front axle. Reproject the
// capture from world space so it stays attached to the road between updates.
export function puddles(renderer, scene, surface, hero) {
  const camera = new T.PerspectiveCamera()
  const target = new T.WebGLRenderTarget(448, 252, {
    type: renderer.extensions.has('EXT_color_buffer_float')
      ? T.HalfFloatType
      : T.UnsignedByteType,
  })
  const water = surface.material.userData.water
  const normal = new T.Vector3(),
    look = new T.Vector3()
  let prior,
    last = -1,
    lastMode = -1
  return (race, main, mode, quality) => {
    water.wet.value = race.wet ? 1 : 0
    if (!race.wet) return
    if (
      prior === race &&
      mode === lastMode &&
      race.time >= last &&
      race.time - last < (quality === 2 ? 0.05 : quality === 1 ? 0.052 : 0.083)
    )
      return
    prior = race
    last = race.time
    lastMode = mode
    const { p, t, r } = frame(race.player.d + 1.7)
    normal.crossVectors(r, t).normalize()
    camera.copy(main)
    camera.fov += 7
    camera.far = 1800
    camera.updateProjectionMatrix()
    camera.position.sub(p).reflect(normal).add(p)
    camera.up
      .set(0, 1, 0)
      .applyQuaternion(main.quaternion)
      .reflect(normal)
      .negate()
    camera.lookAt(
      main.getWorldDirection(look).reflect(normal).add(camera.position),
    )
    camera.updateMatrixWorld()
    water.reflectionMatrix.value.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    )
    water.reflectionMap.value = target.texture
    surface.visible = false
    if ([1, 3, 4, 5].includes(mode)) hero.visible = false
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = true
    surface.visible = hero.visible = true
  }
}
