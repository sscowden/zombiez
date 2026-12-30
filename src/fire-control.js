import { names } from './catalog.js'
import { stat as R } from './sim.js'
import { icon } from './hud.js'

export const priorities = [
  ['Nearest', 'Engage the closest infected within range.'],
  ['Toughest', 'Prioritize the highest remaining health.'],
  ['Crowds', 'Aim at the most crowded tile. Useful for explosive weapons.'],
  ['Runners', 'Intercept runners first, then the closest threat.'],
  ['Awake only', 'Save ammunition and skip sleeping targets. Loud attacks can still wake others.'],
  ['Hold fire', 'Stay silent until you change this order.'],
]

export function batteries(g) {
  const byKind = new Map()
  for (let i = 0; i < g.s[17]; i++) {
    const k = g.b[i * 7]
    if (g.b[i * 7 + 3] <= 0 || !g.fixedKinds.has(k)) continue
    if (!byKind.has(k)) byKind.set(k, [])
    byKind.get(k).push(i)
  }
  return Array.from(byKind).sort(([a], [b]) => a - b)
}
function status(g, k, ids) {
  if (ids.every((i) => g.priority[i] === 5)) return 'Holding fire'
  if (k === 24) return g.s[R.power] < 0 ? 'Grid offline' : 'Stun pulse'
  const gun = g.weapon(k, 1)
  if (gun.offline) return gun.offline === 14 ? 'No fuel' : 'Grid offline'
  if (gun.ammo > g.s[R.ammo]) return 'Low ammo'
  if (g.s[R.power] < 0 && (k === 22 || k === 23)) return 'Slow reload'
  return ''
}
function location(g, id) {
  if (!id) return 'Center'
  const x = g.bf[id * 7 + 1],
    z = g.bf[id * 7 + 2]
  return Math.abs(x - z) > Math.abs(x + z) ? (x > z ? 'East' : 'West') : x + z > 0 ? 'South' : 'North'
}
function details(g, ids) {
  return ids
    .map((i) => {
      const hp = g.b[i * 7 + 3],
        max = g.b[i * 7 + 4],
        level = g.b[i * 7 + 5]
      return `<button data-gun="${i}" title="Select on map">
    ${icon('locate-fixed')}<span>${location(g, i)} · Lv ${level}</span>
    <strong>${priorities[g.priority[i]][0]}</strong>
    <span class="${hp * 2 < max ? 'drain' : ''}">${hp}/${max} HP</span></button>`
    })
    .join('')
}
function bank(g, [k, ids]) {
  const orders = new Set(ids.map((i) => g.priority[i]))
  const current = orders.size === 1 ? g.priority[ids[0]] : -1
  const hp = ids.reduce((n, i) => n + g.b[i * 7 + 3], 0)
  const max = ids.reduce((n, i) => n + g.b[i * 7 + 4], 0)
  const state = status(g, k, ids)
  const ratio = hp / max
  return `<article class="battery" data-bank="${k}">
  <div class="battery-order">
  <img data-site-art="${k}" alt="">
  <div class="gun-name">
    <strong>${names[k]} <b>×${ids.length}</b></strong>
    <small class="${state && state !== 'Stun pulse' ? 'drain' : ''}">${state || Math.ceil(ratio * 100) + '% health'}</small>
    <div class="gun-health"><i style="width:${ratio * 100}%;background:${ratio < 0.5 ? '#ff8156' : '#7ec5aa'}"></i></div>
  </div>
  <select aria-label="${names[k]} priority" data-battery="${k}">
    ${current < 0 ? '<option disabled selected>Mixed orders</option>' : ''}
    ${priorities.map(([name, tip], id) => `<option value="${id}" title="${tip}" ${id === current ? 'selected' : ''}>${name}</option>`).join('')}
  </select>
  <button class="inline" data-inspect="${k}" aria-expanded="false">Inspect</button>
  </div>
  <div class="gun-sites" hidden>${details(g, ids)}</div>
 </article>`
}
export function fireControl(g) {
  const records = batteries(g)
  return `<p>Choose a priority for every existing site of one type. Inspect a group to select an individual position on the map.</p>
 <div class="batteries-list">${records.map((record) => bank(g, record)).join('')}</div>
 <div class="target-key">${priorities.map(([name, tip]) => `<div><b>${name}</b> ${tip}</div>`).join('')}</div>`
}
