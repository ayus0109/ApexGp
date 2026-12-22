import { display, menuKey } from './mfd.js'
import { frameMonitor, proximity } from './telemetry.js'
import { zones } from './power.js'
import { team, headquarters, enter, award } from './career.js'
import { Recorder, stages, solo, trace, advance, lineUp } from './sessions.js'
import { read, write } from './storage.js'
import { calendar } from './circuits/index.js'
import { selectCircuit, track, venue } from './circuit.js'
import { settingsForm, modes } from './setup.js'
import { gearLabel, shift } from './power.js'
import './style.css'
import { frame, length, mapPath, mapPoint, pace } from './circuit.js'
import { Race, gap, playerIndex } from './race.js'
import { world } from './view.js'
import { audioOn, unlock, beep, sound } from './audio.js'

const $ = (s) => document.querySelector(s)
const el = (id) => document.getElementById(id)
const panel = el('panel'),
  canvas = el('game')
const stats=frameMonitor(canvas,el('frameStats'))
let showStats = false
const keys = {
  KeyZ: 'reverse',
  KeyB: 'rear',
  KeyX: 'clutch',
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'boost',
  ShiftLeft: 'boost',
}
const weather = ['Clear', 'Rain', 'Night rain', 'Changeable']
const cameras = ['Chase', 'Onboard', 'Far', 'Offset', 'Cockpit', 'Nose']
let eventMode = 0,
  weekend,
  recorder,
  replay,
  replayTime,
  originalCircuit
const events = ['Quick race', 'Grand Prix weekend', 'Time trial', 'Team career']
let state = 'menu',
  options = {
    circuit: 0,
    laps: 3,
    difficulty: 1,
    assist: true,
    camera: 1,
    weather: 0,
    line: false,
    quality: 1,
    blur: true,
  }
let best = Infinity,
  enabled = true
try {
  const saved = JSON.parse(localStorage.getItem('apex-gp') || '{}')
  best = saved.best || Infinity
  enabled = saved.enabled ?? true
  if (saved.options) Object.assign(options, saved.options)
} catch {}
function save() {
  try {
    localStorage.setItem('apex-gp', JSON.stringify({ best, enabled, options }))
  } catch {}
}
const fmt = (t) =>
  !isFinite(t)
    ? '--:--.---'
    : String(Math.floor(t / 60)).padStart(2, '0') +
      ':' +
      ((Math.floor(t * 1000) % 60000) / 1000).toFixed(3).padStart(6, '0')
