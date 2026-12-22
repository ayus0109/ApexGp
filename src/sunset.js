import * as T from 'three'
import { add, random, painted } from './materials.js'
import { tyreDeposits } from './asphalt.js'

export const lightDirection = new T.Vector3(0.166, 0.205, -1).normalize()

// The panorama covers the bright half of the sky. Use the mountain end of
// the same panorama behind the driver to avoid a second reflected sun.
export function sunset(scene, sky) {
  const material = new T.ShaderMaterial({
    uniforms: {
      weather: { value: 0 },
      sky: { value: sky },
      sunDir: { value: lightDirection },
    },
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `
    varying vec3 ray;
    void main(){
     ray=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    uniform sampler2D sky;
    uniform float weather;
    uniform vec3 sunDir;
    varying vec3 ray;
    void main(){
     vec3 v=normalize(ray);
     float a=atan(v.x,-v.z);
     float u=.672+(a-.1645)*.306;
     if(u>1.)u=1.-(u-1.)*.57;
     if(u<0.)u=-u;
     float h=v.y/max(.001,length(v.xz));
     float y=.185+h*.735;
     float peak=1.-smoothstep(.09,.77,abs(u-.672));
     y+=.035*(1.-peak);
     vec3 c=texture2D(sky,vec2(u,y)).rgb;
     float wrap=smoothstep(1.45,2.24,a);
     float back=.33983+(3.14159-a)*.27;
     c=mix(c,texture2D(sky,vec2(back,.185+h*.735+.035*smoothstep(.09,.77,abs(back-.672)))).rgb,wrap);
     float radius=distance(v,sunDir);
     float light=exp(-radius*6.);
     c=mix(c*vec3(.86,.97,1.1),c*vec3(1.38,1.03,.79),smoothstep(.25,.8,c.r));
     c*=.86+light*.83;
     c=mix(c,vec3(.32,.29,.28),1.-smoothstep(-.15,.014,v.y));
     c+=vec3(12.,8.,4.)*(1.-smoothstep(.006,.011,radius));
     c+=vec3(.65,.34,.12)*exp(-radius*23.);
     if(weather>.5){
       float clouds=dot(texture2D(sky,vec2(u,y)).rgb,vec3(.3,.6,.1));
       float bank=pow(clouds,.55);
       vec3 storm=vec3(.37,.435,.52)*(.42+bank*.88);
       vec3 night=vec3(.014,.024,.055)*(.26+bank*.63);
       c=mix(storm,night,weather-1.);
     }
     gl_FragColor=vec4(c,1.);
    }`,
  })
  const dome = add(
    scene,
    new T.SphereGeometry(1400, 64, 32),
    material,
    0,
    0,
    0,
    false,
  )
  // Fill only uncovered sky pixels after writing opaque geometry depth.
  dome.renderOrder = 100
  scene.fog = new T.FogExp2(0x92868a, 0.00246)
  const sun = new T.DirectionalLight(0xffd29d, 4.65)
  const ambient = new T.HemisphereLight(0xd6e4ff, 0x777682, 1.28)
  scene.add(sun, sun.target, ambient)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -31,
    right: 31,
    bottom: -23,
    top: 23,
    near: 1,
    far: 230,
  })
  sun.shadow.normalBias = 0.011
  sun.shadow.bias = -0.000052
  sun.shadow.radius = 1.65
  const offset = lightDirection.clone().multiplyScalar(115)
  return (camera, p, weather = 0) => {
    material.uniforms.weather.value = weather
    scene.fog.color.setHex([0x92868a, 0xa4b4c5, 0x293454][weather])
    scene.fog.density = [0.00246, 0.0059, 0.0072][weather]
    sun.color.setHex(weather ? 0xd6e7ff : 0xffd29d)
    sun.intensity = [4.65, 1.02, 0.56][weather]
    sun.castShadow = !weather
    ambient.intensity = [1.28, 2.19, 1.08][weather]
    scene.environmentIntensity = [0.84, 0.53, 0.215][weather]
    dome.position.copy(camera.position)
    sun.position.copy(p).add(offset)
    sun.target.position.copy(p)
  }
}

