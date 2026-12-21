import { teams } from './ai.js'
import { calendar } from './circuits/index.js'
import { roster } from './race.js'
import { read, write } from './storage.js'
export const upgrades = [
  'Power unit',
  'Aero',
  'Chassis',
  'Durability',
  'Pit crew',
]
const drivers = [
  ['T. Evans', 0, 1],
  ['J. Moss', 2400, 1.03],
  ['V. Noor', 5300, 1.07],
]
export const newTeam = () => ({
  name: 'Apex',
  color: '#e70c19',
  mate: 0,
  money: 3600,
  round: 0,
  season: 1,
  levels: [0, 0, 0, 0, 0],
  points: Array(20).fill(0),
  earned: 0,
})
export const team = read('career', newTeam())
export function develop(t, i) {
  const cost = (t.levels[i] + 1) * 1200
  if (cost > t.money || t.levels[i] >= 4) return false
  t.money -= cost
  t.levels[i]++
  return true
}
export function enter(t, r) {
  for (const c of [r.cars[7], r.cars[17]]) {
    c.color = parseInt(t.color.slice(1), 16)
    c.team = t.name
    const [engine, aero, weight, durable, crew] = t.levels
    c.power += engine * 0.024
    c.aeroUpgrade = 1 + aero * 0.026
    c.lightness = weight * 5
    c.durability = 1 + 0.16 * durable
    c.crew = crew
  }
  r.cars[17].name = drivers[t.mate][0]
  r.cars[17].skill.pace *= drivers[t.mate][2]
}
export function award(t, order) {
  const rank = order.findIndex((c) => c.id === 7)
  t.earned = order[rank].dnf
    ? 350
    : 950 + 100 * (20 - rank) + (rank < 10 ? 1500 : 0)
  t.money += t.earned
  for (const [i, c] of order.entries())
    if (!c.dnf) t.points[c.id] += [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][i] || 0
  t.round++
  write('career', t)
}
export function headquarters(show, go) {
  function reload() {
    write('career', team)
    headquarters(show, go)
  }
  const t = team
  const names = roster.map(([name], i) =>
    i === 17 ? drivers[t.mate][0] : name,
  )
  const standings = (list, score) =>
    list
      .map((name, i) => [name, score(i)])
      .sort((a, b) => b[1] - a[1])
      .map(
        ([name, points]) =>
          '<div class="row">' + name + '<b>' + points + '</b></div>',
      )
      .join('')
  const next = calendar[t.round]
  show(
    'Team HQ',
    '<p>Season ' +
      t.season +
      ' / ' +
      (next ? next.name + ' GP' : 'Final standings') +
      ' &nbsp; $' +
      t.money +
      ' available</p>' +
      '<div class="tuning"><label>Team name<input id="teamName" maxlength="20"></label><label>Paint<input type="color" id="paint"></label></div>' +
      '<p>Earn $1,500 from your sponsor for a top-ten finish.</p>' +
      upgrades
        .map(
          (x, i) =>
            '<button class="buy" data-buy="' +
            i +
            '" ' +
            (t.levels[i] >= 4 || t.money < 1200 * (1 + t.levels[i])
              ? 'disabled'
              : '') +
            '>' +
            x +
            ' ' +
            t.levels[i] +
            '/4 <b>' +
            (t.levels[i] >= 4 ? 'MAX' : '$' + 1200 * (1 + t.levels[i])) +
            '</b></button>',
        )
        .join('') +
      '<details><summary>Teammate / ' +
      names[17] +
      '</summary>' +
      drivers
        .map(
          ([name, cost], i) =>
            '<button class="buy" data-hire="' +
            i +
            '" ' +
            (i === t.mate || cost > t.money ? 'disabled' : '') +
            '>' +
            name +
            ' <b>$' +
            cost +
            '</b></button>',
        )
        .join('') +
      '</details>' +
      '<details><summary>Constructors</summary>' +
      standings(
        teams.map((x, i) => (i === 7 ? t.name : x)),
        (i) => t.points[i] + t.points[i + 10],
      ) +
      '</details>' +
      '<details><summary>Drivers</summary>' +
      standings(names, (i) => t.points[i]) +
      '</details>',
    [
      [
        next ? 'Race round ' + (t.round + 1) : 'Start new season',
        () => {
          if (!next) {
            t.round = 0
            t.season++
            t.points.fill(0)
            reload()
          } else go(t.round)
        },
      ],
    ],
  )
  const name = document.querySelector('#teamName'),
    color = document.querySelector('#paint')
  name.value = t.name
  color.value = t.color
  name.onchange = () => {
    t.name = name.value.replace(/[^a-z0-9 ._-]/gi, '').trim() || 'Apex'
    write('career', t)
  }
  color.onchange = () => {
    t.color = color.value
    write('career', t)
  }
  document.querySelectorAll('[data-buy]').forEach(
    (b) =>
      (b.onclick = () => {
        develop(t, +b.dataset.buy)
        reload()
      }),
  )
  document.querySelectorAll('[data-hire]').forEach(
    (b) =>
      (b.onclick = () => {
        t.mate = +b.dataset.hire
        t.money -= drivers[t.mate][1]
        reload()
      }),
  )
}
