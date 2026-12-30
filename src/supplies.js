import { stat as R } from './sim.js'
import { resources, resourceIds } from './catalog.js'
import { art } from './hud.js'

// Rows 0..40 line up with the resource IDs. The tail of the Blood ledger
// records consumption before it is netted and two nighttime grid estimates.
const night = 41,
  dry = 42,
  heat = 43,
  stone = 44,
  steel = 45,
  diesel = 46,
  solar = 47
export const delta = (n) => (n > 0 ? '+' + n : String(n))
const tone = (n) => (n < 0 ? 'drain' : n > 0 ? 'gain' : 'steady')
export function nightWarning(g, flow) {
  if (g.s[R.power] < 0) return 'Grid offline · Restore power'
  if (g.s[9] && flow[night] < 0) return 'At night · ' + flow[night] + ' power'
  if (flow[dry] < 0 && flow[R.fuel] < 0 && g.s[R.fuel] <= 3 * g.s[R.fuelDraw])
    return 'Grid at risk · Low fuel'
  return ''
}
export function reserve(flow) {
  return [
    ['Night power', delta(flow[night])],
    ['Night without fuel', delta(flow[dry])],
  ]
}
function reading(label, value) {
  return `<div><small>${label}</small><strong class="${tone(value)}">${delta(value)}</strong></div>`
}
const link = (attr, label) => `<button class="inline" ${attr}>${label}</button>`
export function supplies(g) {
  const s = g.s,
    flow = g.industry()
  const used = { 2: flow[stone], [R.steel]: flow[steel], [R.fuel]: flow[diesel] }
  const recipe = ['Ammunition', 'Grenades', 'Paused'][s[R.recipe]]
  const stock = resourceIds
    .slice(0, 7)
    .map((i) => {
      const input = used[i] || 0,
        made = flow[i] + input,
        n = s[i],
        cap = g.capacity(i)
      return `<tr data-stock="${i}">
    <th scope="row">${art[i]}${resources[i]}</th>
    <td>${n.toLocaleString()}</td>
    <td class="credit">${made || '–'}</td>
    <td class="expense">${input || '–'}</td>
    <td class="${tone(flow[i])}">${delta(flow[i])}</td>
    <td class="limit ${cap && n >= cap ? 'at-limit' : ''}">${cap ? cap.toLocaleString() : '∞'}</td>
   </tr>`
    })
    .join('')
  const alert = nightWarning(g, flow)
  const lost = flow[solar],
    moreHeat = flow[heat] - s[R.heating]
  const conditions = [
    lost ? 'Solar output drops by ' + lost + ' at dusk.' : '',
    moreHeat
      ? 'Heating will need ' + moreHeat + ' more power.'
      : flow[heat]
        ? 'Heating uses ' + flow[heat] + ' power after dark.'
        : '',
    flow[diesel] ? 'Diesel plants draw ' + flow[diesel] + ' fuel per cycle.' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return `<div class="lead">Production per five seconds · ${s[R.sites + 10] ? (s[R.power] < 0 ? 'Mills offline' : 'Mills · ' + recipe) : 'No ammo mill'}</div>
 <table class="ledger">
 <thead><tr><th scope="col">Resource</th><th>Stock</th><th>Made</th><th>Used</th><th>Net</th><th class="limit">Limit</th></tr></thead>
 <tbody>${stock}</tbody></table>
 <p class="ledger-note">One cycle with current supplies, power and storage. Combat, new orders and trades can change the result.</p>
 <div class="report-grid">
 <article><h3>Grid reserve</h3>
 <div class="readings">${reading('Now', s[R.power])}${reading('At night', flow[night])}${reading('Night · no fuel', flow[dry])}</div>
 <p>${alert ? '<strong class="drain">' + alert + '.</strong> ' : ''}${conditions || 'The same generators will be available at night.'}</p>
 </article>
 <article><h3>Population · ${s[R.residents]}</h3>
 <div class="readings">${reading('Food', s[3])}${reading('Workers', s[4])}</div>
 <p>${s[3] < 0 || s[4] < 0 ? 'Supply shortages halve basic income.' : 'Surplus after housing and staffing.'}</p></article>
 </div>
 <div class="supply-links">
 ${link('data-place="8"', 'Add turbine')}
 ${s[R.region] === 1 ? link('data-place="29"', 'Add boiler') : ''}
 ${s[3] < 0 ? link('data-place="2"', 'Add farm') : s[4] < 0 ? link('data-place="1"', 'Add shelter') : link('data-place="26"', 'Add depot')}
 ${link('data-option="armory"', 'Armory')}
 ${link('data-option="market"', 'Trade')}
 </div>`
}
