import { stat as R, barrier } from './sim.js'
import { names, reason } from './catalog.js'
import { prices } from './records.js'
import { amount, icon } from './hud.js'

// The packed record contains only the design and prior fire priority. Blood
// owns the quote, prerequisites, inventory changes and new building.
export function site(g, p) {
  const info = g.ruins[p],
    kind = info & 63,
    level = (info >> 6) & 3
  const shift = (g.spec[kind][6] - 1) / 2
  return { p, kind, level, x: (p % 59) - 29 + shift, z: Math.floor(p / 59) - 29 + shift }
}
function bill(g, k, level, items = new Map()) {
  for (let j = 0; j < level; j++) {
    for (const [id, n] of prices(g, k, j !== 0)) items.set(id, (items.get(id) || 0) + n)
  }
  return items
}
function quote(g, lines) {
  return '<div class="cost">' + Array.from(lines, ([id, cost]) => amount(g, id, cost)).join('') + '</div>'
}
function offer(g, plan, level) {
  const { kind, p } = plan,
    code = g.call(81, p, level)
  return `<div class="offer">
  <button class="inline" data-rebuild="${p}" data-level="${level}" ${code ? 'disabled' : ''}>${level === plan.level ? 'Rebuild' : 'Replace'} · Lv ${level}</button>
  ${quote(g, bill(g, kind, level))}
  ${code ? '<span class="short">' + reason(g, code, kind) + '</span>' : ''}
 </div>`
}
export function repairs(g) {
  const price = g.call(34, 0),
    total = g.s[R.ruins]
  const plans = [],
    materials = new Map()
  let walls = 0
  for (let p = 0; p < g.ruins.length; p++) {
    if (!g.ruins[p]) continue
    const plan = site(g, p)
    plans.push(plan)
    if (barrier(plan.kind)) {
      bill(g, plan.kind, plan.level, materials)
      walls++
    }
  }
  const repair = price
    ? `<button class="btn primary" data-option="fix" ${price > g.s[0] ? 'disabled' : ''}>Repair standing buildings · ${price} gold</button>`
    : '<p>All standing structures are intact.</p>'
  if (total === 0) return repair
  const blocked = walls > 1 ? g.call(84, 0) : 0
  const bulk =
    walls > 1
      ? `<div class="all-walls"><button class="inline" data-line ${blocked ? 'disabled' : ''}>Rebuild ${walls} barriers</button>
   ${quote(g, materials)}${blocked ? '<span class="short">' + reason(g, blocked, 5) + '</span>' : ''}</div>`
      : ''
  return (
    repair +
    `<p>Pay for the original level or start again at level one. Guns keep their targeting orders. Building over a site clears its plan.</p>
 ${bulk}<div class="damage-list">${plans
   .map((plan) => {
     const { kind, p, level, x, z } = plan
     const side =
       Math.abs(x - z) > Math.abs(x + z) ? (x > z ? 'East' : 'West') : x + z > 0 ? 'South' : 'North'
     return `<article data-site="${p}">
   <div class="site-name"><img alt="" data-site-art="${kind}"><div><small>${side} · Lost</small><strong>${names[kind]} · Lv ${level}</strong></div>
    <button class="inline" data-locate="${p}">${icon('locate-fixed')} Locate</button></div>
    ${offer(g, plan, level)}${level > 1 ? offer(g, plan, 1) : ''}
    <button class="forget" data-forget="${p}">Dismiss plan</button>
   </article>`
   })
   .join('')}</div>`
  )
}

export function plotSites(g, ctx, project, cell, scale) {
  if (!g.s[R.ruins] || !g.s[9]) return
  ctx.save()
  ctx.setLineDash([4, 4])
  for (let p = 0; p < g.ruins.length; p++) {
    if (!g.ruins[p]) continue
    const { x, z, kind } = site(g, p)
    const [a, b] = project(x, z)
    if (a < -scale || b < -scale || a > innerWidth + scale || b > innerHeight + scale) continue
    cell(x, z, g.spec[kind][6], '#da762528', '#ffb87ebd')
    ctx.fillStyle = '#ffd1a2'
    ctx.fillRect(a - 4, b - 1, 8, 2)
    ctx.fillRect(a - 1, b - 4, 2, 8)
  }
  ctx.restore()
}
