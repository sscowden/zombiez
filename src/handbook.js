import { delta, reserve } from './supplies.js'
import { stat as R, troop } from './sim.js'
import {
  entries,
  records,
  sections,
  prices,
  prerequisites,
  projectSite,
  infected,
  stores,
  availableLevels,
  supportProfile,
} from './records.js'
import { names, research, resourceCost, errors, reason } from './catalog.js'
import { art, icon, paint } from './hud.js'
import { upgradeArt } from './art.js'
import './handbook.css'

const jump = (id, label = records[id].name) =>
  `<button class="reference" data-ref="${id}">${label} <span>↗</span></button>`
const control = (attr, label, disabled = false) =>
  `<button class="btn primary" ${attr} ${disabled ? 'disabled' : ''}>${label}</button>`
const stock = (g, pairs) =>
  pairs.length
    ? `<div class="price">${pairs.map(([id, n]) => `<span class="${g.s[id] < n ? 'short' : ''}">${art[id]}${resourceCost(id, n)}</span>`).join('')}</div>`
    : ''
const stats = (rows) =>
  `<dl>${rows.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>`
const siteNeeded = (g, k) => k && !g.s[R.sites + k]
const inQueue = (g, id) => [...g.queue].some((n, i) => i % 4 !== 3 && n === id)
function artwork(world, item, level = 1) {
  if (item.picture !== undefined) {
    const alt = upgradeArt(item.picture, level)
    return `<img src="${alt ? world.portrait(alt[0]) : world.pictures[item.picture]}" alt="">`
  }
  if (item.cell !== undefined) return `<img src="${world.portrait(item.cell)}" alt="">`
  return item.icon ? icon(item.icon) : art[item.k]
}

function route(g, id, site) {
  const stages = prerequisites(g, id)
  if (!stages.length && !site) return ''
  const links = []
  if (id) {
    const lab = projectSite(id)
    links.push([!siteNeeded(g, lab), 'b' + lab])
    for (const n of stages) links.push([g.tech[n], 'r' + n])
  }
  if (site && site !== projectSite(id)) links.push([!siteNeeded(g, site), 'b' + site])
  return `<div class="path"><small>Requirements</small><div>${links.map(([met, key]) => `<span class="${met ? 'done' : ''}">${jump(key, (met ? '✓ ' : '') + records[key].name)}</span>`).join('<i>›</i>')}</div></div>`
}

function unlock(g, id, site, action) {
  if (id && !g.tech[id]) {
    const todo = prerequisites(g, id).find((n) => !g.tech[n])
    const lab = projectSite(todo)
    if (siteNeeded(g, lab)) return control(`data-place="${lab}"`, 'Build ' + names[lab])
    if (inQueue(g, todo)) return control('data-option="research"', research[todo][0] + ' in queue · Research')
    const [, gold, steel] = g.projects[todo]
    return control(
      `data-learn="${todo}"`,
      `Queue ${research[todo][0]} · ${gold} gold${steel ? ' · ' + steel + ' steel' : ''}`,
    )
  }
  if (siteNeeded(g, site)) return control(`data-place="${site}"`, 'Build ' + names[site])
  return action
}

function building(g, k, level) {
  const special = troop(k)
  const [, , , , , hp, size, , , tech, site] = g.spec[k]
  const weapon = g.weapon(k, level)
  const data = [
    ['Health', hp * level],
    ['Footprint', size + ' × ' + size],
  ]
  if (g.s[R.fog]) data.push(['Sight', Number(g.sight(k, level).toFixed(1)) + ' tiles'])
  if (weapon) {
    const { range, damage, delay, splash, noise, ammo, offline } = weapon
    data.push(
      ['Range', range + ' tiles'],
      ['Damage', damage],
      ['Volley', offline ? 'Offline' : delay / 20 + ' s'],
      k === 41 ? ['Piercing', '6 targets'] : ['Splash', splash ? splash + ' tiles' : 'Single'],
      ['Noise', noise ? noise + ' tiles' : 'Silent'],
      ['Per volley', ammo ? ammo + ' ammo' : k === 25 || k === 32 ? '1/12 fuel' : k === 21 ? 'Grid' : 'Free'],
    )
    if (weapon.flight) data.push(['Flight', weapon.flight / 20 + ' s'])
  } else if (k === 24) data.push(['Range', (6.2 + 0.6 * level).toFixed(1) + ' tiles'], ['Pulse', '0.45 s'])
  else if (k === 20) data.push(['Blast', '2 tiles'], ['Damage', 16])
  else if (k === 19) data.push(['Damage', level], ['Interval', '0.3 s'])
  const cost = stock(g, prices(g, k, level > 1))
  const need = weapon?.offline
    ? errors[weapon.offline]
    : weapon?.ammo > g.s[R.ammo]
      ? 'Short of ammunition · Reload time doubled'
      : ''
  const code = g.call(29, k)
  const hint = code && ![16, 17].includes(code) ? reason(g, code, k) : ''
  const next =
    k === 0
      ? control('data-option="intel"', 'Open field report')
      : unlock(
          g,
          tech,
          site,
          control(
            `data-place="${k}"`,
            (special ? 'Deploy ' : 'Place ') + names[k] + (level > 1 ? ' · Level 1' : ''),
          ),
        )
  return (
    stats(data) +
    (need ? `<p class="short">${need}</p>` : '') +
    (weapon ? '<div class="subnote">Current conditions and completed research apply.</div>' : '') +
    route(g, tech, site) +
    (cost
      ? `<small>${level === 1 ? 'Deployment' : 'Upgrade from level ' + (level - 1)}</small>` + cost
      : '') +
    (level > 1
      ? '<div class="subnote">Select an existing structure on the map to upgrade it.</div>'
      : hint && k
        ? `<div class="subnote">${hint}</div>`
        : '') +
    next
  )
}