const dots = Array.from({ length: 20 }, (_, i) => {
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
  dot.setAttribute('r', i === playerIndex ? 43 : 24)
  dot.setAttribute('fill', i === playerIndex ? '#fc1028' : '#ddd')
  dot.setAttribute('stroke-width', i === playerIndex ? 13 : 5)
  el('minimap').appendChild(dot)
  return dot
})
el('minimap').appendChild(dots[playerIndex])
let selected = -1
function settings() {
  if (selected !== options.circuit) {
    best =
      read(
        'record-' + options.circuit,
        options.circuit === 0 ? best : Infinity,
      ) || Infinity
    selected = options.circuit
    selectCircuit(selected)
    el('distance').textContent = (length / 1000).toFixed(2) + ' km'
    $('.flag').hidden = selected !== 0
    $('h1').innerHTML = venue.event + '<br>Grand Prix'
    el('venue').textContent = venue.name + ' Circuit'
    const xs = track.map((t) => t.p.x),
      zs = track.map((t) => t.p.z)
    const x = Math.min(...xs) - 60,
      z = Math.min(...zs) - 60
    for (const map of document.querySelectorAll('.map')) {
      map.setAttribute(
        'viewBox',
        [x, z, Math.max(...xs) - x + 60, Math.max(...zs) - z + 60].join(' '),
      )
      map.innerHTML =
        '<path d="' + mapPath + '"/><circle r="40" fill="#fa1426"/>'
    }
    const route = (a, b, x) => {
      let d = ''
      for (let m = a; m <= b; m += 8) {
        const { p, r } = frame(m)
        d += (d ? ' L' : 'M') + (p.x + x * r.x) + ' ' + (p.z + x * r.z)
      }
      return d
    }
    const path = (d, col, w) =>
      '<path style="stroke:' +
      col +
      ';stroke-width:' +
      w +
      ';fill:none" d="' +
      d +
      '"/>'
    el('minimap').insertAdjacentHTML(
      'beforeend',
      zones()
        .map(([, a, b]) =>
          path(route(a, b < a ? b + length : b, 0), '#26e1c2', 14),
        )
        .join('') +
        path(route(-112, 88, 45), '#ffc756', 11) +
        '<circle id="incident" r="50" fill="#ffd32a"/>',
    )
    for (const dot of dots) el('minimap').append(dot)
    el('minimap').append(dots[playerIndex])
  }
  el('lapCount').textContent = options.laps
  el('forecast').textContent = weather[options.weather]
  el('record').textContent = fmt(best)
  el('weatherIcon').setAttribute('href', options.weather ? '#rain' : '#sun')
  audioOn(enabled)
  el('volume').title = enabled ? 'Mute sound' : 'Enable sound'
  el('volume').setAttribute('aria-label', el('volume').title)
  $('#volume use').setAttribute('href', enabled ? '#audio' : '#mute')
  save()
}
settings()
el('volume').onclick = () => {
  enabled = !enabled
  settings()
}
el('screen').hidden = !document.fullscreenEnabled
el('screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    el('screen').hidden = true
  }
}
function show(title, html, actions = [], canClose = true) {
  panel.classList.toggle('results', state === 'finished')
  el('closeBtn').hidden = !canClose
  el('content').innerHTML = '<h2>' + title + '</h2>' + html
  for (const [i, [name, run]] of actions.entries()) {
    const b = document.createElement('button')
    b.textContent = name
    b.className = i ? 'secondary' : 'primary'
    b.onclick = run
    el('content').append(b)
  }
  if (!panel.open) {
    panel.showModal()
    panel.scrollTop = 0
  }
}
function close() {
  if (state === 'paused') resume()
  else if (state === 'menu') panel.close()
}
panel.oncancel = (e) => {
  e.preventDefault()
  close()
}
el('closeBtn').onclick = close
panel.onclick = (e) => {
  if (e.target === panel && !el('content').contains(e.target)) close()
}
function setup() {
  const pending = { ...options }
  const fields = [
    ['laps', 'Laps', [1, 3, 5], (v) => v],
    ['difficulty', 'Difficulty', ['Rookie', 'Sport', 'Pro'], (_, i) => i],
    ['camera', 'Camera', cameras, (_, i) => i],
    ['assist', 'Stability assist', ['On', 'Off'], (_, i) => !i],
    ['quality', 'Graphics', ['Performance', 'Adaptive', 'Ultra'], (_, i) => i],
    ['weather', 'Weather', weather, (_, i) => i],
    ['blur', 'Motion blur', ['On', 'Off'], (_, i) => !i],
    [
      'line',
      'Racing line',
      ['On', 'Off', 'Corners'],
      (_, i) => (i === 2 ? 2 : !i),
    ],
  ]
  show(
    'Race setup',
    '<label class="venue">Circuit<select id="circuit">' +
      calendar
        .map(
          (v, i) =>
            '<option value="' +
            i +
            '" ' +
            (pending.circuit === i ? 'selected' : '') +
            '>' +
            v.name +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      fields
        .map(
          ([id, name, choices]) =>
            '<div class="option">' +
            name +
            '<section id="' +
            id +
            '">' +
            choices.map((v) => '<button>' + v + '</button>').join('') +
            '</section></div>',
        )
        .join('') +
      '<details id="garage"><summary>Car setup &amp; assists</summary>' +
      settingsForm(pending.tune) +
      '<div class="tuning"><label>AI strength<output>' +
      (pending.strength ?? [25, 65, 100][pending.difficulty]) +
      '</output><input type="range" id="strength" min="1" max="110" value="' +
      (pending.strength ?? [25, 65, 100][pending.difficulty]) +
      '"></label><label>Lighting<select id="light"><option value="0">Sunset</option><option value="1" ' +
      (pending.night ? 'selected' : '') +
      '>Floodlights</option></select></label></div><label><input type="checkbox" id="qualify" ' +
      (pending.qualify ? 'checked' : '') +
      '> Qualifying before quick race</label>' +
      '</details>',
    [
      [
        'Apply setup',
        () => {
          pending.strength = +el('strength').value
          pending.night = !!+el('light').value
          pending.qualify = el('qualify').checked
          pending.circuit = +el('circuit').value
          pending.tune = Object.fromEntries(
            [...panel.querySelectorAll('[data-tune]')].map((b) => [
              b.dataset.tune,
              +b.value,
            ]),
          )
          options = pending
          settings()
          panel.close()
        },
      ],
    ],
  )
  for (const slider of panel.querySelectorAll('input[type=range]'))
    slider.oninput = () => (slider.previousElementSibling.value = slider.value)
  for (const [id, , , value] of fields) {
    const buttons = [...panel.querySelectorAll('#' + id + ' > button')]
    const refresh = () =>
      buttons.forEach((b, i) =>
        b.setAttribute(
          'aria-pressed',
          pending[id] === value(+b.textContent, i),
        ),
      )
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          pending[id] = value(+b.textContent, i)
          if (id === 'difficulty') {
            el('strength').value = [25, 65, 100][i]
            el('strength').oninput()
          }
          refresh()
        }),
    )
    refresh()
  }
}
el('configure').onclick = setup
const bindings = [
  ['Accelerate', 'W ↑'],
  ['Brake', 'S ↓'],
  ['Hold for reverse', 'Z'],
  ['Graphics and FPS', 'F3'],
  ['Steer left / right', 'A D ← →'],
  ['ERS boost', 'Space'],
  ['Shift down / up', 'Q E'],
  ['Clutch', 'X'],
  ['Cycle ERS', 'V'],
  ['Brake bias', '[ ]'],
  ['Request pit / limiter', 'I L'],
  ['Car display / select / adjust', 'F Up Down Left Right'],
  ['Look back', 'B'],
  ['Flashback', 'R'],
  ['Change camera', 'C'],
  ['Sound', 'M'],
  ['Pause / resume', 'Esc P'],
]
el('controls').onclick = () =>
  show(
    'Controls',
    bindings
      .map(
        ([name, key]) =>
          '<div class="row">' +
          name +
          '<span>' +
          key
            .split(' ')
            .map((k) => '<kbd>' + k + '</kbd>')
            .join(' ') +
          '</span></div>',
      )
      .join('') +
      '<p>Hold Z to brake and reverse. Use W to drive forward again in automatic. Hold B to check behind you. In manual, shift down through neutral to R when stopped.</p><p>For a lane change, tap to turn and tap the opposite key to straighten. A yellow arrow warns of approaching traffic. Red means a car is alongside.</p><p>Use the left stick to steer, triggers for gas and brake, A for boost, Y for camera, right stick click for reverse, and Start to pause. Adjust stick response in Car setup &amp; assists.</p><p>On touchscreens, hold REV to back up. Landscape gives you a wider view.</p>',
    [['Got it', close]],
  )