// Generate material maps locally. Coarse patches and rubber deposits follow
// track coordinates, but the fine aggregate is sampled on a different scale.
export function pavement() {
  const rng = random(3409)
  const deposits = tyreDeposits()
  deposits.anisotropy = 4
  const grain = painted(1024, 1024, (ctx, w, h) => {
    const data = ctx.createImageData(w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const rough = rng()
      data.data[i] = (rng() + rng() + rough) * 79
      data.data[i + 1] = rough * 255
      data.data[i + 2] = rng() * 255
      data.data[i + 3] = 255
    }
    ctx.putImageData(data, 0, 0)
  })
  grain.colorSpace = T.NoColorSpace
  // Isotropic noise has no directional features to preserve at glancing angles.
  grain.anisotropy = 1
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  const map = painted(1536, 2048, (c, w, h) => {
    c.fillStyle = '#595a5e'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 30000; i++) {
      const x = rng() * w,
        y = rng() * h
      c.fillStyle = rng() < 0.5 ? '#03041109' : '#bcc3c809'
      const radius = 2 + rng() ** 3 * 45
      for (const j of [-1, 0, 1]) {
        if (y + j * h < -radius || y + j * h > h + radius) continue
        c.beginPath()
        c.ellipse(x, y + j * h, radius * 0.45, radius, 0, 0, Math.PI * 2)
        c.fill()
      }
    }
    // Older rubber along the two sides of the grid. The main groove is
    // applied separately in the shader since it moves from apex to apex.
    for (let i = 0; i < 1350; i++) {
      const x = (rng() < 0.5 ? 0.28 : 0.72) * w + (rng() + rng() - 1) * 200
      const y = rng() * h
      const size = rng() * h * 0.82
      c.fillStyle = '#05081609'
      const width = 2 + rng() * 11
      c.fillRect(x, y, width, size)
      if (y + size > h) c.fillRect(x, y - h, width, size)
    }
    for (let i = 0; i < 120; i++) {
      const x = rng() * w,
        y = rng() * h
      c.strokeStyle = '#16131a30'
      c.lineWidth = 0.5 + rng() * 1.7
      c.beginPath()
      c.moveTo(x, y)
      for (let j = 0; j < 36; j++) c.lineTo(x + j * 0.71 + rng() * 7, y + j * 6)
      c.stroke()
    }
    for (const x of [w * 0.333, w * 0.667]) {
      c.fillStyle = '#18171c6b'
      c.fillRect(x, 0, 3, h)
      c.fillStyle = '#b5b2ae3f'
      c.fillRect(x + 3, 0, 2, h)
    }
    // Embed the boundary paint in the asphalt so it catches reflections,
    // stays flush with the road and never z-fights in a low nose camera.
    for (const side of [-1, 1]) {
      const x = w * (0.5 + (side * 7.23) / 15.2)
      c.fillStyle = '#dfdfd5'
      c.fillRect(x - 8, 0, 16, h)
      for (let i = 0; i < 3300; i++) {
        c.fillStyle = rng() < 0.12 ? '#51525bef' : '#52525b36'
        c.fillRect(x + rng() * 19 - 10, rng() * h, 0.5 + rng() * 2, rng() * 7)
      }
    }
    // Loose rubber collects away from the racing line. Use a broad size
    // distribution with small cast shadows and a glint on the raised edges.
    for (let i = 0; i < 13000; i++) {
      const edge = 8 + rng() ** 2 * 239
      if (edge > 25 && edge < 48 && rng() < 0.84) continue
      const x = rng() < 0.5 ? edge : w - edge
      const y = rng() * h
      const width = 1 + rng() ** 3 * 3.8
      const height = width * (0.55 + rng() * 0.82)
      c.fillStyle = '#15131759'
      c.fillRect(x + 1, y + 1, width + 1, height + 1)
      c.fillStyle = '#131318ce'
      c.fillRect(x, y, width, height)
      c.fillStyle = '#9b989563'
      c.fillRect(x, y, width * 0.6, 1)
    }
  })
  map.wrapT = T.RepeatWrapping
  const road = new T.MeshStandardMaterial({
    map,
    roughness: 0.72,
    metalness: 0.04,
  })
  road.userData.water = {
    wet: { value: 0 },
    moisture: { value: 0 },
    aggregate: { value: grain },
    tyreMap: { value: deposits },
    reflectionMap: { value: null },
    reflectionMatrix: { value: new T.Matrix4() },
  }
  road.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, road.userData.water)
    shader.vertexShader =
      'attribute vec3 linePath; attribute float buildup; varying vec4 rubberUV; varying vec4 reflected; uniform mat4 reflectionMatrix;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
    rubberUV=vec4(linePath,buildup);
    reflected=reflectionMatrix*modelMatrix*vec4(transformed,1.);`,
      )
    shader.fragmentShader =
      'uniform sampler2D aggregate, reflectionMap, tyreMap; varying vec4 rubberUV; varying vec4 reflected; uniform float wet, moisture;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
   #include <map_fragment>
   vec2 coord=vMapUv*vec2(2.9,6.);
   vec3 noise=texture2D(aggregate,coord).rgb-.5;
   float stain=texture2D(aggregate,coord*.038).r-.5;
   vec2 rubber=texture2D(tyreMap,rubberUV.xy).rg;
   float polish=clamp(rubber.r*(.66+.37*rubberUV.z+.58*rubberUV.w)+rubber.g*(.10+.86*rubberUV.z),0.,1.);
   diffuseColor.rgb*=max(.21,1.+noise.x*1.42+stain*.48+noise.y*.31)*(1.-.61*polish);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.798+noise.r*.29+stain*.19-polish*.19-moisture*.18,.34,.97);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
   #include <normal_fragment_maps>
   // World-space microfacets stay attached to the asphalt as the camera turns.
   normal=normalize(normal+mat3(viewMatrix)*vec3(noise.y,0.,noise.z)*(.20-.06*polish));
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   if(wet>.5 && reflected.w>0. && reflected.w<98.){
     vec2 uvWater=reflected.xy/reflected.w*.5+.5;
     float waterDepth=smoothstep(-.15,.16,stain+noise.y*.2-.13*polish);
     float rough=.26+.74*(1.-waterDepth);
     vec2 ripple=texture2D(aggregate,coord*vec2(.17,1.1)).gb-.5;
     uvWater+=vec2(.014,.055)*(noise.gb+.74*ripple)*rough;
     vec3 reflectedLight=texture2D(reflectionMap,uvWater).rgb*.42;
     for(int i=1;i<=2;i++){
       vec2 stepY=vec2(.0012,.009)*float(i)*rough;
       reflectedLight+=.145*(texture2D(reflectionMap,uvWater+stepY).rgb+texture2D(reflectionMap,uvWater-stepY).rgb);
     }
     float grazing=max(0.,1.-abs(dot(normal,normalize(vViewPosition))));
     float fresnel=grazing*grazing*grazing;
     float mixAmount=(.16+waterDepth*.23+fresnel*.32)*(1.-smoothstep(30.,98.,reflected.w));
     outgoingLight=mix(outgoingLight*(1.-.36*moisture),reflectedLight,mixAmount*moisture);
   }
   #include <opaque_fragment>
   `,
        )
  }
  return road
}