function project(g, id) {
  const [seconds, gold, steel, prev] = g.projects[id]
  const lab = projectSite(id),
    rate = Math.min(3, g.s[R.sites + lab])
  const done = g.tech[id],
    pending = inQueue(g, id)
  const benefits = entries.filter((e) =>
    e.id[0] === 'b' ? g.spec[e.k][9] === id : e.id[0] === 'a' && supportProfile(g, e.k).tech === id,
  )
  const next = benefits.length
    ? `<div class="path"><small>Unlocks</small><div>${benefits.map((e) => jump(e.id)).join('')}</div></div>`
    : ''
  return (
    stats([
      ['Field time', seconds + ' s'],
      ['Lab speed', rate + '×'],
      ['Status', done ? 'Learned' : pending ? 'Queued' : 'Pending'],
    ]) +
    route(g, prev, lab) +
    next +
    '<small>Research cost</small>' +
    stock(g, [[0, gold], ...(steel ? [[R.steel, steel]] : [])]) +
    (done ? control('data-option="research"', 'Open research') : unlock(g, id, lab, ''))
  )
}
function support(g, k) {
  const p = supportProfile(g, k)
  const code = k < 2 ? 0 : g.call(55, k - 2)
  const remaining = Math.ceil(g.s[p.slot] / 20)
  return (
    stats([
      ['Radius', p.radius + ' tiles'],
      ['First hit', p.delay / 20 + ' s'],
      ['Hits', p.hits],
      ['Reload', p.reload / 20 + ' s'],
    ]) +
    route(g, p.tech, p.site) +
    (p.cost.length ? '<small>Per use</small>' + stock(g, p.cost) : '') +
    unlock(
      g,
      p.tech,
      p.site,
      remaining
        ? control('', `Recharging · ${remaining}s`, true)
        : code
          ? control('data-option="armory"', errors[code] + ' · Armory')
          : control(
              `data-arm="${k}"`,
              g.s[R.paused] ? 'Resume to fire support' : `Aim support · ${p.key}`,
              !!g.s[R.paused],
            ),
    )
  )
}
function resourcesPanel(g, k) {
  const marketIndex = [1, 2, R.steel, R.fuel, R.ammo].indexOf(k)
  const info = [['Available', g.s[k]]]
  const flows = g.industry()
  if (k === R.power) info.push(...reserve(flows))
  else if (k !== 3 && k !== 4) info.push(['Net / 5 s', delta(flows[k])])
  if (marketIndex >= 0) {
    const [buy, sell, lot] = g.market[marketIndex]
    info.push(['Storage', g.capacity(k)], ['Trade lot', lot], ['Buy / sell', buy + ' / ' + sell])
  }
  if (k === R.shells) info.push(['Limit', g.capacity(k)])
  const source = stores[k][1]
  return (
    stats(info) +
    '<small>Production</small><div class="links">' +
    jump('b' + source) +
    (marketIndex >= 0 ? jump('b26') + jump('b12') : '') +
    '</div>' +
    (marketIndex >= 0
      ? control('data-option="market"', 'Open exchange')
      : k === R.shells
        ? control('data-option="armory"', 'Open armory')
        : control('data-option="supplies"', 'Review supplies & power'))
  )
}
function body(g, e, level) {
  const k = e.k
  switch (e.id[0]) {
    case 'b':
      return building(g, k, level)
    case 'r':
      return project(g, k)
    case 'a':
      return support(g, k)
    case 's':
      return resourcesPanel(g, k)
    case 'l':
      return (
        stats([
          ['On map', g.supplies.reduce((n, v) => n + Number(v === k), 0)],
          ['Scout haul', '2×'],
        ]) + jump('b34', 'View scout')
      )
    case 'e': {
      const [, , , , counter, when, damage] = infected[k]
      let n = 0
      for (let i = 0; i < g.s[16] * 7; i += 7) if (Math.floor(g.e[i + 3] / 1000) === k) n++
      return (
        stats([
          ['First seen', when],
          ['On map', n.toLocaleString()],
          ['Structure hit', damage],
          ['Interval', '0.8 s'],
        ]) +
        '<small>Suggested counter</small><div class="links">' +
        jump('b' + counter) +
        '</div>'
      )
    }
  }
}