let race,
  render,
  mode,
  countdown,
  elapsed,
  stepTime,
  lastFrame,
  lit,
  input = {},
  notice = '',
  until = 0,
  prevLap = 0
function clearInput() {
  input = {}
  document
    .querySelectorAll('.pressed')
    .forEach((b) => b.classList.remove('pressed'))
}
function chooseMode(i) {
  eventMode = i
  weekend = null
  panel.close()
  $('#modes span').textContent = events[i]
  el('start').firstChild.nodeValue = [
    'Start race',
    'Start weekend',
    'Drive',
    'Team HQ',
  ][i]
  if (i === 3) launch()
}
function launch() {
  if (eventMode === 3) {
    headquarters(show, (n) => {
      originalCircuit = options.circuit
      options.circuit = n
      settings()
      start()
    })
    return
  }
  if (eventMode === 1 || (options.qualify && eventMode === 0))
    weekend = {
      stage: eventMode === 1 ? 0 : 3,
      order: Array.from({ length: 20 }, (_, i) => i),
    }
  start()
}
el('modes').onclick = () =>
  show(
    'Game mode',
    '<p>Choose your next session</p>',
    events.map((name, i) => [name, () => chooseMode(i)]),
  )
function home() {
  if (originalCircuit !== undefined) {
    options.circuit = originalCircuit
    originalCircuit = undefined
  }
  weekend = null
  state = 'menu'
  stats(0,false)
  panel.close()
  clearInput()
  sound(null)
  canvas.hidden = el('hud').hidden = el('loading').hidden = true
  el('header').hidden = el('menu').hidden = false
  settings()
}
async function start() {
  if (state === 'loading') return
  unlock()
  clearInput()
  panel.close()
  state = 'loading'
  el('loading').hidden = false
  el('header').hidden = true
  race = new Race({
    ...options,
    laps: weekend && weekend.stage < 4 ? 1 : options.laps,
    weather: options.weather === 3 ? 0 : options.weather,
    dynamic: options.weather === 3,
  })
  recorder = new Recorder()
  if (weekend) lineUp(race, weekend.order, weekend.stage, eventMode === 0)
  if (eventMode === 2) solo(race)
  if (eventMode === 3) enter(team, race)
  el('gridSize').textContent = ' / ' + race.order().length
  mode = options.camera
  const sceneKey = selected + '-' + race.player.color
  try {
    if (render && render.venue !== sceneKey) {
      render.dispose()
      render = null
    }
    if (!render) {
      render = await world(canvas, race.cars)
      render.venue = sceneKey
    }
    canvas.hidden = false
    render(race, mode, 0)
  } catch (e) {
    console.error(e)
    home()
    show(
      'Graphics unavailable',
      '<p>Use a browser with WebGL 2 and hardware acceleration enabled, then reload the game.</p>',
      [['Reload', () => location.reload()]],
    )
    return
  }
  el('header').hidden = el('menu').hidden = el('loading').hidden = true
  el('hud').hidden = false
  countdown = 4.1
  lit = prevLap = stepTime = elapsed = until = 0
  notice = weekend ? stages[weekend.stage] : race.trial ? 'Time trial' : ''
  until = notice ? 1.9 : 0
  state = 'grid'
  lastFrame = performance.now()
  for (const b of el('lights').children) b.className = ''
  hud()
  sound(race.player, input.gas, race.wet, race)
  if (document.hidden) pause()
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  state = 'lost'
  sound(null)
  show(
    'Rendering paused',
    '<p>The graphics device disconnected. Reload to start a new race.</p>',
    [['Reload', () => location.reload()]],
    false,
  )
})
let previous
function pause() {
  if (!['grid', 'racing'].includes(state)) return
  previous = state
  state = 'paused'
  clearInput()
  sound(null)
  show(
    'Race paused',
    '<p>' +
      venue.name +
      ' Circuit &nbsp; · &nbsp; ' +
      options.laps +
      ' lap' +
      (options.laps > 1 ? 's' : '') +
      '</p>',
    [
      ['Resume', resume],
      ['Restart race', start],
      [
        'Sound ' + (enabled ? 'on' : 'off'),
        (event) => {
          enabled = !enabled
          settings()
          event.currentTarget.textContent = 'Sound ' + (enabled ? 'on' : 'off')
        },
      ],
      ['Main menu', home],
    ],
  )
}
function resume() {
  state = previous
  panel.close()
  lastFrame = performance.now()
  unlock()
}
function watch() {
  replay = Object.assign(
    Object.create(Object.getPrototypeOf(race)),
    structuredClone(race),
  )
  replayTime = 0
  state = 'replay'
  panel.close()
  el('hud').hidden = true
  lastFrame = performance.now()
  el('endReplay').hidden = false
}
function endReplay() {
  el('endReplay').hidden = true
  el('hud').hidden = false
  finish(true)
}
el('endReplay').onclick = endReplay
async function classify() {
  state = 'classifying'
  sound(null)
  clearInput()
  el('message').textContent = 'Classifying'
  const result = Object.assign(
    Object.create(Race.prototype),
    structuredClone(race),
  )
  // Let the pack complete the lap, including any penalties, without advancing
  // the recorded player view. Cap the wait for cars stranded by damage.
  const deadline = result.time + 55
  while (
    result.time < deadline &&
    result.cars.some((c) => !c.inactive && !c.dnf && !c.finished)
  ) {
    await new Promise(requestAnimationFrame)
    for (let i = 0; i < 160; i++) result.step(1 / 120)
  }
  race.classification = result.order()
  finish()
}
function finish(review = false) {
  state = 'finished'
  clearInput()
  sound(null)
  const order = race.classification ?? race.order(),
    p = order.find((c) => c.id === playerIndex)
  const rank = order.indexOf(p) + 1
  const quali = weekend && weekend.stage < 4
  if (!review && eventMode === 3) award(team, order)
  const summary =
    eventMode === 3
      ? 'Payout $' + team.earned + ' / '
      : quali
        ? stages[weekend.stage] + ' / '
        : ''
  show(
    p.dnf ? 'Retired' : rank === 1 ? 'Victory' : 'Finished P' + rank,
    '<p>' +
      summary +
      'Race time &nbsp; ' +
      fmt(p.finished || race.time) +
      ' &nbsp; · &nbsp; Best lap &nbsp; ' +
      fmt(Math.min(...p.times)) +
      '</p>' +
      order
        .map(
          (c, i) =>
            '<div class="row ' +
            (c === p ? 'you' : '') +
            '"><span>' +
            (i + 1) +
            ' &nbsp; ' +
            c.name +
            '</span><span>' +
            (c.dnf
              ? 'DNF'
              : c.finished
                ? fmt(c.finished + c.penalty)
                : Math.ceil(race.options.laps * length - c.d) + ' m left') +
            '</span></div>',
        )
        .join(''),
    [
      quali
        ? [
            'Continue',
            () => {
              advance(weekend, order)
              start()
            },
          ]
        : eventMode === 3
          ? [
              'Team HQ',
              () => {
                home()
                launch()
              },
            ]
          : ['Race again', start],
      ['TV replay', watch],
      ['Main menu', home],
    ],
    false,
  )
}
function changeCamera() {
  if (!['grid', 'racing'].includes(state)) return
  mode = (mode + 1) % cameras.length
  notice = cameras[mode]
  until = elapsed + 1
}
el('cam').onclick = changeCamera
el('start').onclick = launch
el('pauseBtn').onclick = pause
window.addEventListener('keydown', (e) => {
  if (e.repeat) {
    if (keys[e.code] && !panel.open) e.preventDefault()
    return
  }
  if (state === 'replay' && e.code === 'Escape') {
    endReplay()
    return
  }
  if (state === 'paused' && e.code === 'KeyP') {
    resume()
    return
  }
  if (panel.open) return
  if (e.code === 'KeyM') {
    enabled = !enabled
    settings()
    return
  }
  if (
    state === 'menu' &&
    e.code === 'Enter' &&
    document.activeElement === document.body
  ) {
    e.preventDefault()
    launch()
    return
  }
  if (!['grid', 'racing'].includes(state)) return
  if (e.code === 'F3') {
    e.preventDefault()
    showStats=!showStats
    return
  }
  if (menuKey(e.code, race.player)) {
    e.preventDefault()
    return
  }
  if (keys[e.code]) {
    e.preventDefault()
    input[keys[e.code]] = true
  }
  const p = race.player
  if (e.code === 'KeyR' && state === 'racing') {
    recorder.rewind(race)
    prevLap = p.times.length
    stepTime = 0
    notice = 'Flashback'
    until = elapsed + 1
    clearInput()
  }
  if (e.code === 'KeyE' || e.code === 'KeyQ')
    shift(p, e.code === 'KeyE' ? 1 : -1)
  if (e.code === 'KeyV') {
    p.setup.ers = (p.setup.ers + 1) % 4
    notice = modes[p.setup.ers]
    until = elapsed + 1
  }
  if (e.code.startsWith('Bracket')) {
    p.setup.bias = Math.max(
      50,
      Math.min(65, p.setup.bias + (e.code === 'BracketLeft' ? -1 : 1)),
    )
    notice = 'Bias ' + p.setup.bias + '%'
    until = elapsed + 1
  }
  if (e.code === 'KeyI') {
    p.box = !p.box
    notice = p.box ? 'Box this lap' : 'Stay out'
    until = elapsed + 2
  }
  if (e.code === 'KeyL') p.pitLimiter = !p.pitLimiter
  if (e.code === 'KeyC') changeCamera()
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    pause()
  }
})
window.addEventListener('keyup', (e) => {
  if (
    state === 'grid' &&
    keys[e.code] === 'brake' &&
    input.gas &&
    lit >= 1 &&
    !race.player.jump
  ) {
    race.player.jump = true
    race.player.penalty += 5
    notice = 'Jump start +5s'
    until = elapsed + 2
  }
  if (keys[e.code]) input[keys[e.code]] = false
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
for (const button of document.querySelectorAll('[data-key]')) {
  button.onpointerdown = (e) => {
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    input[button.dataset.key] = true
    button.classList.add('pressed')
  }
  button.onlostpointercapture = () => {
    input[button.dataset.key] = false
    button.classList.remove('pressed')
  }
  button.oncontextmenu = (e) => e.preventDefault()
}
el('showMfd').onclick = () => menuKey('KeyF', race.player)
el('rewind').onclick = () =>
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }))
for (const [i, id] of ['lower', 'higher'].entries())
  el(id).onclick = () => shift(race.player, i ? 1 : -1)
