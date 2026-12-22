import { gap } from './race.js'
let turbo,
  hybrid,
  other,
  scrape,
  flutter,
  lock,
  crack,
  pan,
  load = 0,
  lastRadio = 0
import { rpmAt, gearAt } from './race.js'
let ctx,
  master,
  motor,
  freq,
  noise,
  wind,
  scrub,
  rumble,
  asphalt,
  rain,
  filter,
  lastGear = 0,
  enabled = true
export function audioOn(value) {
  enabled = value
  if (master)
    master.gain.setTargetAtTime(enabled ? 0.45 : 0, ctx.currentTime, 0.025)
}
export function unlock() {
  if (!window.AudioContext) return
  if (ctx) {
    ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  master.connect(ctx.destination)
  audioOn(enabled)
  motor = ctx.createGain()
  motor.gain.value = 0
  motor.connect(master)
  filter = ctx.createBiquadFilter()
  filter.frequency.value = 2600
  filter.type = 'lowpass'
  filter.connect(motor)
  freq = [0.5, 1, 1.012, 2, 3.01].map((factor, i) => {
    const osc = ctx.createOscillator(),
      level = ctx.createGain()
    osc.type = i === 1 ? 'sawtooth' : 'triangle'
    level.gain.value = [0.26, 0.3, 0.17, 0.1, 0.05][i]
    osc.connect(level)
    level.connect(filter)
    osc.start()
    return [osc, factor]
  })
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = buf.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  noise = ctx.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  wind = ctx.createGain()
  wind.gain.value = 0
  const low = ctx.createBiquadFilter()
  low.frequency.value = 980
  noise.connect(low)
  low.connect(wind)
  wind.connect(master)
  const texture = (type, hz, resonance) => {
    const band = ctx.createBiquadFilter(),
      volume = ctx.createGain()
    volume.gain.value = 0
    band.type = type
    band.frequency.value = hz
    band.Q.value = resonance
    noise.connect(band)
    band.connect(volume)
    volume.connect(master)
    return { volume: volume.gain, pitch: band.frequency }
  }
  scrub = texture('bandpass', 1550, 9)
  rumble = texture('lowpass', 147, 2)
  rain = texture('highpass', 2600, 0.65)
  asphalt = texture('bandpass', 380, 1.5)
  const tone = (type) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = type
    gain.gain.value = 0
    osc.connect(gain)
    osc.start()
    return { pitch: osc.frequency, volume: gain.gain, out: gain }
  }
  turbo = tone('sine')
  turbo.out.connect(master)
  hybrid = tone('triangle')
  hybrid.out.connect(master)
  other = tone('sawtooth')
  pan = ctx.createStereoPanner()
  other.out.connect(pan)
  pan.connect(master)
  scrape = texture('highpass', 3700, 0.6)
  flutter = texture('bandpass', 2450, 2)
  lock = texture('bandpass', 2350, 14)
  crack = texture('lowpass', 520, 1.8)
  noise.start()
}
export function beep(hz, duration = 0.12) {
  if (!ctx || !enabled) return
  const osc = ctx.createOscillator(),
    level = ctx.createGain()
  osc.frequency.value = hz
  osc.connect(level)
  level.connect(master)
  level.gain.value = 0.24
  level.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
  osc.start()
  osc.stop(ctx.currentTime + duration)
}
export function sound(p, gas, wet = false, race) {
  if (!ctx) return
  const t = ctx.currentTime
  const rolling = p ? Math.min(1, Math.abs(p.v) / 30) : 0
  if(p?.hitPoint && p.hitPoint!==lastHit && race.time-p.hitPoint.time<.1){
    lastHit=p.hitPoint
    const strength=Math.min(1,p.hitPoint.speed/27)
    for(const [hz,duration,level,type] of [[108,.47,2.4,'lowpass'],[780,.19,1.2,'bandpass'],[4200,.13,.38,'highpass']]){
      const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),impact=ctx.createBufferSource()
      impact.buffer=noise.buffer
      filter.type=type
      filter.frequency.value=hz
      gain.gain.setValueAtTime(level*strength,t)
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
      impact.connect(filter).connect(gain).connect(master)
      impact.start(t)
      impact.stop(t+duration)
    }
  }
  rain.volume.setTargetAtTime(p && wet ? 0.025 + rolling * 0.055 : 0, t, 0.12)
  const set = (param, value, tau = 0.05) => param.setTargetAtTime(value, t, tau)
  const pedal = p?.throttle || 0
  const lift = Math.max(0, load - pedal)
  load += 0.23 * (pedal - load)
  set(turbo.volume, 0.052 * pedal * (p?.rev || 0), 0.12)
  set(hybrid.volume, p?.gear > 0 ? 0.036 * (p.deploy + p.braking * rolling) : 0)
  set(
    scrape.volume,
    p
      ? rolling *
          (p.bottom * 0.16 + p.grass * 0.08 * (1 + 0.65 * Math.sin(p.d * 2.3)))
      : 0,
  )
  set(lock.volume, p?.tyres.some((w) => w.lock) ? 0.88 : 0)
  set(flutter.volume, p ? lift * (0.34 + 0.3 * Math.sin(t * 99)) : 0, 0.024)
  let closest = 34,
    rival
  if (p && race) {
    for (const car of race.cars) {
      if (race.qualifying) break
      if (car === p || car.dnf || car.inactive || car.finished) continue
      const dist = Math.hypot(gap(p, car), p.x - car.x)
      if (dist < closest) {
        rival = car
        closest = dist
      }
    }
    if (race.radioEnd > race.time && race.radioEnd !== lastRadio) {
      beep(1160, 0.055)
      lastRadio = race.radioEnd
    }
  }
  if (rival) {
    const radial = (gap(p, rival) * (rival.v - p.v)) / Math.max(0.1, closest)
    set(other.pitch, ((120 + rival.rev * 386) * 343) / (343 + radial))
    set(pan.pan, Math.tanh((rival.x - p.x) / 3))
  }
  set(other.volume, rival ? 0.115 * (1 - closest / 34) : 0)
  if (!p) {
    lastGear = 0
    lastRadio = 0
  }
  const curbSound = p?.kerb || 0
  const vibration = p ? Math.abs(Math.sin(p.d * 2.48)) : 0
  rumble.volume.setTargetAtTime(
    p
      ? rolling * (curbSound * (0.25 + 0.55 * vibration) + p.grass * 0.5) +
          p.impact * 1.3
      : 0,
    t,
    0.018,
  )
  scrub.volume.setTargetAtTime(p ? p.skid * 0.64 : 0, t, 0.05)
  asphalt.volume.setTargetAtTime(
    p ? rolling * (0.04 + p.braking * 0.12 + p.load * 0.08) : 0,
    t,
    0.08,
  )
  if (p) {
    scrub.pitch.setTargetAtTime(
      1070 + 6 * p.v + 70 * Math.sin(p.d * 0.28),
      t,
      0.087,
    )
    filter.frequency.setTargetAtTime(
      900 + 1500 * p.throttle + 630 * rpmAt(p.v),
      t,
      0.056,
    )
    const gear = p.gear
    set(turbo.pitch, 1000 + 2400 * p.rev * load, 0.14)
    set(hybrid.pitch, 600 + Math.abs(p.v) * 31)
    if (lastGear > 0 && gear !== lastGear) {
      crack.volume.setValueAtTime(gear > lastGear ? 0.31 : 0.14, t)
      set(crack.volume, 0, 0.023)
    }
    const pitch =
      Math.abs(p.v) < 0.5
        ? gas
          ? 290
          : 116
        : Math.max(
            gas ? 274 : 130,
            Math.max(p.rev, gear < lastGear ? 0.96 : 0) *
              552 *
              Math.min(1, Math.abs(p.v) / 12),
          ) * (p.shift > 0 ? 0.92 : 1)
    freq.forEach(([o, f]) => o.frequency.setTargetAtTime(f * pitch, t, 0.047))
    if (gear !== lastGear) motor.gain.setValueAtTime(0.035, t)
    lastGear = gear
  }
  motor.gain.setTargetAtTime(
    p
      ? (p.pitLimiter && p.pit) || (p.limiter && p.rev >= 1)
        ? 0.24 + 0.16 * Math.sin(t * 163)
        : gas
          ? 0.42
          : 0.175
      : 0,
    t,
    0.035,
  )
  wind.gain.setTargetAtTime(
    p
      ? Math.abs(p.v) * 0.0023 +
          (Math.abs(p.x) > 7.4 ? Math.abs(p.v) * 0.006 : 0) +
          p.impact
      : 0,
    t,
    0.04,
  )
}
let lastHit