export function mountCatalog(root, g, world, initial = 'b6', tier = 1) {
  let selected = records[initial] || records.b6,
    category = 'All',
    level = tier
  root.innerHTML = `<div class="shelf"><input type="search" id="find-item" aria-label="Search catalog" placeholder="Search names or effects…" autocomplete="off"><span id="results"></span></div>
    <div class="filters">${sections.map((name) => `<button data-category="${name}">${name}</button>`).join('')}</div>
    <div class="library-body"><div id="index-list">${entries.map((e) => `<button data-entry="${e.id}"><span class="thumbnail">${artwork(world, e)}</span><span>${e.name}<em>${e.label}</em></span></button>`).join('')}</div><article id="entry"></article></div>`
  const search = root.querySelector('#find-item'),
    list = root.querySelector('#index-list'),
    card = root.querySelector('#entry')
  const buttons = [...list.children],
    filters = [...root.querySelectorAll('[data-category]')]
  const status = root.parentNode.querySelector('.response')
  const words = entries.map((e) => [e.name, e.detail, e.group, e.label].join(' ').toLowerCase())
  function detail() {
    for (const btn of buttons) btn.setAttribute('aria-pressed', String(selected?.id === btn.dataset.entry))
    status.textContent = ''
    if (!selected) {
      card.innerHTML = '<h3>No matches</h3><p>Try another name or select All to search every category.</p>'
      return
    }
    const { id, k, name, label, detail } = selected
    const levels =
      id[0] === 'b' && availableLevels(k) > 1
        ? `<div class="levels">${[1, 2, 3].map((n) => `<button data-level="${n}" aria-pressed="${level === n}">Lv ${n}</button>`).join('')}</div>`
        : ''
    card.innerHTML = `<div class="hero"><div class="portrait">${artwork(world, selected, level)}</div><div><small>${label}</small><h3>${name}</h3>${levels}</div></div>
      <p>${detail}</p>${body(g, selected, level)}`
    card.scrollTop = 0
    paint()
  }
  function filter(reset = true) {
    const q = search.value.toLowerCase().trim().split(/\s+/)
    let count = 0,
      first,
      active
    for (const [i, btn] of buttons.entries()) {
      const e = entries[i]
      const ok = (category === 'All' || category === e.group) && q.every((w) => words[i].includes(w))
      btn.hidden = !ok
      if (ok) {
        count++
        first ??= e
        if (e === selected) active = btn
      }
    }
    if (!active || reset) {
      selected = first
      level = 1
    }
    for (const btn of filters) btn.setAttribute('aria-pressed', String(category === btn.dataset.category))
    root.querySelector('#results').textContent = count + ' / ' + entries.length
    if (active && !reset) {
      list.scrollTop = active.offsetTop - list.offsetTop
      list.scrollLeft = active.offsetLeft - list.offsetLeft
    } else list.scrollTop = 0
    detail()
  }
  search.oninput = () => filter()
  root.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    const { entry, ref, level: lv, category: cat, learn } = btn.dataset
    if (cat) {
      category = cat
      filter()
    } else if (entry) {
      selected = records[entry]
      level = 1
      detail()
    } else if (ref) {
      selected = records[ref]
      level = 1
      category = 'All'
      search.value = ''
      filter(false)
    } else if (lv) {
      level = +lv
      detail()
    } else if (learn) {
      const code = g.call(30, +learn)
      detail()
      status.textContent = code ? errors[code] : research[+learn][0] + ' queued · Close to resume'
    } else return
    e.stopPropagation()
  }
  filter(false)
}