let lastHud = -1
function hud() {
  display(race)
  if (race.time > 0 && race.time >= lastHud && race.time - lastHud < 0.032)
    return
  lastHud = race.time
  const p = race.player,
    order = race.order(),
    rank = order.indexOf(p)
  el('lower').hidden = el('higher').hidden = !p.setup.manual
  el('rank').textContent = rank + 1
  const n = innerWidth <= 800 || innerHeight <= 535 ? 3 : 5
  const offset = Math.max(0, Math.min(rank - (n >> 1), order.length - n))
  const interval = (c) => {
    const delta = race.interval(c, p.leaderGaps ? order[0] : p)
    if (c === p && !p.leaderGaps) return race.wet ? 'WET' : 'DRY'
    if (p.leaderGaps && c === order[0]) return 'Leader'
    return delta === null ? '--' : (delta > 0 ? '+' : '') + delta.toFixed(3)
  }
  const fastest = order.reduce((a, b) =>
    Math.min(...b.times) < Math.min(...a.times) ? b : a,
  )
  const rows = order
    .slice(offset, offset + n)
    .map(
      (c, i) =>
        '<div class="' +
        (c === p ? 'active' : '') +
        '">' +
        (offset + i + 1) +
        '<i style="background:#' +
        c.color.toString(16).padStart(6, '0') +
        '"></i>' +
        c.name +
        (fastest === c && c.times.length
          ? '<span style="color:#db97ff">&#9670;</span>'
          : '') +
        '<em style="color:' +
        (c.penalty || c.pit
          ? '#fff'
          : ['#ff6378', '#ffdf5e', '#fff', '#57ea90', '#50afff'][
              c.tyres[0].compound
            ]) +
        '">' +
        (c.pit
          ? 'PIT'
          : c.penalty
            ? '+' + c.penalty
            : 'SMHIW'[c.tyres[0].compound]) +
        '</em>' +
        '<b>' +
        interval(c) +
        '</b></div>',
    )
    .join('')
  if (el('tower').dataset.last !== rows) {
    el('tower').dataset.last = rows
    el('tower').innerHTML = rows
  }
  el('lap').textContent = race.trial
    ? String(p.times.length + 1)
    : Math.min(race.options.laps, p.times.length + 1) +
      ' / ' +
      race.options.laps
  el('limiter').textContent =
    race.level === 2
      ? 'VSC ' + ((p.v - 32) * 3.6).toFixed(0) + ' km/h'
      : p.pitLimiter
        ? 'LIMITER'
        : p.box
          ? 'BOX'
          : p.drs
            ? 'DRS'
            : p.drsReady
              ? 'DRS READY'
              : ''
  el('timer').textContent = fmt(race.time - p.lapStart)
  const start = 3 * p.times.length
  for (let i = 0; i < 3; i++) {
    const current = race.sectors[start + i]
    const previous = race.sectors[start + i - 3]
    const mark = el('sectors').children[i]
    mark.className = current
      ? current <= race.bestSector[i] + 1e-6
        ? 'purple'
        : previous && current > previous
          ? 'slower'
          : 'faster'
      : ''
  }
  el('split').textContent =
    race.trial && race.delta != null
      ? (race.delta > 0 ? '+' : '') + race.delta.toFixed(3)
      : race.sectors.length && race.time - race.sectorStart < 4
        ? 'S' +
          (((race.sectors.length - 1) % 3) + 1) +
          '  ' +
          fmt(race.sectors.at(-1))
        : p.times.length
          ? 'Last lap  ' + fmt(p.times.at(-1))
          : ''
  el('gear').textContent = gearLabel(p)
  el('speed').textContent = Math.round(Math.abs(p.v) * 3.6)
  el('brakeBar').style.transform = 'scaleY(' + p.braking + ')'
  el('gasBar').style.transform = 'scaleY(' + p.throttle + ')'
  el('rack').style.left = 50 + p.steer * 48 + '%'
  $('.rev div').style.clipPath =
    'inset(0 ' +
    Math.min(100, Math.max(0, ((1 - p.rev) * 100) / 0.44)) +
    '% 0 0)'
  const levels=proximity(race,order,gap)
  for (const [i,id] of ['rivalLeft','rivalRight'].entries()) {
    el(id).hidden=state!=='racing'||!levels[i]
    el(id).classList.toggle('approach',levels[i]===1)
  }
  const failures=[]
  if(p.wingDamage>.05)failures.push('Front wing  '+Math.round(p.wingDamage*100)+'%')
  if(p.rearDamage>.05)failures.push('Rear wing  '+Math.round(p.rearDamage*100)+'%')
  if(p.floorDamage>.05)failures.push('Floor  '+Math.round(p.floorDamage*100)+'%')
  p.tyres.forEach((tyre,i)=>{ if(tyre.puncture)failures.push(['FL','FR','RL','RR'][i]+' puncture') })
  el('damage').hidden=!failures.length || !el('mfd').hidden
  el('damage').textContent=failures.join('\n')
  $('.energy i').style.width = p.charge * 100 + '%'
  $('.energy span').textContent = Math.round(p.charge * 100) + '%'
  el('lights').hidden = state !== 'grid'
  el('hint').hidden = race.time > 2.5
  const braking = p.v > pace(p.d + 27, 28, race.wet) + 1
  el('message').classList.toggle(
    'alert',
    elapsed >= until && (braking || Math.abs(p.x) > 7.65),
  )
  el('message').textContent =
    elapsed < until
      ? notice
      : p.pit
        ? p.stop
          ? 'Service ' + p.stop.toFixed(1)
          : 'Pit 80 km/h'
        : p.gear<0 ? 'Reverse'
        : Math.cos(p.yaw)<-.42 ? 'Wrong way'
        : race.radioEnd > race.time
          ? race.radio
          : race.flag
            ? race.flag
            : Math.abs(p.x) > 7.65
              ? 'Off track'
              : braking
                ? 'Brake'
                : p.drs
                  ? 'DRS'
                  : p.boost
                    ? 'ERS boost'
                    : ''
  const message = el('message')
  message.classList.toggle(
    'caution',
    !!race.flag && message.textContent === race.flag,
  )
  const flagDot = el('incident')
  flagDot.style.display = race.flag ? '' : 'none'
  if (race.flag) {
    const pos = frame(race.incident).p
    flagDot.setAttribute('cx', pos.x)
    flagDot.setAttribute('cy', pos.z)
  }
  for (const c of race.cars) {
    const [x, y] = mapPoint(frame(c.d).p)
    dots[c.id].style.display = c.inactive || c.dnf || c.finished ? 'none' : ''
    dots[c.id].setAttribute('cx', x)
    dots[c.id].setAttribute('cy', y)
  }
}
let padCamera = false,
  padPause = false, lastBuzz=0
