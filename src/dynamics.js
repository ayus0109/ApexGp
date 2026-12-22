import { setup } from './setup.js'
import { fit, patch } from './tyres.js'
import { power } from './power.js'
import { clamp, damp } from './circuit.js'
import { aiTurnRate } from './ai.js'
// SI units. The circuit tangent is the reference frame. Positive angles and
// velocity point right. Distances from the centre of mass sum to the wheelbase.
const front = 1.84,
  rear = 1.616,
  base = front + rear
const gravity = 9.81
export function initialDynamics(options = {}, wet = false) {
  const config = setup(options)
  return {
    setup: config,
    fuel: config.fuel,
    tyres: fit(config.compound ? config.compound - 1 : wet ? 4 : 1),
    mass: 798 + config.fuel,
    rev: 0.22,
    drs: false,
    flat: 0,
    bottom: 0,
    deploy: 0,
    clutch: 0,
    limiter: false,
    sideslip: 0,
    yawRate: 0,
    reverseHold: 0,
    keyLock: 0,
    wheelAngle: 0,
    accel: 0,
    lateral: 0,
    throttle: 0,
    braking: 0,
    load: 0,
    skid: 0,
    travel: 0,
    heave: 0,
    vertical: 0,
    pitch: 0,
    roll: 0,
    shift: 0,
    gear: 0,
    kerb: 0,
    grass: 0,
    wake: 0,
    impactSide: 0,
  }
}
export function gearAt(v) {
  return v < 0.2
    ? 0
    : 1 + [26, 37, 48, 58, 67, 75, 82].filter((x) => v >= x).length
}
export function surfaceAt(x) {
  const edge = Math.abs(x)
  return {
    kerb: clamp(1 - Math.abs(edge - 7.98) / 0.67, 0, 1),
    grass: clamp((edge - 8.42) / 0.74, 0, 1),
  }
}
export function drive(
  car,
  input,
  assist,
  dt,
  road,
  tow,
  wet = false,
  computer = false,
) {
  const { gas, brake, left, right } = input
  const direction = car.gear < 0 ? -1 : 1
  const v = Math.abs(car.v),
    s = car.setup
  const water = Number(wet)
  car.mass = 798 + car.fuel - (car.lightness || 0)
  const digital = Number(!!right) - Number(!!left)
  let control = clamp(input.axis ?? 0, -1, 1)
  // Ramp each key press independently, so two opposite taps give matched
  // steering impulses. Analogue sticks already have their own response curve.
  if (digital) {
    if (car.keyLock * digital < 0) car.keyLock = 0
    car.keyLock = digital * Math.min(1, Math.abs(car.keyLock) + dt * .04 * s.keyRate)
    control = digital * 0.32 + car.keyLock * 0.68
  } else car.keyLock = 0
  car.steer = damp(car.steer, control, computer ? (control ? 9 : 14) : 19, dt)
  car.throttle = damp(
    car.throttle,
    gas && !brake ? Number(gas) : 0,
    gas ? 26 : 17,
    dt,
  )
  car.braking = damp(
    car.braking,
    brake ? Number(brake) : 0,
    brake ? 31 : 24,
    dt,
  )
  car.wake = damp(car.wake, tow, 4, dt)
  const l = surfaceAt(car.x - 0.83),
    r = surfaceAt(car.x + 0.83)
  car.grass = (l.grass + r.grass) * 0.5
  car.kerb = Math.max(r.kerb, l.kerb)
  if (car.pit) car.grass = car.kerb = 0
  const off = car.grass
  const k = road.bend / clamp(1 - road.bend * car.x, 0.76, 1.24)
  const gear = gearAt(v)
  let engine = power(car, input, dt, gear)
  const clearance =
    s.ride + 1000 * (car.heave - Math.abs(car.roll) * 0.28 + car.pitch * 0.38)
  car.bottom = clamp((13 - clearance) / 9, 0, 1)
  const floor =
    (1 - 0.32 * car.bottom) *
    (1 - 0.003 * (s.ride - 36)) *
    (1 - (car.floorDamage || 0) * 0.2)
  const frontAero =
    (0.43 + 0.0026 * (s.frontWing - 25) - 0.72 * car.pitch) *
    (1 - (car.wingDamage || 0) * 0.45)
  const rearAero = (0.57 + 0.0029 * (s.rearWing - 25) + (car.drs ? -0.14 : 0)) * (1-.38*(car.rearDamage||0))
  const aero = (car.aero =
    ((0.0057 *
      v *
      v *
      (1 - 0.19 * car.wake) *
      floor *
      (frontAero + rearAero) *
      814) /
      car.mass) *
    (car.aeroUpgrade || 1))
  const grip = (21.4 + aero) * (1 - water * 0.27) * (1 - off * 0.67)
  const transfer = clamp((-car.accel * 0.28) / base, -1.65, 1.95)
  const frontLoad =
    (gravity * rear) / base +
    transfer +
    (aero * frontAero) / (frontAero + rearAero)
  // Blend the parking-speed bicycle model into dynamic tyre forces. At low
  // speed, the geometric slip angle is not a loss of rear traction.
  const dynamic = clamp((v - 6) / 11, 0, 1)
  // Allow the rear tyres to generate cornering force under power. Blend in
  // torque reduction as the front wheels turn or the rear starts to slide.
  if (!computer && s.tc) {
    const rearGrip = grip * (1 - frontLoad / (gravity + aero))
    const demand = Math.max(
      Math.abs(car.steer),
      car.load,
      Math.abs(car.sideslip) * 15,
    )
    const reserve =
      rearGrip * Math.sqrt(Math.max(0.18, 0.72 - 0.62 * demand * demand))
    const cut = clamp(demand * 8, 0, 1) * (s.tc === 2 ? 1 : 0.6)
    engine -= dynamic * cut * Math.max(0, engine - reserve)
  }
  const stopping = car.braking * (21.6 + aero) * (s.abs ? 0.98 : 1.21)
  const drag =
    (0.00115 *
      v *
      v *
      (1 - car.wake * 0.29) *
      (1 +
        0.003 * (s.frontWing - 25) +
        0.005 * (s.rearWing - 25) -
        (car.drs ? 0.19 : 0)) *
      814) /
    car.mass
  const resistance =
    0.49 +
    (wet ? 0.015 * v : 0) +
    1.55 * (1 - car.throttle) +
    off * (0.5 + v * 0.179) +
    road.t.y * gravity * direction +
    car.bottom * 0.9 +
    (s.ers === 0 ? 0.45 : 0)
  // Player input commands front wheel angle, never a target lane or heading.
  // Limit full lock at speed by the usable lateral acceleration (v² / radius).
  // A small extra slip angle accounts for understeer at high speed.
  // Extra rack travel for manoeuvring within the track width at walking pace.
  const lock = clamp(0.047 + 5.7 / (v + 6), 0.092,
    computer ? .315 : .315+.17*clamp((13-v)/7,0,1))
  let turnRate, command
  if (computer) {
    turnRate = aiTurnRate(car, k)
    command = clamp(
      Math.atan((base * turnRate) / Math.max(v, 8)) +
        0.072 * (turnRate - car.yawRate),
      -lock,
      lock,
    )
  } else {
    const request = clamp((car.bendDamage || 0) + car.steer, -1, 1)
    const maxRate = Math.min((v * Math.tan(lock)) / base, grip / Math.max(1, v))
    turnRate = request * maxRate
    const rack = Math.atan((base * grip) / Math.max(1, v * v)) + 0.02
    command = request * Math.min(lock, rack)
  }
  car.wheelAngle = damp(car.wheelAngle, command, 23, dt)
  // Longitudinal and lateral tire loads share a friction ellipse. Rear drive
  // and front brake bias are applied separately before the yaw moment.
  const inv = 1 / Math.max(12, v)
  const slipF = car.wheelAngle - car.sideslip - front * car.yawRate * inv
  const slipR = -car.sideslip + rear * car.yawRate * inv
  const cornering = (1 + v * v * 0.00017) * (wet ? 0.84 : 1)
  let fx = 0,
    fyF = 0,
    fyR = 0
  const rollLoad = clamp(
    (car.lateral * 0.28) / 1.65 + car.roll * 7,
    -0.36 * (gravity + aero),
    0.36 * (gravity + aero),
  )
  car.flat = 0
  for (let i = 0; i < 4; i++) {
    const f = i < 2,
      side = i % 2 ? 1 : -1
    const split = f
      ? 0.48 + (s.spring - 5) * 0.018
      : 0.52 - (s.spring - 5) * 0.018
    const normal = Math.max(
      0.1,
      (f ? frontLoad : gravity + aero - frontLoad) * 0.5 -
        side * rollLoad * split,
    )
    const traction =
      1 -
      side *
        clamp(rollLoad / (gravity + aero), -0.28, 0.28) *
        (1 - s.diff * 0.01) *
        2
    const demand =
      (f ? 0 : engine * 0.5 * traction) -
      stopping * (f ? s.bias / 100 : 1 - s.bias / 100) * 0.5
    const wheel = car.tyres[i]
    patch(
      wheel,
      i,
      car,
      normal,
      demand,
      f ? slipF : slipR,
      (f ? 86 : 104.5) * cornering,
      dt,
      water,
    )
    car.flat = Math.max(car.flat, wheel.flat, wheel.puncture ? 0.8 : 0)
    fx += wheel.fx
    if (f) fyF += wheel.fy
    else fyR += wheel.fy
  }
  const lateral = fyF + fyR + (road.bank || 0) * gravity
  // Tire aligning moment and controlled differential limit runaway rotation.
  const safeRate = clamp(turnRate, -grip / (v + 1), grip / (v + 1))
  const stabilize = clamp((Math.abs(car.sideslip) - 0.025) * 20, 0, 1)
  // Passive damping keeps rear-drive slip from increasing indefinitely.
  // Stability assist raises damping without any lane or heading targets.
  // The AI's steering controller supplies its own damping.
  const damping = computer ? 5 : assist ? 13 : 6.1
  const alignment = computer ? 0 : assist ? 55 : 27.5
  const yawAccel =
    (front * fyF - rear * fyR) / 1.88 +
    (safeRate - car.yawRate) * (damping + stabilize * 13) +
    car.sideslip * (alignment + stabilize * 36)
  const slowRate = (direction * v * Math.tan(car.wheelAngle)) / base
  car.yawRate = clamp(
    (car.yawRate + yawAccel * dt) * dynamic + slowRate * (1 - dynamic),
    -1.92,
    1.92,
  )
  car.sideslip = clamp(
    (car.sideslip + dt * (lateral * inv - car.yawRate)) * dynamic +
      (1 - dynamic) * Math.atan((rear * Math.tan(car.wheelAngle)) / base),
    -0.31,
    0.31,
  )
  const trajectory = car.yaw + car.sideslip
  const heading = car.yaw + (car.yawRate - k * car.v * Math.cos(trajectory)) * dt
  // The relative angle can turn through a complete circle. Only the AI has
  // a road-following controller. Keep human headings continuous for replays.
  car.yaw = computer ? clamp(heading,-.64,.64) : heading
  car.lateral = dynamic * lateral + (1 - dynamic) * car.v * slowRate
  car.load = clamp(Math.abs(car.lateral) / grip, 0, 1)
  car.skid = damp(
    car.skid,
    clamp((Math.max(Math.abs(slipF), Math.abs(slipR)) - 0.066) * 8, 0, 1) *
      dynamic,
    12,
    dt,
  )
  const scrub =
    Math.abs(car.lateral) * Math.min(0.25, Math.abs(slipF) + Math.abs(slipR))
  const accel = fx - drag - resistance - scrub
  car.v = direction * clamp(v + accel * dt, 0, direction < 0 ? 8.3 : 96)
  car.accel = damp(car.accel, (Math.abs(car.v) - v) / dt, 18, dt)
  return car.yaw + car.sideslip
}
export function suspension(car, dt) {
  const bumps =
    car.kerb * (0.024 + 0.014 * Math.sin(car.d * 4.6)) +
    car.grass * 0.016 * Math.sin(car.d * 2.1)
  const hard = car.setup.spring / 5
  const target =
    bumps +
    (car.bump || 0) +
    car.bottom * 0.004 * Math.sin(car.travel * 0.73) -
    (0.0000029 * car.v * car.v) / (0.7 + 0.3 * hard)
  car.vertical +=
    (1380 * (0.6 + 0.4 * hard) * (target - car.heave) - 50 * car.vertical) * dt
  car.heave += car.vertical * dt
  car.pitch = damp(car.pitch, clamp(car.accel * 0.00065, -0.021, 0.013), 17, dt)
  car.roll = damp(
    car.roll,
    clamp(car.lateral * 0.00066, -0.025, 0.025) +
      Math.sign(car.x) * bumps * 0.3,
    15,
    dt,
  )
  car.travel += car.v * dt
}
