import { priorities } from './fire-control.js'
import { delta, nightWarning } from './supplies.js'
import { site } from './rebuild.js'
import { members, squadPanel, portraitHealth } from './squad.js'
import { mountArchive, checkpoint, waveCheckpoint, download } from './archive.js'
import { waveHistory } from './rewind.js'
import { scenarios, openScenario } from './scenarios.js'
import { supportProfile } from './records.js'
import { surveyed } from './visibility.js'
import { rescueControls } from './rescue.js'
import { upgradeArt } from './art.js'
import { prefs, changeSetting } from './preferences.js'
import { edgeScroller, panSpeed } from './edge-scroll.js'
import { mountCatalog } from './handbook.js'
import { radar } from './radar'
import { ambience, enable, sound, toggle, volume, dispatch, caption, clearRadio } from './sound'
import './style.css'
import { createGame, tile, order, barrier, stat as R, modes, regionNames } from './sim.js'
import { makeWorld } from './world.js'
import { initHUD, paint, $, icon, cost, renderTab } from './hud.js'
import {
  SUPPORT,
  CLEAR,
  names,
  desc,
  resources,
  errors,
  reason,
  research,
  tabs,
  tools,
  front,
  loot,
} from './catalog.js'
import { panel, weather, objective, time, pad } from './panels.js'
import { readSave, writeSave, clearSave, restore, serialize } from './saves.js'
const bytes = await fetch(globalThis.lastlightAssets?.['/lastlight.wasm'] ?? '/lastlight.wasm')
if (!bytes.ok) throw Error('Could not load the Blood simulation')
const g = await createGame(await bytes.arrayBuffer(), 42, { mode: 1 })
const canvas = $('#game')
const world = await makeWorld(canvas, g)
initHUD(g, world)
$('#boot').remove()

const mini = radar($('#radar'), world, g),
  edges = edgeScroller(),
  topBar = $('header'),
  touchControls = matchMedia('(pointer: coarse)'),
  keys = new Set()
const speeds = [...document.querySelectorAll('[data-speed]')]
const res = [...document.querySelectorAll('.resource')]
const tip = $('#tooltip'),
  dialog = $('#dialog'),
  context = $('#context'),
  marquee = $('#marquee')
let mission = null,
  previousColony = null,
  dialogVersion = 0
let paused = true,
  speed = 1,
  tool = 0,
  selected = -1,
  squad = false,
  routePending = false,
  modal = '',
  timer,
  drag = null
let cursor = null,
  acc = 0,
  last = performance.now(),
  lastHUD = 0,
  fps = 60,
  fpsLabel = '– FPS',
  costMs = 0,
  frames = 0,
  sampleStart = last
let noiseOverlay = false,
  coverOverlay = false
let tab = 0,
  buttons = []
