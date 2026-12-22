import { ai, teams } from './ai.js'
import {
  signal,
  control,
  limitCheck,
  impact,
  penalty,
  speedCap,
} from './rules.js'
import { pitStep } from './pits.js'
import { selectDirection } from './direction.js'
import { zones, wing } from './power.js'
import { roadAt, length, wrap, pace, clamp } from './circuit.js'
const roadSample={t:{y:0},bend:0,bank:0}

export const roster = [
  ['L. Moretti', 0x1468ee],
  ['J. Navarro', 0xf66604],
  ['A. Keller', 0x00c0aa],
  ['C. Bishop', 0x8538e7],
  ['M. Leroy', 0x007043],
  ['H. Sato', 0xf4ca00],
  ['D. Silva', 0xe5e9f0],
  ['You', 0xe70c19],
  ['M. Costa', 0xe7408b],
  ['T. Hart', 0x225ad7],
]
for (const [i, name] of [
  'R. de Wit',
  'F. Bianchi',
  'K. Novak',
  'S. Brooks',
  'Y. Ori',
  'A. Silva',
  'P. Klein',
  'T. Evans',
  'V. Laurent',
  'A. Diaz',
].entries())
  roster.push([name, roster[i][1]])
export const playerIndex = 7
export { gearAt }
import { drive, gearAt, initialDynamics, suspension } from './dynamics.js'
export const rpmAt = (v) =>
  v < 0.2
    ? 0.22
    : 0.62 +
      0.38 *
        clamp(
          (v - [0, 0, 26, 37, 48, 58, 67, 75, 82][gearAt(v)]) /
            [1, 26, 11, 11, 10, 9, 8, 7, 12][gearAt(v)],
          0,
          1,
        )
