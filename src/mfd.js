import { modes, compounds } from './setup.js'
import { clamp } from './circuit.js'
const el = (id) => document.getElementById(id)
const labels = [
  'Brake bias',
  'Differential',
  'Energy',
  'Next tyres',
  'Box this lap',
  'Repair wing',
  'Pit limiter',
  'Timing gaps',
]
let index = 0,
  show = false,
  last = -1,
  driver
export function adjust(c, dir) {
  const s = c.setup
  switch (index) {
    case 0:
      s.bias = clamp(s.bias + dir, 50, 65)
      break
    case 1:
      s.diff = clamp(s.diff + dir * 5, 10, 100)
      break
    case 2:
      s.ers = (s.ers + dir + 4) % 4
      break
    case 3:
      c.nextTyre = (c.nextTyre + dir + 5) % 5
      break
    case 4:
      c.box = !c.box
      break
    case 5:
      c.repair = !c.repair
      break
    case 6:
      c.pitLimiter = !c.pitLimiter
      break
    case 7:
      c.leaderGaps = !c.leaderGaps
  }
  last = -1
}
export function menuKey(key, c) {
  if (key === 'Tab' || key === 'KeyF') {
    show = !show
    el('mfd').hidden = !show
    last = -1
    return true
  }
  if (!show) return false
  if (key.startsWith('Digit') && +key.at(-1) > 0 && +key.at(-1) <= 8)
    index = +key.at(-1) - 1
  else if (key === 'ArrowUp' || key === 'ArrowDown')
    index =
      (index + (key === 'ArrowUp' ? -1 : 1) + labels.length) % labels.length
  else if (key === 'ArrowLeft' || key === 'ArrowRight')
    adjust(c, key === 'ArrowRight' ? 1 : -1)
  else return false
  last = -1
  return true
}
export function display(r) {
  const c = r.player
  if (driver !== c) {
    driver = c
    last = -1
    show = false
    el('mfd').hidden = true
  }
  if (!show || (r.time >= last && r.time - last < 0.13)) return
  last = r.time
  const s = c.setup
  const values = [
    s.bias + '%',
    s.diff + '%',
    modes[s.ers],
    compounds[c.nextTyre],
    c.box ? 'Yes' : 'No',
    c.repair ? 'Yes' : 'No',
    c.pitLimiter ? 'On' : 'Off',
    c.leaderGaps ? 'Leader' : 'You',
  ]
  const round = Math.round
  el('mfd').innerHTML =
    '<strong>CAR &nbsp; / &nbsp; ' +
    c.fuel.toFixed(1) +
    ' kg</strong>' +
    labels
      .map(
        (x, i) =>
          '<button data-row="' +
          i +
          '" class="' +
          (i === index ? 'pick' : '') +
          '">' +
          x +
          '<b>' +
          values[i] +
          '</b></button>',
      )
      .join('') +
    '<div class="treads">' +
    c.tyres
      .map(
        (w, i) =>
          '<span>' +
          ['FL', 'FR', 'RL', 'RR'][i] +
          ' ' +
          (w.puncture
            ? 'PUNCTURE'
            : round(w.surface) +
              '/' +
              round(w.core) +
              '&#176; &middot; ' +
              round(w.wear * 100) +
              '% worn') +
          '<br>Brake ' +
          round(w.brake) +
          '&#176;</span>',
      )
      .join('') +
    '</div><small>Damage &nbsp; Wing ' +
    round(c.wingDamage * 100) +
    '% &nbsp; Rear ' +round(c.rearDamage*100)+'% &nbsp; Floor ' +
    round(c.floorDamage * 100) +
    '%</small>'
}
el('mfd').onpointerdown = (e) => {
  const row = e.target.closest('button')
  if (!row) return
  index = +row.dataset.row
  const rect = row.getBoundingClientRect()
  adjust(driver, e.clientX < rect.left + rect.width / 2 ? -1 : 1)
}