const alerts = new Map()
const query = new URLSearchParams(location.search)
const stress = Math.max(0, Number(query.get('swarm')) || 0)
let history = stress ? null : waveHistory(g)
if (stress > 0) {
  g.call(13, Math.max(0, Math.min(24000, stress) - g.s[16]), 4)
  $('#performance').hidden = false
  world.zoomBy(0.45)
}
function clearOrderError() {
  if ($('#notice').dataset.error === 'true') $('#notice').hidden = true
}
function notice(text, orderError = false, untilResume = false) {
  $('#notice').dataset.untilResume = String(untilResume)
  clearTimeout(timer)
  $('#notice').dataset.error = String(orderError)
  $('#notice').textContent = text
  $('#notice').hidden = false
  timer = setTimeout(() => ($('#notice').hidden = true), 2800)
}
function info(name, description, extra = '') {
  return `<b>${name}</b>${description}${extra ? '<div class="cost">' + extra + '</div>' : ''}`
}
function tooltip(el, html, below = false) {
  const r = el.getBoundingClientRect()
  tip.innerHTML = html
  tip.hidden = false
  tip.style.left =
    Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'
  tip.style.top =
    Math.max(
      6,
      Math.min(innerHeight - tip.offsetHeight - 6, below ? r.bottom + 9 : r.top - tip.offsetHeight - 9),
    ) + 'px'
}
function bindTip(el, fn, below = false) {
  el.onpointerenter = (e) => {
    if (e.pointerType !== 'touch') tooltip(el, fn(), below)
  }
  el.onpointerleave = el.onblur = () => (tip.hidden = true)
  el.onfocus = () => {
    if (el.matches(':focus-visible')) tooltip(el, fn(), below)
  }
}
function resourceHelp(id) {
  const s = g.s
  if (id < 3)
    return (
      'Production before storage limits · ' +
      s[id + 5] +
      ' every five seconds.' +
      (id === 2 ? ' Each foundry level consumes one stone per cycle.' : '')
    )
  if (id === 3) return 'Surplus after feeding residents and troops. Low food halves basic income.'
  if (id === 4) return s[R.residents] + ' residents. Build housing to recruit more workers and troops.'
  if (id === R.steel)
    return 'Each foundry turns one stone into four steel per cycle. Mills consume steel to make rounds or grenades.'
  if (id === R.power)
    return (
      s[R.gridSize] +
      ' generated. ' +
      s[R.heating] +
      ' needed for heat. A deficit suspends factories, electric defenses and research.'
    )
  if (id === R.ammo)
    return 'Rangers and ballistic defenses fire at half speed when short. Set production in the armory.'
  if (id === R.fuel)
    return (
      'Used by air support, fire weapons and diesel power. ' +
      s[R.fuelDraw] +
      ' consumed by generators per cycle.'
    )
  return 'Thrown by soldiers within six tiles. Craft more in the armory.'
}
function setTab(index) {
  tab = index
  renderTab(world, index)
  $('#build').hidden = false
  $('#drawer').classList.remove('folded')
  buttons = [...document.querySelectorAll('[data-kind]')]
  for (const btn of buttons) {
    const k = +btn.dataset.kind
    btn.onclick = () => selectTool(k)
    bindTip(btn, () => {
      const code = g.call(29, k)
      const weapon = g.weapon(k)
      return info(
        names[k],
        desc[k] +
          (weapon
            ? `<div>${weapon.range} tiles · ${weapon.damage} damage · ${weapon.offline ? 'Offline' : weapon.delay / 20 + 's per volley'}</div>`
            : '') +
          (code ? `<div class="short">${reason(g, code, k)}</div>` : ''),
        cost(g, k),
      )
    })
  }
}
function choose(k = 0, id = -1, rally = false) {
  if (k !== tool) clearOrderError()
  if (drag && k !== tool) clearDrag()
  routePending = false
  tool = k
  selected = id
  squad = rally && g.s[R.chosen] > 0
  if (!squad && g.s[R.chosen]) g.call(40, -2)
  tip.hidden = true
  update()
  highlight()
}
function selectTool(k) {
  if (paused && k >= SUPPORT && k < CLEAR) return notice(errors[43], true, true)
  if (tool === k) {
    choose()
    return
  }
  const code =
    k === CLEAR ? 0 : k >= SUPPORT + 2 ? g.call(55, k - SUPPORT - 2) : k < SUPPORT ? g.call(29, k) : 0
  if (code === 16 || code === 17 || code === 26) {
    show('catalog', '', k < SUPPORT ? 'b' + k : 'a' + (k - SUPPORT))
    return
  }
  if (k < SUPPORT && !tabs[tab][1].includes(k)) setTab(tabs.findIndex(([, items]) => items.includes(k)))
  sound('click')
  choose(k)
}
function setPause(state) {
  paused = state
  g.call(89, +state)
  if (paused && tool >= SUPPORT && tool < CLEAR) choose()
  if (!paused && $('#notice').dataset.untilResume === 'true') $('#notice').hidden = true
  world.tune(fps, state)
  acc = 0
  $('#pause').innerHTML = icon(paused ? 'play' : 'pause')
  $('#pause').title = paused ? 'Resume [Space]' : 'Pause [Space]'
  $('#pause').classList.toggle('active', paused)
  $('#start').hidden = !paused
  $('#start span').textContent = g.s[15] ? 'Resume' : 'Start day'
  speeds.forEach((b) => b.classList.toggle('active', !paused && +b.dataset.speed === speed))
  paint()
  update()
}
const rescueStatus = rescueControls(g, world, { choose, action, notice })
function update() {
  $('#orbit').hidden = !world.view.hybrid
  if (!world.view.hybrid) $('#angles').hidden = true
  rescueStatus()
  const speech = caption()
  const subtitles = $('#radio-call')
  subtitles.hidden = !speech
  if (speech && subtitles.querySelector('span').textContent !== speech)
    subtitles.querySelector('span').textContent = speech
  const s = g.s,
    day = s[9] > 0
  ambience(g, world.view, paused || modal)
  const ledger = g.industry()
  const warning = nightWarning(g, ledger)
  $('#blackout').hidden = !warning
  if (warning) $('#blackout').textContent = warning
  for (const el of res) {
    const i = +el.dataset.id,
      rate = ledger[i]
    const value = s[i] + (rate ? `<i${rate < 0 ? ' class="drain"' : ''}>${delta(rate)}</i>` : '')
    if (el.querySelector('b').innerHTML !== value) {
      el.querySelector('b').innerHTML = value
      el.setAttribute(
        'aria-label',
        resources[i] + ' ' + s[i] + (rate ? ' · ' + delta(rate) + ' per cycle' : '') + ' · Open supplies',
      )
    }
    el.classList.toggle('short', s[i] < 0 || (i === R.ammo && s[i] === 0))
  }
  if ($('#phase').dataset.day !== String(day)) {
    $('#phase').innerHTML = icon(day ? 'sun' : 'moon')
    $('#phase').dataset.day = day
    paint()
  }
  $('#dayNum').textContent = pad(s[8])
  $('#total').textContent = '/ ' + (s[R.nights] ? pad(s[R.nights]) : '∞')
  const mins = 360 + Math.floor((1800 - s[9]) * 0.4)
  $('#clock').textContent = day ? pad(Math.floor(mins / 60)) + ':' + pad(mins % 60) : 'NIGHT'
  $('#day .meter div').style.width = (day ? s[9] / 18 : 100) + '%'
  $('#day .meter div').style.background = day ? 'var(--gold)' : 'var(--red)'
  $('#horde').textContent = stress ? 'Swarm test' : day ? 'Next horde · ' + front[s[10]] : 'Infected left'
  $('#timer').textContent = day && !stress ? time(Math.ceil(s[9] / 20)) : s[16].toLocaleString()
  $('#forecast').textContent =
    weather[s[R.weather]] +
    '  ·  ' +
    (day
      ? 'Est. ' + s[R.wave].toLocaleString() + ' incoming'
      : s[10] === 4
        ? 'Surrounded'
        : front[s[10]] + ' front')
  $('#charted').hidden = !s[R.fog]
  if (s[R.fog]) $('#charted span').textContent = surveyed(g)
  $('#skip').hidden = paused || !day || !!stress
  $('#run').hidden = !paused || !!stress
  $('#situations').hidden = $('#run').hidden
  $('#run span').textContent = mission?.name ?? modes[s[R.mode]] + ' · ' + regionNames[s[R.region]]
  $('#rally span').textContent = s[18]
  $('#rally').disabled = !s[18]
  $('#rally').classList.toggle('active', squad && s[R.chosen] === s[18])
  for (const btn of buttons) {
    const k = +btn.dataset.kind,
      code = g.call(29, k)
    btn.classList.toggle('active', tool === k)
    btn.classList.toggle('blocked', code === 16 || code === 17)
    btn.classList.toggle('poor', !!code && code !== 16 && code !== 17)
  }
  for (const [i, [id, , , , , slot, duration]] of tools.entries()) {
    const btn = $('#' + id),
      cd = s[slot],
      locked = i >= 2 && [16, 26].includes(g.call(55, i - 2))
    btn.disabled = paused || cd > 0
    btn.title = paused ? errors[43] : ''
    btn.classList.toggle('blocked', locked)
    btn.classList.toggle('active', tool === i + SUPPORT)
    btn.style.setProperty('--progress', (cd / duration) * 100 + '%')
    btn.querySelector('em').textContent = cd ? Math.ceil(cd / 20) + 's' : ''
  }
  $('#clearland').classList.toggle('active', tool === CLEAR)
  $('#clearland').setAttribute('aria-pressed', String(tool === CLEAR))
  $('#noise').classList.toggle('active', noiseOverlay)
  $('#noise').setAttribute('aria-pressed', String(noiseOverlay))
  $('#noise-status').hidden = !noiseOverlay
  if (noiseOverlay) $('#noise-status').textContent = `Noise ${s[R.volume]} · 70 wakes sleepers`
  $('#cover').classList.toggle('active', coverOverlay)
  $('#cover').setAttribute('aria-pressed', String(coverOverlay))
  $('#cover-panel').hidden = !coverOverlay
  if (coverOverlay) {
    const map = world.coverage
    map.refresh(true)
    const point = cursor ? world.point(...cursor).map(Math.round) : null
    $('#cover-status').textContent = map.status(point)
    const n = map.gaps
    $('#next-gap').disabled = n === 0
    $('#next-gap').textContent = n
      ? n + ' exposed tile' + (n === 1 ? '' : 's') + ' · Locate →'
      : 'No visible gaps'
  }
  const losses = g.s[R.ruins]
  $('#losses').hidden = !losses || !g.s[9]
  if (losses) $('#losses span').textContent = `Rebuild · ${losses} site${losses === 1 ? '' : 's'}`
  const crews = $('#crews')
  for (let j = 0; j < 2; j++) {
    const slot = R.jobs + 2 * j,
      active = s[slot] > 0
    let button = crews.querySelector('[data-crew="' + j + '"]')
    if (active && !button) {
      button = document.createElement('button')
      button.dataset.crew = j
      button.title = 'Recall work party and refund 35 gold'
      button.onclick = () => action(60, j, 0)
      crews.append(button)
    }
    if (active) button.textContent = `Clearing · ${s[9] ? Math.ceil(s[slot + 1] / 20) + 's' : 'Paused'}   ✕`
    else button?.remove()
  }
  const teams = new Set()
  for (let i = 0; i < s[18]; i++) teams.add(g.roster[i * 5 + 1])
  for (const el of document.querySelectorAll('[data-team]'))
    el.classList.toggle('assigned', teams.has(+el.dataset.team))
  $('#studies').textContent = s[R.queued] || ''
  const [task, hint] = objective(g)
  const label = `<span>${s[9] ? 'Field orders' : 'Night watch'}</span><strong>${task}</strong><small>${hint}</small>`
  if ($('#objective').innerHTML !== label) $('#objective').innerHTML = label
  $('#objective').classList.toggle('urgent', s[R.power] < 0 || s[R.ammo] < 35)
  if (selected >= 0 && g.b[selected * 7 + 3] <= 0) {
    selected = -1
    highlight()
  }
  if (squad && !s[R.chosen]) {
    routePending = false
    squad = false
  }
  const counter = $('#fps')
  counter.hidden = !prefs.fps || !$('#performance').hidden
  if (!counter.hidden && counter.textContent !== fpsLabel) counter.textContent = fpsLabel
  if (!$('#performance').hidden)
    $('#performance').textContent =
      fpsLabel +
      ' · Blood WASM · ' +
      costMs.toFixed(2) +
      ' ms/tick · ' +
      s[16].toLocaleString() +
      ' infected · ' +
      world.view.backend +
      (world.view.saving ? ' · Performance' : '')
  refreshContext()
  displayAlerts()
  mini.draw()
}
function upgradeInfo() {
  const i = selected * 7,
    k = g.b[i],
    level = g.b[i + 5]
  const next = g.weapon(k, level + 1)
  const gun = next ? ` · ${next.range} tiles · ${next.damage} damage · ${next.delay / 20}s per volley` : ''
  return info(
    names[k] + ' · Level ' + (level + 1),
    g.spec[k][5] * (level + 1) + ' max HP' + gun + '<div>' + desc[k] + '</div>',
    cost(g, k, true),
  )
}
// Keep the command buttons stationary while counts change under the cursor.
function supportStatus(index) {
  const { delay, interval, hits } = supportProfile(g, index)
  const end = delay + interval * (hits - 1)
  const time = !delay
    ? 'Instant impact'
    : index === 5
      ? 'Impact in ' + delay / 20 + ' s · Burns ' + (end - delay) / 20 + ' s'
      : hits + ' hits · ' + delay / 20 + '–' + end / 20 + ' s'
  return `<div class="condition"><strong>${tools[index][1]}</strong><span>${time}</span></div><span id="target-count"></span>`
}
function refreshAim(index) {
  const label = $('#target-count')
  if (!label) return
  const snapshot = cursor ? g.aim(index, ...tileUnder(...cursor)) : null
  label.classList.toggle('short', !!snapshot?.error)
  let status = tools[index][7]
  if (snapshot) {
    status = snapshot.error
      ? reason(g, snapshot.error, tool)
      : snapshot.total.toLocaleString() +
        ' visible in area now' +
        (snapshot.asleep ? ' · ' + snapshot.asleep.toLocaleString() + ' asleep' : '')
  }
  if (label.textContent !== status) label.textContent = status
}
function refreshContext() {
  canvas.classList.toggle('targeting', Boolean(tool || routePending))
  let html = '',
    selection
  if (selected >= 0) {
    const j = selected * 7,
      k = g.b[j],
      hp = g.b[j + 3],
      max = g.b[j + 4],
      level = g.b[j + 5]
    const weapon = g.weapon(k, level)
    const stats = weapon
      ? `${weapon.range} tiles · ${weapon.offline ? 'Offline' : weapon.damage + ' dmg · ' + weapon.delay / 20 + 's'}`
      : k === 24
        ? `${(6.2 + level * 0.6).toFixed(1)} tiles · Searchlight`
        : ''
    html = `<img class="selected-art" alt=""><div class="condition"><strong>${names[k]} · Lv ${level}</strong><span>${hp} / ${max} HP</span><i style="--hp:${Math.round((100 * hp) / max)}%;--color:${hp < max * 0.38 ? '#ff7552' : '#77d6b4'}"></i></div>`
    if (stats) {
      html += `<label class="targeting"><small>${stats}</small><select id="priority" aria-label="Target priority">${priorities.map(([name], n) => `<option value="${n}" ${n === g.priority[selected] ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`
    }
    const link = {
      9: 'research',
      10: 'armory',
      11: 'research',
      12: 'market',
      15: 'research',
      16: 'armory',
      0: 'intel',
    }[k]
    if (link) html += `<button data-open="${link}">${link === 'market' ? 'Trade' : link}</button>`
    if (hp < max) html += `<button data-action="10">Repair · ${Math.ceil((max - hp) / 12)} gold</button>`
    if (k && level < 3 && k !== 20) html += '<button data-action="9">Upgrade</button>'
    html += '<button data-open="catalog" title="Catalog [K]">Details</button>'
    if (k) html += '<button data-action="11">Salvage</button>'
  } else if (tool) {
    if (tool === CLEAR)
      html =
        '<strong>Clear land</strong><span>Edge of trees or rubble · 3×3 · 35 gold · 3 workers · 8s by day</span>'
    else if (tool >= SUPPORT) html = supportStatus(tool - SUPPORT)
    else {
      const code = g.call(29, tool)
      html = `<strong>${names[tool]}</strong><span>${code ? reason(g, code, tool) : barrier(tool) ? 'Drag to lay a line' : 'Click to deploy · Shift to repeat'}</span><div class="cost">${cost(g, tool)}</div>`
    }
  } else if (squad) {
    selection = members(g)
    html = squadPanel(selection, routePending, touchControls.matches)
  }
  context.hidden = !html
  if (html) html += '<button data-close aria-label="Deselect">✕</button>'
  if (document.activeElement?.id === 'priority' && +context.dataset.site === selected) return
  if (context.dataset.html !== html || +context.dataset.site !== selected) {
    context.dataset.site = selected
    context.innerHTML = html
    context.dataset.html = html
    if (selected >= 0) {
      const kind = g.b[selected * 7],
        alt = upgradeArt(kind, g.b[selected * 7 + 5])
      context.querySelector('img').src = alt ? world.portrait(alt[0]) : world.pictures[kind]
      const priority = $('#priority')
      if (priority) {
        priority.onchange = () => {
          const n = Number(priority.value)
          priority.blur()
          if (action(62, selected, n)) notice(priorities[n][0] + ' · ' + priorities[n][1])
        }
        bindTip(priority, () =>
          info('Target · ' + priorities[g.priority[selected]][0], priorities[g.priority[selected]][1]),
        )
      }
    }
    const upgrade = context.querySelector('[data-action="9"]')
    if (upgrade) bindTip(upgrade, upgradeInfo)
  }
  if (selection) portraitHealth(selection, context, world)
  if (tool >= SUPPORT && tool < CLEAR) refreshAim(tool - SUPPORT)
}

function action(k, x, z) {
  const code = g.call(k, x, z)
  if (code) {
    notice(reason(g, code, tool), true)
    return false
  }
  sound(k === 8 || k === 50 ? 'blast' : k >= 100 || k <= 11 ? 'build' : 'click')
  world.refresh()
  update()
  return true
}
function tileUnder(px, py) {
  const off = tool && tool < SUPPORT ? (g.spec[tool][6] - 1) / 2 : 0
  return world.point(px, py).map((n) => Math.round(n - off))
}
function highlight() {
  if (!cursor || modal) {
    world.hover(0, 0, 0, false, selected)
    return
  }
  const [x, z] = tileUnder(...cursor)
  const ok =
    tool === CLEAR
      ? !g.call(58, x, z)
      : tool >= SUPPORT
        ? !g.call(72 + tool - SUPPORT, x, z)
        : !tool || !g.call(-tool, x, z)
  if (tool && ok) clearOrderError()
  world.hover(tool, x, z, ok, selected)
}
function troopPoint(i) {
  return world.project(g.uf[i * 6], g.uf[i * 6 + 1], 0.42)
}
function unitAt(px, py) {
  let id = -1,
    d = world.view.scale * 0.49
  for (let i = 0; i < g.s[18]; i++) {
    const [x, y] = troopPoint(i)
    const h = Math.hypot(x - px, y - py)
    if (h < d) {
      d = h
      id = i
    }
  }
  return id
}
function sendSquad(x, z, tap = false) {
  if (!g.s[R.chosen]) return choose()
  if (!action(routePending || 17, x, z)) return
  world.mark(x, z)
  if (routePending) {
    routePending = false
    update()
  } else if (tap) choose()
}
function selectAt(px, py, shift, tap) {
  const [x, z] = tileUnder(px, py)
  if (tool === CLEAR) {
    if (action(59, x, z)) {
      notice(paused ? 'Work assigned · Resume to clear' : 'Work party dispatched')
      if (!shift) choose()
    }
    return
  }
  if (tool) {
    if (action(tool >= SUPPORT ? tools[tool - SUPPORT][4] : order(tool), x, z) && (!shift || tool >= SUPPORT))
      choose()
    return
  }
  // Only a deliberate order or a touchscreen tap turns a primary click into movement.
  if (squad && (routePending || (tap && !shift))) return sendSquad(x, z, tap)
  const unit = unitAt(px, py)
  if (unit >= 0) {
    g.call(40, unit, +shift)
    choose(0, -1, true)
  } else if (!shift || !squad) {
    const hit = world.hit(px, py),
      p = tile(x, z)
    const id = hit >= 0 ? hit : Math.max(Math.abs(x), Math.abs(z)) <= 29 ? g.owner[p] : -1
    if (id < 0 && Math.max(Math.abs(x), Math.abs(z)) <= 29 && g.supplies[p] && (!g.s[R.fog] || g.vision[p]))
      notice(loot[g.supplies[p]] + ' · Move troops here to recover supplies')
    choose(0, id)
  }
}
function boxAt(px, py) {
  const left = Math.min(drag.x, px),
    top = Math.min(drag.y, py)
  const right = Math.max(drag.x, px),
    bottom = Math.max(drag.y, py)
  const units = drag.preview ?? new Set()
  units.clear()
  for (let i = 0; i < g.s[18]; i++) {
    const [x, y] = troopPoint(i)
    const inside = x >= left && x <= right && y >= top && y <= bottom
    if (inside || (drag.add && g.roster[i * 5 + 2])) units.add(i)
  }
  return { left, top, right, bottom, units }
}
function previewBox(resize = false) {
  const { left, top, right, bottom, units } = boxAt(...cursor)
  if (resize) {
    Object.assign(marquee.style, {
      left: left + 'px',
      top: top + 'px',
      width: right - left + 'px',
      height: bottom - top + 'px',
    })
    marquee.hidden = false
  }
  // Preview in the renderer only. Escape and pointer cancellation leave the
  // simulation, existing orders and saved squad untouched.
  drag.preview = units
  const count = drag.add ? '+' + (units.size - g.s[R.chosen]) : String(units.size)
  if (marquee.dataset.count !== count) marquee.dataset.count = count
}
function selectBox(px, py) {
  const { units } = boxAt(px, py)
  if (drag.add && units.size === g.s[R.chosen]) return
  // Command 40 with Shift toggles one member. Only change the difference.
  if (!units.size) g.call(40, -2)
  else if (units.size === g.s[18]) g.call(40, -1)
  else {
    for (let i = 0; i < g.s[18]; i++) if (units.has(i) !== Boolean(g.roster[i * 5 + 2])) g.call(40, i, 1)
  }
  choose(0, -1, true)
}
let cinema = false
function film(show) {
  cinema = show
  world.cinematic(show)
  document.body.classList.toggle('cinema', show)
  $('#angles').hidden = true
  $('#orbit').setAttribute('aria-expanded', 'false')
  tip.hidden = true
  clearDrag()
  cursor = null
  highlight()
}
const viewKeys = { '[': 'left', ']': 'right', ',': 'lower', '.': 'raise', 0: 'restore', f4: 'hide' }
function adjustView(action) {
  if (action === 'hide') film(!cinema)
  else if (action === 'restore') world.standardView()
  else if (world.view.hybrid) {
    const delta = action === 'left' ? -1 : action === 'right' ? 1 : 0
    const tilt = action === 'lower' ? -1 : action === 'raise' ? 1 : 0
    world.rotate((delta * Math.PI) / 8, tilt * 0.08)
  }
  highlight()
}
$('#orbit').onclick = () => {
  const menu = $('#angles')
  menu.hidden = !menu.hidden
  $('#orbit').setAttribute('aria-expanded', String(!menu.hidden))
}
for (const button of document.querySelectorAll('[data-view]'))
  button.onclick = () => adjustView(button.dataset.view)

const touches = new Map()
// The resource bar covers the entire top edge. Allow its bare margin, but
// leave controls, the minimap and all captured gestures to their own handlers.
window.addEventListener('pointermove', (e) => {
  if (
    !prefs.edgeScroll ||
    modal ||
    drag ||
    touches.size ||
    e.buttons ||
    e.pointerType !== 'mouse' ||
    (e.target !== canvas && e.target !== topBar) ||
    document.hidden ||
    !document.hasFocus()
  )
    return edges.stop()
  edges.track(e.clientX, e.clientY, innerWidth, innerHeight, performance.now())
})
window.addEventListener('pointerdown', edges.stop, true)
window.addEventListener('pointercancel', edges.stop)
window.addEventListener('pointerout', (e) => {
  if (!e.relatedTarget) edges.stop()
})
function gesture() {
  if (touches.size !== 2) return null
  const [[ax, ay], [bx, by]] = touches.values()
  return { x: (ax + bx) / 2, y: (ay + by) / 2, span: Math.max(8, Math.hypot(ax - bx, ay - by)) }
}
function clearDrag() {
  touches.clear()
  drag = null
  canvas.classList.remove('panning', 'selecting')
  marquee.hidden = true
}
canvas.onpointerdown = (e) => {
  if (modal || e.button > 2) return
  tip.hidden = true
  if (e.button === 2) {
    if (cinema) return film(false)
    clearDrag()
    if (squad) sendSquad(...tileUnder(e.clientX, e.clientY))
    else choose()
    return
  }
  if (e.button === 1) e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  const touch = e.pointerType === 'touch'
  const tap = touch || e.pointerType === 'pen'
  if (touch) {
    touches.set(e.pointerId, [e.clientX, e.clientY])
    if (touches.size > 1) {
      // Neither release of a camera gesture should issue an order.
      drag = null
      cursor = null
      marquee.hidden = true
      highlight()
      return
    }
  }
  const orbit = world.view.hybrid && e.altKey && e.button === 0
  const wall = barrier(tool) && e.button === 0 && !orbit && !cinema
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    moved: e.button === 1 || orbit,
    orbit,
    wall,
    pending: wall && touch,
    tap,
    box: !tap && !tool && e.button === 0 && !orbit && !cinema,
    add: e.shiftKey,
  }
  if (drag.moved) canvas.classList.add('panning')
  if (wall) {
    drag.prev = tileUnder(e.clientX, e.clientY)
    if (!drag.pending) action(order(tool), ...drag.prev)
  }
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onauxclick = (e) => e.preventDefault()
canvas.onpointermove = (e) => {
  if (touches.has(e.pointerId)) {
    const before = gesture()
    touches.set(e.pointerId, [e.clientX, e.clientY])
    if (before) {
      const after = gesture()
      world.pan(before.x - after.x, before.y - after.y)
      world.zoomBy(after.span / before.span, after.x, after.y)
      return
    }
    if (!drag) return
  }
  cursor = [e.clientX, e.clientY]
  if (drag && drag.id === e.pointerId) {
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY
    if (Math.hypot(dx, dy) > 4 || drag.moved) {
      drag.moved = true
      if (drag.box) {
        canvas.classList.add('selecting')
        previewBox(true)
        return
      }
      if (drag.wall) {
        if (drag.pending) {
          action(order(tool), ...drag.prev)
          drag.pending = false
        }
        let [x, z] = drag.prev
        const [a, b] = tileUnder(...cursor)
        while (x !== a || z !== b) {
          if (Math.abs(x - a) > Math.abs(z - b)) x += Math.sign(a - x)
          else z += Math.sign(b - z)
          const blocked = g.call(-tool, x, z)
          if (!blocked) action(order(tool), x, z)
          else if (blocked === 42) notice('Gap in the line · Move troops to finish building')
        }
        drag.prev = [a, b]
      } else if (drag.orbit) world.rotate(dx * 0.006, dy * 0.0021)
      else world.pan(dx, dy)
      drag.x = e.clientX
      drag.y = e.clientY
    }
  }
  highlight()
}
canvas.onpointerup = (e) => {
  touches.delete(e.pointerId)
  if (!drag || e.pointerId !== drag.id) return
  if (drag.box && drag.moved) selectBox(e.clientX, e.clientY)
  else if (cinema && !drag.moved) film(false)
  else if (drag.pending) action(order(tool), ...drag.prev)
  else if (!drag.moved && !drag.wall) selectAt(e.clientX, e.clientY, e.shiftKey, drag.tap)
  clearDrag()
}
canvas.onpointercancel = clearDrag
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId || touches.has(e.pointerId)) clearDrag()
}
canvas.onpointerleave = () => {
  cursor = null
  highlight()
}
canvas.onwheel = (e) => {
  e.preventDefault()
  edges.stop()
  world.zoomBy(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY)
  highlight()
}
window.onresize = () => {
  edges.stop()
  world.resize()
  highlight()
  mini.draw()
}
window.addEventListener('pointerdown', enable, { once: true })
window.addEventListener('keydown', enable, { once: true })

for (const el of res)
  bindTip(
    el,
    () => {
      const id = +el.dataset.id
      const flow = g.industry()
      const storage = [1, 2, R.steel, R.ammo, R.fuel, R.shells].includes(id)
        ? ' ' + g.s[id] + ' of ' + g.capacity(id) + ' stored.'
        : ''
      const projection =
        id === R.power
          ? 'Night balance · ' + delta(flow[41])
          : id === 3 || id === 4
            ? ''
            : 'Net per cycle · ' + delta(flow[id])
      return info(
        resources[id],
        resourceHelp(id) +
          storage +
          (projection ? '<div>' + projection + '</div>' : '') +
          '<div>Click for supplies & power</div>',
      )
    },
    true,
  )
for (const btn of document.querySelectorAll('[data-tab]'))
  btn.onclick = () => {
    setTab(+btn.dataset.tab)
    choose()
  }
$('#clearland').onclick = () => selectTool(CLEAR)
$('#noise').onclick = () => {
  noiseOverlay = !noiseOverlay
  coverOverlay = false
  world.coverage.refresh(false)
  world.survey(noiseOverlay)
  update()
}
$('#cover').onclick = () => {
  coverOverlay = !coverOverlay
  noiseOverlay = false
  world.survey(false)
  if (!coverOverlay) world.coverage.refresh(false)
  update()
}
$('#next-gap').onclick = () => {
  const spot = world.coverage.nextGap()
  if (!spot) return
  const [x, z] = spot
  world.focus((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
  world.mark(x, z)
  highlight()
}
bindTip($('#cover'), () =>
  info(
    'Gun coverage · U',
    'Gold tiles have one fixed gun in range. Teal means overlapping fire. A red × marks unguarded tiles within two tiles of your buildings. Offline and silent guns are excluded.',
  ),
)
bindTip($('#clearland'), () =>
  info(
    'Clear land · B',
    'Spend 35 gold and send three workers to clear a 3×3 area of trees and rubble. Returns timber and stone. Noise can wake sleepers.',
  ),
)
bindTip($('#noise'), () =>
  info('Noise map · N', 'Gold shows where sound is building. Red cells wake sleepers. Rain dampens sound.'),
)
$('#fold').onclick = () => {
  $('#build').hidden = !$('#build').hidden
  $('#drawer').classList.toggle('folded', $('#build').hidden)
}
context.onclick = (e) => {
  const btn = e.target.closest('button')
  if (!btn) return
  tip.hidden = true
  if (btn.hasAttribute('data-close')) choose()
  else if (btn.hasAttribute('data-find')) {
    const { x, z } = members(g)
    world.focus((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
    world.mark(x, z)
  } else if (btn.dataset.role) {
    g.call(45, +btn.dataset.role, e.shiftKey ? 2 : 1)
    choose(0, -1, true)
  } else if (btn.matches('[data-patrol], [data-advance]')) {
    const command = btn.hasAttribute('data-patrol') ? 63 : 79
    routePending = routePending === command ? false : command
    refreshContext()
  } else if (btn.dataset.order) {
    if (btn.dataset.order === '43') routePending = false
    g.call(+btn.dataset.order, +btn.dataset.quiet || 0)
    update()
  } else if (btn.dataset.action) {
    const k = +btn.dataset.action
    if (action(k, selected, 0) && k === 11) choose()
  }
}
$('#pause').onclick = $('#start').onclick = () => {
  sound('click')
  setPause(!paused)
}
speeds.forEach(
  (b) =>
    (b.onclick = () => {
      speed = +b.dataset.speed
      setPause(false)
    }),
)
$('#skip').onclick = () => g.call(12)
$('#center').onclick = () => world.focus()
$('#plus').onclick = () => world.zoomBy(1.24)
$('#minus').onclick = () => world.zoomBy(1 / 1.24)
$('#repairAll').onclick = () => {
  if (!g.s[9]) return notice(errors[30])
  if (!g.s[R.ruins] && !g.call(34, 0)) return notice('All structures intact')
  show('repairs')
}
$('#losses').onclick = () => $('#repairAll').click()
tools.forEach(([id, name, key, , cmd, slot, duration, help], i) => {
  const btn = $('#' + id)
  btn.onclick = () => selectTool(SUPPORT + i)
  bindTip(btn, () => {
    const code = i < 2 ? 0 : g.call(55, i - 2)
    return info(
      name + ' · ' + key,
      help +
        ' Recharges in ' +
        duration / 20 +
        's.' +
        (paused
          ? `<div class="short">${errors[43]}</div>`
          : code
            ? `<div class="short">${reason(g, code, i + SUPPORT)}</div>`
            : ''),
    )
  })
})
$('#rally').onclick = () => {
  if (squad && g.s[R.chosen] === g.s[18]) return choose()
  g.call(40, -1)
  choose(0, -1, true)
}
bindTip($('#rally'), () =>
  info(
    'All troops · R',
    'Left-drag to select troops. Shift-drag adds to the squad. Right-click to move. Ctrl + 1–4 assigns a group. Alt + 1–4 recalls it.',
  ),
)
function group(n, assign) {
  const code = g.call(assign ? 41 : 42, n)
  if (code) return notice(errors[code])
  choose(0, -1, true)
  if (assign) notice('Group ' + n + ' assigned')
}
for (const btn of document.querySelectorAll('[data-team]')) {
  btn.onclick = (e) => group(+btn.dataset.team, e.ctrlKey || !btn.classList.contains('assigned'))
}
function reflectSound() {
  const on = prefs.enabled
  $('#sound').innerHTML = icon(on ? 'volume-2' : 'volume-x')
  $('#sound').title = on ? 'Mute sound' : 'Enable sound'
  $('#sound').setAttribute('aria-pressed', String(on))
  paint()
}
reflectSound()
$('#sound').onclick = () => {
  toggle()
  reflectSound()
  sound('click')
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open]')
  if (btn && !modal) show(btn.dataset.open)
})
function save(dawn = false) {
  if (stress || g.s[13] || mission) return
  const json = serialize(g)
  if (dawn) checkpoint(json).catch(() => notice('Dawn backup unavailable · Use Export save'))
  try {
    writeSave(json)
    return true
  } catch {
    notice('Local save unavailable · Export from the menu')
    return false
  }
}
function backupWave() {
  if (!prefs.debug || mission || stress) return
  waveCheckpoint(serialize(g)).catch(() => notice('Wave backup unavailable · Replay still works in this tab'))
}
async function takeCommand(m) {
  if (!m || stress) return
  const opened = dialogVersion
  try {
    const json = await openScenario(m)
    if (opened !== dialogVersion) return
    const prior = mission ? previousColony : g.s[13] ? null : { json: serialize(g), history }
    if (!restart({ json, scenario: m })) return
    previousColony = prior
    if (m.id === 'dust' || m.id === 'last-stand') world.zoomBy(0.77)
    notice(m.hint, false, true)
  } catch {
    if (opened === dialogVersion) show('scenarios', 'Could not load this scenario')
  }
}
function loadLast() {
  const json = readSave()
  if (!json) return notice('Local save unavailable')
  restart({ json })
}
function restart({ json, seed, options, scenario = null, history: priorHistory } = {}) {
  if (stress) {
    location.search = ''
    return
  }
  if (json) {
    try {
      restore(g, json)
    } catch {
      show('')
      notice('Unable to read that colony file')
      return
    }
  } else {
    g.reset(seed ?? Math.floor(Math.random() * 100000000) + 1, options ?? { mode: 1 })
    clearSave()
  }
  mission = scenario
  if (!mission) previousColony = null
  history = priorHistory ?? waveHistory(g)
  resetView(Boolean(json))
  return true
}
function resetView(retainSelection, rewind = false) {
  alerts.clear()
  clearRadio()
  $('#notice').hidden = true
  world.reset(rewind)
  mini.reset()
  speed = 1
  costMs = 0
  setTab(0)
  choose(0, -1, retainSelection)
  setPause(true)
  show('')
}
function featuredItem() {
  if (tool && tool < SUPPORT) return 'b' + tool
  if (tool >= SUPPORT && tool < CLEAR) return 'a' + (tool - SUPPORT)
  if (selected >= 0) return 'b' + g.b[selected * 7]
  if (squad) for (let i = 0; i < g.s[18]; i++) if (g.roster[i * 5 + 2]) return 'b' + g.roster[i * 5]
  return 'b6'
}
function show(mode, message = '', featured) {
  if (cinema) film(false)
  dialogVersion++
  edges.stop()
  keys.clear()
  clearDrag()
  tip.hidden = true
  if (!mode && g.s[13]) mode = 'end'
  dialog.hidden = !mode
  const section = dialog.querySelector('section')
  const scroll = mode === modal ? section.scrollTop : 0
  modal = mode
  frames = 0
  sampleStart = performance.now()
  if (mode) {
    section.className = 'panel ' + mode
    section.innerHTML = panel(mode, g, world, stress, mission, !!previousColony, history)
    if (mode === 'repairs' || mode === 'batteries')
      for (const img of section.querySelectorAll('[data-site-art]'))
        img.src = world.pictures[+img.dataset.siteArt]
    if (mode === 'archive') mountArchive(section.querySelector('#saved-slots'), g, restart)
    if (mode === 'catalog')
      mountCatalog(
        section.querySelector('#library'),
        g,
        world,
        featured || featuredItem(),
        !featured && selected >= 0 ? g.b[selected * 7 + 5] : 1,
      )
    section.scrollTop = scroll
    section.querySelector('.response').textContent = message
    paint()
  } else {
    section.replaceChildren()
    update()
  }
  highlight()
  ambience(g, world.view, paused || modal)
}
dialog.onchange = (e) => {
  if (modal !== 'batteries' || !e.target.matches('[data-battery]')) return
  const k = Number(e.target.dataset.battery),
    target = Number(e.target.value)
  const expanded = Array.from(
    dialog.querySelectorAll('[data-inspect][aria-expanded="true"]'),
    (btn) => btn.dataset.inspect,
  )
  const code = g.call(86, k, target)
  if (!code) {
    sound('click')
    update()
  }
  show(
    'batteries',
    code ? errors[code] : names[k] + ' · ' + priorities[target][0] + ' · ' + priorities[target][1],
  )
  for (const id of expanded) dialog.querySelector('[data-inspect="' + id + '"]')?.click()
  dialog.querySelector('[data-battery="' + k + '"]')?.focus({ preventScroll: true })
}
dialog.oninput = (e) => {
  const el = e.target,
    id = el.dataset.volume
  if (el.id === 'debug-mode') {
    changeSetting('debug', el.checked)
    show('debug')
    dialog.querySelector('#debug-mode').focus({ preventScroll: true })
    return
  }
  if (id) {
    changeSetting(id, +el.value)
    el.nextElementSibling.textContent = el.value + '%'
  } else if (el.id === 'mute-all') {
    changeSetting('enabled', !el.checked)
    reflectSound()
  } else if (el.id === 'hybrid') {
    changeSetting('hybrid', el.checked)
    world.style()
  } else if (el.id === 'edge-scroll') {
    changeSetting('edgeScroll', el.checked)
    $('#edge-speed').disabled = !el.checked
    return
  } else if (el.id === 'edge-speed') {
    changeSetting('edgeSpeed', +el.value)
    el.nextElementSibling.textContent = el.value + '%'
    return
  } else if (el.id === 'show-fps') {
    changeSetting('fps', el.checked)
    update()
  } else if (el.id === 'gentle') changeSetting('gentle', el.checked)
  else return
  volume()
}
dialog.onsubmit = (e) => {
  e.preventDefault()
  const data = new FormData(e.target)
  const options = {
    region: +data.get('region'),
    mode: +data.get('mode'),
    difficulty: +data.get('difficulty'),
    fog: data.has('fog'),
  }
  restart({ seed: +data.get('seed'), options })
}
dialog.onclick = (e) => {
  const btn = e.target.closest('button')
  if (!btn) {
    if (e.target === dialog && modal !== 'end') show('')
    return
  }
  const d = btn.dataset,
    opt = d.option
  if (modal === 'batteries') {
    if (d.inspect !== undefined) {
      const list = btn.closest('.battery').querySelector('.gun-sites')
      list.hidden = !list.hidden
      btn.setAttribute('aria-expanded', String(!list.hidden))
      btn.textContent = list.hidden ? 'Inspect' : 'Hide'
      return
    }
    if (d.gun !== undefined) {
      const id = Number(d.gun)
      const x = g.bf[id * 7 + 1],
        z = g.bf[id * 7 + 2]
      choose(0, id)
      show('')
      world.focus((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
      world.mark(x, z)
      return
    }
  }
  if (modal === 'repairs') {
    if (d.locate !== undefined) {
      const { x, z } = site(g, +d.locate)
      choose()
      show('')
      world.focus((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
      world.mark(x, z)
      return
    }
    if (d.rebuild !== undefined || d.forget !== undefined || d.line !== undefined || opt === 'fix') {
      const p = +(d.rebuild ?? d.forget ?? 0)
      const k = g.ruins[p] & 63
      const [cmd, x, z, label] =
        opt === 'fix'
          ? [34, 1, 0, 'Repairs complete']
          : d.line !== undefined
            ? [84, 1, 0, 'Barriers rebuilt']
            : d.forget !== undefined
              ? [83, p, 0, 'Plan dismissed']
              : [82, p, +d.level, names[k] + ' rebuilt']
      const code = g.call(cmd, x, z)
      if (code) return show('repairs', reason(g, code, k))
      world.refresh()
      sound(cmd === 83 ? 'click' : 'build')
      if (g.s[R.ruins] || g.call(34, 0)) {
        update()
        show('repairs', label)
      } else {
        show('')
        notice(label)
      }
      return
    }
  }
  if (d.quality || btn.hasAttribute('data-defaults')) {
    changeSetting(d.quality ? 'quality' : 'reset', d.quality)
    world.style()
    reflectSound()
    volume()
    world.tune(fps, paused)
    show('options')
    return
  }
  if (d.place) {
    show('')
    if (tool !== +d.place) selectTool(+d.place)
    return
  }
  if (d.tech || d.buy || d.sell || d.recipe) {
    const amount = e.shiftKey ? 5 : 1
    const cmd = d.tech ? 30 : d.recipe ? 32 : 31
    const id = +(d.tech ?? d.recipe ?? d.buy ?? d.sell)
    const queued = cmd === 30 && Array.from(g.queue).some((n, j) => j % 4 !== 3 && n === id)
    const code = g.call(cmd, id, d.sell ? -amount : amount)
    const message =
      code === 16
        ? 'Complete ' + research[g.projects[id][3]][0] + ' first'
        : code
          ? errors[code]
          : cmd === 30
            ? queued
              ? 'Project canceled'
              : 'Queued · Close to resume research'
            : cmd === 31
              ? 'Trade complete'
              : 'Armory updated'
    sound(code ? 'click' : 'build')
    update()
    show(modal, message)
    return
  }
  if (d.arm) {
    const k = +d.arm
    const code = k >= 2 ? g.call(55, k - 2) : 0
    if (code === 16) {
      show('research')
      return
    }
    if (code === 26) {
      show('')
      selectTool(16)
      return
    }
    if (paused) {
      dialog.querySelector('.response').textContent = errors[43]
      return
    }
    if (code || g.s[tools[k][5]]) {
      show('armory', errors[code] || 'Support recharging')
      return
    }
    show('')
    if (tool !== k + SUPPORT) selectTool(k + SUPPORT)
    return
  }
  if (d.scenario) return takeCommand(scenarios.find((m) => m.id === d.scenario))
  if (modal === 'debug' && prefs.debug && history) {
    if (opt === 'mark' && !g.s[13]) {
      history.mark()
      show('debug', 'Checkpoint set for this run')
      return
    }
    if (['wave', 'marker', 'undo'].includes(opt)) {
      if (history.rewind(opt)) {
        resetView(true, true)
        if (!g.s[13])
          notice(
            (opt === 'wave'
              ? 'Night ' + g.s[8] + ' restored'
              : opt === 'marker'
                ? 'Checkpoint restored'
                : 'Rewind undone') + ' · Paused',
            false,
            true,
          )
      }
      return
    }
  }
  if (opt === 'return' && previousColony) return restart(previousColony)
  if (opt === 'retry' && mission) return takeCommand(mission)
  if (opt === 'save') {
    show('')
    if (save()) notice('Colony saved locally')
  } else if (opt === 'load') loadLast()
  else if (opt === 'new') restart()
  else if (opt === 'retry')
    restart({
      seed: g.seed,
      options: { region: g.s[R.region], mode: g.s[R.mode], difficulty: g.s[R.difficulty], fog: !!g.s[R.fog] },
    })
  else if (opt === 'export') {
    download(serialize(g), g.seed, g.s[8])
  } else if (opt === 'import') $('#import').click()
  else if (opt === 'close') show('')
  else if (opt) show(opt)
}
$('#import').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  if (file.size > 4e6) {
    show('menu', 'Colony file too large')
    return
  }
  try {
    restart({ json: (await file.text()) || 'invalid' })
  } catch {
    show('menu', 'Unable to read this file')
  }
}

window.onkeydown = (e) => {
  const k = e.key.toLowerCase()
  if (e.target?.id === 'priority' && k !== 'escape') return
  if (
    k === 'f8' &&
    !stress &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    (!modal || ['menu', 'end', 'debug'].includes(modal))
  ) {
    e.preventDefault()
    if (!e.repeat) show(modal === 'debug' ? '' : 'debug')
    return
  }
  if (modal) {
    if (k === 'escape' && modal !== 'end') {
      e.preventDefault()
      show('')
    }
    return
  }
  if (!e.ctrlKey && !e.altKey && !e.metaKey && Object.hasOwn(viewKeys, k)) {
    e.preventDefault()
    edges.stop()
    if (!e.repeat) adjustView(viewKeys[k])
    return
  }
  if (cinema && k === 'escape') return film(false)
  if (cinema && !['w', 'a', 's', 'd', ' ', 'home'].includes(k)) return
  if ((e.ctrlKey || e.altKey) && /^[1-4]$/.test(k)) {
    e.preventDefault()
    if (!e.repeat) group(+k, e.ctrlKey)
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (k === ' ' || k === 'f3') e.preventDefault()
  if (e.repeat) return
  // A jump should stay put even if the mouse is still against the edge.
  if (k === 'home' || k === 'escape' || (k === 'l' && squad) || (k === 'f' && g.rescue[0])) edges.stop()
  if (k === 'a' && e.shiftKey && squad) {
    e.preventDefault()
    return context.querySelector('[data-advance]')?.click()
  }
  keys.add(k)
  if (k === 'escape') {
    if (drag?.box) return clearDrag()
    if (routePending) {
      routePending = false
      refreshContext()
    } else if (tool || selected >= 0 || squad) choose()
    else show('menu')
  }
  if (k === ' ') setPause(!paused)
  if (/^[1-9]$/.test(k)) buttons[+k - 1]?.click()
  if (k === 'r') $('#rally').click()
  if (k === 'l' && squad) context.querySelector('[data-find]')?.click()
  if (k === 'p' && squad) context.querySelector('[data-patrol]')?.click()
  for (const [id, , key] of tools)
    if (key.toLowerCase() === k) {
      if (paused) notice(errors[43], true, true)
      else $('#' + id).click()
    }
  if (k === 'o' && !stress) show('scenarios')
  const screen = { y: 'supplies', k: 'catalog', h: 'guide', i: 'armory', m: 'market', t: 'research' }[k]
  if (screen) show(screen)
  if (k === 'b') $('#clearland').click()
  if (k === 'f' && g.rescue[0]) $('#locate').click()
  if (k === 'n') $('#noise').click()
  if (k === 'u') $('#cover').click()
  if (k === 'j') $('#repairAll').click()
  if (k === 'home') world.focus()
  if (k === 'f3') {
    $('#performance').hidden = !$('#performance').hidden
    update()
  }
}
window.onkeyup = (e) => keys.delete(e.key.toLowerCase())
window.onblur = () => {
  edges.stop()
  keys.clear()
  clearDrag()
}
document.onvisibilitychange = () => {
  edges.stop()
  frames = 0
  sampleStart = performance.now()
  if (document.hidden && !g.s[13]) {
    setPause(true)
    if (g.s[15] && !stress) save()
  }
}

function report(x, z, k, destroyed, turned) {
  const u = (x - z) * Math.SQRT1_2,
    v = (x + z) * Math.SQRT1_2
  const side = Math.abs(u) > Math.abs(v) ? (u > 0 ? 'East' : 'West') : v > 0 ? 'South' : 'North'
  const now = g.s[15]
  const prev = alerts.get(side)
  if (!destroyed && prev?.destroyed && prev.until > now) return
  alerts.set(side, {
    side,
    u,
    v,
    destroyed,
    until: now + (destroyed ? 180 : 98),
    detail: names[k] + (destroyed ? ' lost' : ' under attack') + (turned ? ' · ' + turned + ' turned' : ''),
  })
}
function displayAlerts() {
  for (const [key, entry] of alerts) if (entry.until < g.s[15]) alerts.delete(key)
  const html = [...alerts.values()]
    .map(
      (a) =>
        `<button class="${a.destroyed ? 'lost' : 'hit'}" data-alert="${a.side}"><strong>${a.side} · ${a.detail}</strong><span>↗</span></button>`,
    )
    .join('')
  if ($('#alerts').innerHTML !== html) $('#alerts').innerHTML = html
}
$('#alerts').onclick = (e) => {
  const a = alerts.get(e.target.closest('button')?.dataset.alert)
  if (a) world.focus(a.u, a.v)
}
function eventSounds() {
  for (let j = 0; j < g.s[19] * 5; j += 5) {
    const kind = g.fx[j + 4],
      x = g.fxf[j],
      z = g.fxf[j + 1]
    const a = g.fxf[j + 2],
      b = g.fxf[j + 3]
    if (kind === 5 || kind === 6) {
      const [pixel] = world.project(x, z)
      sound(kind === 5 ? 'launch' : 'impact', (pixel * 2) / innerWidth - 1)
    } else if (kind === 3 || kind === 22) {
      report(x, z, a, kind === 3, kind === 3 ? b : 0)
      if (kind === 3) {
        if (!g.s[9] && a !== 19 && a !== 20) dispatch('breach')
        world.refresh()
        sound('blast')
      }
    } else if (kind === 7) {
      notice('Research complete · ' + research[a][0])
      sound('build')
    } else if (kind === 8) {
      notice(loot[a] + ' recovered' + (b === 2 ? ' · Double haul' : ''))
      sound('build')
    } else if (kind === 27) {
      dispatch('rescue')
    } else if (kind === 28) {
      notice('Escort ready · Guide both survivors home')
    } else if (kind === 29) {
      dispatch('home')
      notice('Rescue complete · +2 workers · +2 gold per cycle')
    } else if (kind === 30) {
      notice('Escort lost · Send another unit to the signal')
    } else if (kind === 25) {
      world.refresh()
      mini.reset()
      sound('build')
      notice(`Land cleared · +${a} timber · +${b} stone`)
    } else if (kind === 23) sound(a >= 2 ? 'rotor' : 'launch', (world.project(x, z)[0] * 2) / innerWidth - 1)
    else if (kind === 9 || kind === 10 || kind === 15)
      sound(kind === 9 ? 'arc' : 'burst', (world.project(x, z)[0] * 2) / innerWidth - 1)
    else if (kind === 12) sound('flame')
    else if (kind === 21) sound('hiss')
    else if (kind === 2 && a > 4) sound('blast')
    else if ([1, 11, 13, 16, 18, 31].includes(kind)) sound('tower')
    else if ([0, 4, 14].includes(kind)) sound('shot')
  }
}
let graphicsLost = false
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  graphicsLost = true
  setPause(true)
  if (g.s[15] && !g.s[13] && !stress) save()
  if (!g.s[13]) show('menu', 'Graphics interrupted · Game paused. You can export this colony.')
})
canvas.addEventListener('webglcontextrestored', () => {
  world.renew()
  graphicsLost = false
  if (modal === 'menu') show('menu', 'Graphics restored · Return to the colony when ready.')
})
let lastDraw = 0
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000)
  last = now
  const dx = +keys.has('d') - keys.has('a'),
    dy = +keys.has('s') - keys.has('w')
  if (dx || dy) {
    edges.stop()
    world.pan(dx * dt * panSpeed, dy * dt * panSpeed)
    highlight()
  } else {
    const movement = edges.delta(now, dt, prefs.edgeSpeed)
    if (movement) {
      world.pan(...movement)
      highlight()
    }
  }
  if (!modal && !paused && !graphicsLost) {
    acc += dt * 20 * speed
    const ticks = Math.floor(acc)
    if (ticks > 0) {
      acc -= ticks
      const stocked = g.s[R.ammo] >= 35
      const night = g.s[9] === 0,
        day = g.s[8]
      const start = performance.now()
      if (history) history.advance(ticks, backupWave)
      else g.call(15, ticks)
      costMs = costMs * 0.83 + (0.17 * (performance.now() - start)) / ticks

      eventSounds()
      if (g.s[13]) {
        setPause(true)
        show('end')
      } else if (!night && !g.s[9]) {
        notice('Horde approaching · ' + front[g.s[10]])
        sound('horn')
        dispatch(['east', 'south', 'west', 'north', 'all'][g.s[10]])
      } else if (day !== g.s[8]) {
        notice('Night survived · Day ' + g.s[8])
        save(true)
      }
      if (stocked && g.s[R.ammo] < 35) dispatch('ammo')
      if (tool) highlight()
    }
  }
  // Dialogs obscure the battlefield and pause play. Let the backdrop
  // breathe at a lower rate without delaying input or resuming game time.
  if (!graphicsLost && (!modal || now - lastDraw > 125)) {
    if (drag?.preview && cursor) previewBox()
    world.render(dt, drag?.preview, selected, now * 0.001, paused || modal ? 0 : acc)
    lastDraw = now
    // Count rendered game frames. The idle dialog backdrop runs at 8 Hz.
    if (!modal && !document.hidden) {
      frames++
      if (now - sampleStart >= 750) {
        fps = (frames * 1000) / (now - sampleStart)
        fpsLabel = Math.round(fps) + ' FPS'
        frames = 0
        sampleStart = now
        world.tune(fps, paused)
      }
    }
  }
  if (now - lastHUD > 135) {
    lastHUD = now
    update()
  }
  requestAnimationFrame(frame)
}
setTab(0)
setPause(true)
const requested = scenarios.find((m) => m.id === location.hash.slice(1))
if (requested && !stress) await takeCommand(requested)
if (readSave() && !stress && !mission) {
  const resume = document.createElement('button')
  resume.id = 'continue'
  resume.className = 'panel'
  resume.textContent = 'Load saved colony'
  resume.onclick = () => {
    loadLast()
    resume.remove()
  }
  document.body.append(resume)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target !== resume) resume.remove()
    },
    { once: true },
  )
  document.addEventListener('keydown', () => resume.remove(), { once: true })
}
requestAnimationFrame(frame)