export const gap = (a, b) => wrap(b.d - a.d + length / 2) - length / 2
export const grid = (i) => -8 - i * 8
export const lane = (i) => (i % 2 ? 3.35 : -3.35)
export class Race {
  constructor(options) {
    this.options = {
      laps: 3,
      difficulty: 1,
      assist: true,
      weather: 0,
      ...options,
    }
    this.wet = this.options.weather > 0
    this.zones = zones()
    this.rubber = new Float32Array(Math.ceil(length / 8))
    this.water = +this.wet
    this.flag = ''
    this.level = 0
    this.radio = ''
    this.radioEnd = 0
    this.leader = 0
    this.bestSector = [Infinity, Infinity, Infinity]
    this.sectors = []
    this.sectorStart = 0
    this.time = 0
    this.cars = roster.map(([name, color], id) =>
      Object.assign(
        initialDynamics(id === playerIndex ? this.options.tune : {}, this.wet),
        {
          id,
          team: teams[id % 10],
          power: 1.025 - (id % 10) * 0.006,
          management: 0.91 + (id % 6) * 0.034,
          skill: {
            pace: 1.028 - (id % 10) * 0.005 - (id > 9 ? 0.009 : 0),
            wet: 0.96 + (id % 7) * 0.009,
            craft: 0.84 + (id % 5) * 0.06,
            consistency: 0.999 + (id % 5) * 0.00019,
          },
          penalty: 0,
          warnings: 0,
          box: false,
          pit: false,
          stops: 0,
          nextTyre: this.wet ? 4 : 2,
          wingDamage: 0,
          rearDamage: 0,
          damagedSide: 0,
          floorDamage: 0,
          bendDamage: 0,
          hitUntil: 0,
          dnf: false,
          nextPlan: 0,
          name,
          color,
          d: grid(id),
          x: lane(id),
          v: 0,
          steer: 0,
          yaw: 0,
          charge: 1,
          lapStart: 0,
          sectorN: 0,
          sectorTime: 0,
          times: [],
          marks: new Float64Array(
            Math.ceil((length * this.options.laps) / 5) + 41,
          ),
          finished: 0,
          impact: 0,
          boost: false,
        },
      ),
    )
    this.player = this.cars[playerIndex]
  }
  // Compare the two cars at their latest shared five-metre timing loop.
  interval(a, b) {
    if (a.finished && b.finished) return a.finished - b.finished
    const i = Math.floor(Math.min(a.d, b.d) / 5) + 40
    return a.marks[i] && b.marks[i] ? a.marks[i] - b.marks[i] : null
  }
  order() {
    return this.cars
      .filter((c) => !c.inactive)
      .sort((a, b) =>
        a.dnf !== b.dnf
          ? a.dnf
            ? 1
            : -1
          : a.finished || b.finished
            ? (a.finished || Infinity) +
              a.penalty -
              ((b.finished || Infinity) + b.penalty)
            : b.d - a.d || (a.seed ?? a.id) - (b.seed ?? b.id),
      )
  }
  step(dt, input = {}) {
    this.time += dt
    const { player: p, options: o } = this
    control(this, dt)
    this.leader = -Infinity
    for (const c of this.cars)
      if (!c.inactive && !c.dnf && !c.finished && c.d > this.leader)
        this.leader = c.d
    for (const car of this.cars) {
      if (car.inactive || car.dnf) continue
      if (car.finished) {
        car.d += Math.min(car.v, 35) * dt
        continue
      }

      const { d, v, x, id } = car
      if (this.trial && d / 5 + 45 > car.marks.length) {
        const m = new Float64Array(car.marks.length * 2)
        m.set(car.marks)
        car.marks = m
      }
      const road = roadAt(d,roadSample),
        { bend } = road
      let trajectory
      car.impact = Math.max(0, car.impact - dt)
      let tow = 0
      for (const other of this.cars) {
        const dist = other.d - d
        if (this.qualifying) break
        if (
          !other.inactive &&
          !other.finished && !other.dnf &&
          !other.pit &&
          dist > 5 &&
          dist < 52
        )
          tow = Math.max(
            tow,
            (1 - dist / 52) * clamp(1 - Math.abs(x - other.x) / 2.3, 0, 1),
          )
      }
      const computer = car !== p
      let command = computer ? ai(this, car) : input
      if (!computer && car.setup.brakeAssist && !car.pit && v > 0 && Math.cos(car.yaw) > .6) {
        const brake = clamp((v - pace(d + 10, 28, this.wet)) * 0.3, 0, 1)
        if (brake > (input.brake || 0)) command = { ...input, brake }
      }
      const cap = this.qualifying ? Infinity : speedCap(this, car)
      if (v > cap) command = { ...command, gas: false, brake: 0.6 }
      command = pitStep(this, car, dt, command)
      if (!computer) command = selectDirection(car, command, dt, input)
      const cell = Math.floor(wrap(d) / 8),
        onLine = Math.max(0, 1 - Math.abs(x) / 4)
      const rubber = this.rubber[cell]
      this.rubber[cell] = Math.min(1, rubber + dt * onLine * 0.084)
      car.bump = 0.0014 * Math.sin(d * 2.31) + 0.0008 * Math.sin(d * 7.3)
      car.surfaceGrip =
        1 +
        rubber * onLine * 0.05 -
        Math.max(0, Math.abs(x) - 5) * rubber * 0.025
      const water = this.water * (1 - rubber * onLine * (1 - this.water) * 0.74)
      trajectory = drive(
        car,
        command,
        computer || o.assist,
        dt,
        road,
        tow,
        water,
        computer,
      )
      limitCheck(this, car)
      suspension(car, dt)
      if (!car.pit) car.x += Math.sin(trajectory) * car.v * dt
      const next =
        d +
        (car.v * Math.cos(trajectory) * dt) / clamp(1 - bend * x, 0.76, 1.24)
      car.d = next
      if (car.kerb > 0.88 && v > 67 && car.tyres[0].wear > 0.66)
        car.tyres[x > 0 ? 1 : 0].puncture = true
      if (car === p && o.dynamic && this.time >= 3 && this.time - dt < 3)
        signal(this, p, 'Rain expected - watch grip')
      if (car === p && car.tyres.some((w) => w.puncture) && !car.warned) {
        signal(this, p, 'Puncture - box this lap')
        car.warned = true
        car.box = true
      }
      if (!car.tyres.some((w) => w.puncture)) car.warned = false
      if (!car.finished && next > d) {
        const line = Math.floor(next / 5)
        if (line !== Math.floor(d / 5) && !car.marks[line + 40])
          car.marks[line + 40] =
            this.time - (dt * (next - line * 5)) / (next - d)
        const crossing = length * ((car.sectorN + 1) / 3)
        if (d < crossing && next >= crossing) {
          const stamp = this.time - (dt * (next - crossing)) / (next - d)
          const sector = car.sectorN++ % 3
          this.bestSector[sector] = Math.min(
            this.bestSector[sector],
            stamp - car.sectorTime,
          )
          car.sectorTime = stamp
        }
        if (car === p) {
          const end = length * ((this.sectors.length + 1) / 3)
          if (d < end && next >= end) {
            const stamp = this.time - (dt * (next - end)) / (next - d)
            this.sectors.push(stamp - this.sectorStart)
            this.sectorStart = stamp
          }
        }
      }
      const prior = car.drsReady
      wing(car, this, d, car.braking > 0.1)
      if (car === p && car.drsReady && !prior) signal(this, p, 'DRS enabled')
      if (
        !car.finished &&
        d < (car.times.length + 1) * length &&
        next >= (car.times.length + 1) * length
      ) {
        const stamp =
          this.time -
          (dt * (next - (car.times.length + 1) * length)) / (next - d)
        car.times.push(stamp - car.lapStart)
        car.lapStart = stamp
        if (!this.trial && car.times.length === o.laps) car.finished = stamp
      }
    }
    for (let i = 0; !this.qualifying && i < this.cars.length; i++) {
      const a = this.cars[i]
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j]
        const ds = gap(a, b),
          dx = b.x - a.x
        if (
          Math.abs(ds) >= 5.2 ||
          Math.abs(dx) >= 2.04 ||
          a.inactive ||
          b.inactive ||
          a.dnf ||
          b.dnf ||
          a.pit ||
          b.pit ||
          a.finished ||
          b.finished
        )
          continue
        const rear = ds > 0 ? a : b,
          front = rear === a ? b : a
        if (Math.abs(ds) > 4.25 && Math.abs(dx) < 1.85) {
          rear.d -= 5.2 - Math.abs(ds)
          const signA = Math.cos(rear.yaw),signB = Math.cos(front.yaw)
          const closing=rear.v*signA-front.v*signB
          if(closing<=0)continue
          if(closing>2)rear.impact=Math.max(rear.impact,Math.min(.32,closing*.018))
          const side=Math.sign(front.x-rear.x)
          if (this.time > 1) {
            const cause=front.v*signB<0 ? front : rear
            if (closing>10 && this.time >=cause.hitUntil) penalty(this,cause,'Causing contact')
            impact(this,rear,closing,side,signA>=0?'nose':'tail')
            impact(this,front,closing*(signB<0?.91:.55),-side,signB>=0?'tail':'nose')
          }
          // Deformable noses absorb part of the impulse. Propagate the
          // remainder into the leading car without changing gear direction.
          if(signA>.7 && signB>.7 && rear.v>=0 && front.v>=0){
            rear.v=Math.min(rear.v,front.v*.96)
            front.v=Math.min(96,front.v+Math.min(10,closing*.34))
          } else {
            rear.v*=.12
            front.v*=.12
          }
        } else {
          const side=Math.sign(dx||1)
          const lateral=(a.v*Math.sin(a.yaw+a.sideslip)-b.v*Math.sin(b.yaw+b.sideslip))*side
          if(this.time>1 && lateral>1.3){
            impact(this,a,lateral,side,'side')
            impact(this,b,lateral,-side,'side')
            a.yawRate-=side*Math.min(.7,lateral*.04)
            b.yawRate+=side*Math.min(.7,lateral*.04)
          }
          const separate = (2.05 - Math.abs(dx)) * 0.5 * side
          a.x -= separate
          b.x += separate
          a.sideslip -= separate * 0.14
          b.sideslip += separate * 0.14
          if(a!==p)a.yaw *= 0.6
          if(b!==p)b.yaw *= 0.6
        }
      }
    }
    for (const car of this.cars)
      if (!car.finished && !car.pit && Math.abs(car.x) > 10.65) {
        car.x = Math.sign(car.x) * 10.62
        const side = Math.sign(car.x)
        const normalSpeed = Math.abs(Math.sin(car.yaw + car.sideslip) * car.v)
        const dir = car.v<0?-1:1
        if (side*Math.sin(car.yaw+car.sideslip)*dir <=0) continue
        impact(this,car,normalSpeed,side,dir<0?'tail':'wall')
        const heading = Math.round(car.yaw/Math.PI)*Math.PI
        const turn = -side*dir*Math.sign(Math.cos(heading))
        car.yaw = heading + turn * .081
        car.sideslip = turn * Math.min(.1,normalSpeed*.005)
        car.yawRate = turn*.18
        car.v = dir*Math.max(0,Math.abs(car.v)*.938 - normalSpeed*.78)
      }
  }
}