function controls() {
  let devices
  try {
    devices = navigator.getGamepads?.()
  } catch {
    return input
  }
  const pad = Array.from(devices ?? []).find((g) => g?.mapping === 'standard')
  if (!pad) {
    padCamera = padPause = false
    return input
  }
  const buttons = pad.buttons
  for (const [id, dir] of [
    [4, -1],
    [5, 1],
  ]) {
    if (buttons[id]?.pressed && !input['shift' + id]) shift(race.player, dir)
    input['shift' + id] = buttons[id]?.pressed
  }
  if (state !== 'paused') {
    for (const [button, key] of [
      [2, 'KeyF'],
      [12, 'ArrowUp'],
      [13, 'ArrowDown'],
      [14, 'ArrowLeft'],
      [15, 'ArrowRight'],
    ]) {
      if (buttons[button]?.pressed && !input['pad' + button])
        menuKey(key, race.player)
      input['pad' + button] = buttons[button]?.pressed
    }
  }
  const camera = buttons[3]?.pressed
  const pauseButton = buttons[9]?.pressed
  if (camera && !padCamera) changeCamera()
  if (pauseButton && !padPause) {
    if (state === 'paused') resume()
    else pause()
  }
  padPause = pauseButton
  padCamera = camera
  const x = pad.axes[0] || 0
  const { stickDead, stickCurve } = race.player.setup
  const dead = stickDead / 100
  const threshold = race.player.setup.pedalDead/100
  const pedal = i=>Math.max(0,((buttons[i]?.value||0)-threshold)/(1-threshold))
  const rumble=pad.vibrationActuator
  const now=performance.now(),p=race.player
  if(state==='racing' && rumble?.playEffect && p.setup.haptics>0 && now>lastBuzz+85){
    const power = p.setup.haptics*.01
    const strongMagnitude=power*Math.min(1,p.impact*3+p.kerb*.44+p.flat*.29)
    const weakMagnitude=power*Math.min(1,p.skid*.43+p.grass*.38+p.impact*2)
    if(Math.max(strongMagnitude,weakMagnitude)>.04){
      lastBuzz=now
      try{rumble.playEffect('dual-rumble',{duration:95,strongMagnitude,weakMagnitude})?.catch(()=>{})}catch{}
    }
  }
  const axis =
    Math.sign(x) *
    Math.max(0, (Math.abs(x) - dead) / (1 - dead)) ** (stickCurve / 100)
  return {
    ...input,
    axis,
    clutch: input.clutch || buttons[10]?.pressed,
    reverse: input.reverse || buttons[11]?.pressed,
    rear: input.rear || buttons[1]?.pressed,
    gas: input.gas || pedal(7),
    brake: input.brake || pedal(6),
    boost: input.boost || buttons[0]?.pressed,
  }
}
function tick(now) {
  requestAnimationFrame(tick)
  if (state === 'replay') {
    const dt = Math.min(0.1, (now - lastFrame) / 1000)
    lastFrame = now
    replayTime += dt
    if (!recorder.play(replay, replayTime)) {
      endReplay()
      return
    }
    render(replay, 7, dt)
    return
  }
  if (!['racing', 'grid', 'paused'].includes(state)) return
  const command = controls()
  if (!['racing', 'grid'].includes(state)) return
  stats(now,showStats)
  const dt = Math.min(0.15, Math.max(0, (now - lastFrame) / 1000))
  lastFrame = now
  elapsed += dt
  if (state === 'grid') {
    countdown -= dt
    if (lit < 5 && countdown < 3.7 - lit * 0.61) {
      el('lights').children[lit++].className = 'lit'
      beep(420, 0.18)
    }
    if (countdown <= 0) {
      state = 'racing'
      beep(880, 0.45)
      notice = 'GO!'
      until = elapsed + 0.85
    }
  } else {
    stepTime += dt
    while (stepTime >= 1 / 120 && !race.player.finished) {
      race.step(1 / 120, command)
      stepTime -= 1 / 120
    }
    if (race.trial) trace(race)
    recorder.record(race)
    if (race.player.times.length > prevLap) {
      prevLap++
      best = Math.min(best, race.player.times.at(-1))
      write('record-' + selected, best)
      save()
    }
  }
  sound(race.player, command.gas, race.wet, race)
  render(race, race.player.dnf ? 0 : command.rear ? 6 : mode, dt)
  hud()
  if (race.player.dnf) {
    el('message').textContent='Retired · R to rewind'
    if(race.time-(race.player.hitPoint?.time??-10)>2.6)finish()
  }
  else if (race.player.finished) classify()
}
requestAnimationFrame(tick)
