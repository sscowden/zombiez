import { names } from './catalog.js'
import { stat as R } from './sim.js'

export function members(g) {
  const roles = new Map()
  let patrolling = 0,
    advancing = 0,
    engaging = 0,
    quiet = 0,
    x = 0,
    z = 0
  for (let i = 0; i < g.s[18]; i++) {
    if (!g.roster[i * 5 + 2]) continue
    const kind = g.roster[i * 5]
    if (!roles.has(kind)) roles.set(kind, { kind, count: 0, hp: 0, max: 0 })
    const item = roles.get(kind)
    item.count++
    item.hp += g.u[i * 6 + 2]
    item.max += g.spec[kind][5]
    x += g.uf[i * 6]
    z += g.uf[i * 6 + 1]
    quiet += g.roster[i * 5 + 4]
    const mode = g.patrol[i * 3 + 2]
    if (mode === 1) patrolling++
    else if (mode === 2) advancing++
    else if (mode === 3) engaging++
  }
  const n = g.s[R.chosen]
  return { roles, patrolling, advancing, engaging, quiet, n, x: n ? x / n : 0, z: n ? z / n : 0 }
}

function card({ kind, count }, single) {
  const attr = single ? 'data-open="catalog"' : 'data-role="' + kind + '"'
  return `<button ${attr} data-portrait="${kind}" class="role" aria-label="${single ? 'View ' : 'Select ' + count + ' · '}${names[kind]}"><img alt="" draggable="false"><b>${single ? names[kind] : count}</b><i></i></button>`
}
export function squadPanel(group, pending, touch) {
  const { roles, patrolling, advancing, engaging, quiet, n } = group
  const status =
    pending === 79
      ? 'Advance and fire · Pick a destination'
      : pending
        ? 'Choose patrol endpoint'
        : engaging
          ? engaging + ' engaging'
          : advancing
            ? advancing + ' advancing'
            : patrolling
              ? patrolling + ' on patrol'
              : touch
                ? 'Tap to move'
                : 'Right-click to move'
  const cards = Array.from(roles.values(), (r) => card(r, roles.size === 1)).join('')
  return `<button class="condition" data-find title="Center on selected troops [L]"><strong>${n} selected</strong><span>${status}</span></button>
    <div class="roster">${cards}</div>
    <div class="squad-orders"><button data-advance aria-pressed="${pending === 79}" title="Attack move [Shift + A] · Opens fire and stops in range">${pending === 79 ? 'Cancel' : 'Advance'}</button>
    <button data-patrol aria-pressed="${pending === 63}" title="Set a patrol route [P]">${pending === 63 ? 'Cancel' : 'Patrol'}</button>
    <button data-order="43">Stop</button>
    <button data-order="44" data-quiet="${quiet ? 0 : 1}">${quiet ? 'Fire at will' : 'Hold fire'}</button></div>`
}

// Update the health bars in place. Rebuilding the buttons on every bite
// would drop clicks while the pointer was down.
export function portraitHealth(group, context, world) {
  for (const button of context.querySelectorAll('[data-portrait]')) {
    const k = +button.dataset.portrait
    const { hp, max } = group.roles.get(k)
    const img = button.querySelector('img')
    if (!img.hasAttribute('src')) img.src = world.pictures[k]
    if (button.dataset.hp === String(hp)) continue
    button.dataset.hp = hp
    button.title =
      names[k] +
      ' · ' +
      hp +
      ' / ' +
      max +
      ' HP · ' +
      (group.roles.size === 1 ? 'Catalog [K]' : 'Select role · Shift to remove')
    button.style.setProperty('--health', (hp * 100) / max + '%')
    button.classList.toggle('wounded', hp * 2 < max)
  }
}
