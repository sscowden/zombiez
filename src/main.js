import { radar } from './radar'
import { ambience, enable, sound, toggle } from './sound'
import './style.css'
import { createGame, tile } from './sim.js'
import { makeWorld } from './world.js'
import { initHUD, paint, $, icon, names, desc, resources, errors, cost } from './hud.js'
const bytes = await fetch(globalThis.lastlightAssets?.['/lastlight.wasm'] ?? '/lastlight.wasm')
if (!bytes.ok) throw Error('Could not load the Blood simulation')
const g = await createGame(await bytes.arrayBuffer())
const canvas = $('#game')
const world = await makeWorld(canvas, g)
initHUD(g, world)
$('#boot').remove()

const mini = radar($('#radar'), world, g),
  keys = new Set()
const controls = [...document.querySelectorAll('[data-kind]')]
const speeds = [...document.querySelectorAll('[data-speed]')]
const res = [...document.querySelectorAll('.resource')]
const tip = $('#tooltip'),
  dialog = $('#dialog'),
  context = $('#context')
let paused = true,
  speed = 1,
  tool = 0,
  squad = false,
  selected = -1,
  modal = '',
  timer,
  drag = null
let cursor = null,
  acc = 0,
  last = performance.now(),
  lastHUD = 0,
  fps = 60,
  costMs = 0,
  frames = 0,
  sampleStart = last
const query = new URLSearchParams(location.search)
const stress = Math.max(0, Number(query.get('swarm')) || 0)
if (stress > 0) {
  g.call(13, Math.max(0, Math.min(24000, stress) - g.s[16]), 4)
  $('#performance').hidden = false
  world.zoomBy(0.45)
}
const directions = ['East', 'South', 'West', 'North', 'All sides']
const pad = (n) => String(n).padStart(2, '0')
function notice(text) {
  clearTimeout(timer)
  $('#notice').textContent = text
  $('#notice').hidden = false
  timer = setTimeout(() => ($('#notice').hidden = true), 2400)
}
function info(name, description, extra = '') {
  return '<b>' + name + '</b>' + description + (extra ? '<div class="cost">' + extra + '</div>' : '')
}
function tooltip(el, html, below = false) {
  const r = el.getBoundingClientRect()
  tip.innerHTML = html
  tip.hidden = false
  tip.style.left =
    Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'
  tip.style.top = (below ? r.bottom + 18 : r.top - tip.offsetHeight - 12) + 'px'
}
function bindTip(el, fn, below = false) {
  el.onpointerenter = (e) => {
    if (e.pointerType !== 'touch') tooltip(el, fn(), below)
  }
  el.onpointerleave = () => (tip.hidden = true)
}
function choose(k = 0, id = -1, rally = false) {
  tool = k
  selected = id
  squad = rally
  tip.hidden = true
  canvas.style.cursor = tool || squad ? 'crosshair' : 'grab'
  controls.forEach((b, i) => b.classList.toggle('active', tool === i + 1))
  $('#strike').classList.toggle('active', tool === 8)
  $('#mortar').classList.toggle('active', tool === 9)
  $('#rally').classList.toggle('active', squad)
  update()
  highlight()
}
function setPause(state) {
  paused = state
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
function update() {
  const s = g.s,
    day = s[9] > 0
  ambience(g, world.view, paused || modal)
  res.forEach((el, i) => {
    const val = s[i] + (i < 3 ? '<i>+' + s[5 + i] + '</i>' : '')
    if (el.querySelector('b').innerHTML !== String(val)) el.querySelector('b').innerHTML = val
    el.classList.toggle('short', s[i] < 0)
  })
  if ($('#phase').dataset.day !== String(day)) {
    $('#phase').innerHTML = icon(day ? 'sun' : 'moon')
    $('#phase').dataset.day = day
    paint()
  }
  $('#dayNum').textContent = pad(s[8])
  const mins = 360 + Math.floor((1800 - s[9]) * 0.4)
  $('#clock').textContent = day ? pad(Math.floor(mins / 60)) + ':' + pad(mins % 60) : 'NIGHT'
  $('.meter div').style.width = (day ? s[9] / 18 : 100) + '%'
  $('.meter div').style.background = day ? 'var(--gold)' : 'var(--red)'
  $('#horde').textContent = stress
    ? 'Swarm test'
    : day
      ? 'Next horde · ' + directions[s[10]]
      : 'Infected remaining'
  const sec = Math.ceil(s[9] / 20)
  $('#timer').textContent =
    day && !stress ? pad(Math.floor(sec / 60)) + ':' + pad(sec % 60) : s[16].toLocaleString()
  $('#skip').hidden = paused || !day || !!stress
  $('#rally em').textContent = s[18]
  $('#strike em').textContent = s[14] ? Math.ceil(s[14] / 20) + 's' : ''
  $('#strike').disabled = s[14] > 0
  $('#mortar em').textContent = s[23] ? Math.ceil(s[23] / 20) + 's' : ''
  $('#mortar').disabled = s[23] > 0
  $('#rally').disabled = s[18] === 0
  if (selected >= 0 && g.b[selected * 7 + 3] <= 0) selected = -1
  if (squad && !s[18]) squad = false
  let html = ''
  if (selected >= 0) {
    const j = selected * 7,
      k = g.b[j],
      hp = g.b[j + 3],
      max = g.b[j + 4],
      level = g.b[j + 5]
    html =
      '<strong>' +
      names[k] +
      (k ? ' · Lv ' + level : '') +
      '</strong><span>' +
      hp +
      ' / ' +
      max +
      ' HP</span>'
    if (hp < max) html += '<button data-action="10">Repair · ' + Math.ceil((max - hp) / 12) + ' gold</button>'
    if (k && level < 3) html += '<button data-action="9">Upgrade</button>'
    if (k) html += '<button data-action="11">Salvage</button>'
  } else if (tool) {
    html =
      '<strong>' +
      names[tool] +
      '</strong>' +
      (tool === 9
        ? 'Aim ahead · First impact in 1 second'
        : tool === 8
          ? 'Target a cluster of infected'
          : tool === 5
            ? 'Drag to build a wall'
            : 'Click to place · Shift to repeat')
  } else if (squad) html = '<strong>' + s[18] + ' rangers</strong> Click the map to move your squad'
  context.hidden = !html
  if (html) html += '<button data-close="" aria-label="Deselect">✕</button>'
  if (context.innerHTML !== html) {
    context.innerHTML = html
    const upgrade = context.querySelector('[data-action="9"]')
    if (upgrade)
      bindTip(upgrade, () =>
        info('Upgrade', 'Adds durability and boosts production or firepower.', cost(g, g.b[selected * 7], 3)),
      )
  }
  mini.draw()
  if (!$('#performance').hidden)
    $('#performance').textContent =
      Math.round(fps) +
      ' FPS · Blood WASM · ' +
      costMs.toFixed(2) +
      ' ms/tick · ' +
      s[16].toLocaleString() +
      ' infected'
}
function action(k, x, z) {
  const code = g.call(k, x, z)
  if (code) {
    notice(errors[code] || 'No rangers available')
    return false
  }
  sound(k === 19 ? 'click' : k === 8 ? 'blast' : 'build')
  if (k === 19 && paused) notice('Mortar queued · Resume to fire')
  world.refresh()
  update()
  return true
}
function tileUnder(px, py) {
  const off = tool && tool < 8 ? (g.spec[tool][6] - 1) / 2 : 0
  return world.point(px, py).map((n) => Math.round(n - off))
}
function highlight() {
  if (!cursor || modal) {
    world.hover(0, 0, 0, false, selected)
    return
  }
  const [x, z] = tileUnder(...cursor)
  world.hover(
    tool,
    x,
    z,
    tool >= 8 ? Math.max(Math.abs(x), Math.abs(z)) <= 29 : !tool || !g.call(-tool, x, z),
    selected,
  )
}
function selectAt(px, py, shift) {
  const [x, z] = tileUnder(px, py)
  if (tool) {
    if (action(tool === 9 ? 19 : tool, x, z) && (!shift || tool >= 8)) choose()
  } else if (squad) {
    if (action(17, x, z)) {
      world.mark(x, z)
      choose()
    }
  } else {
    for (let i = 0; i < g.s[18] * 6; i += 6) {
      const [a, b] = world.project(g.uf[i], g.uf[i + 1], 0.4)
      if (Math.hypot(a - px, b - py) < world.view.scale * 0.44) {
        choose(0, -1, true)
        return
      }
    }
    const hit = world.hit(px, py)
    const id = hit >= 0 ? hit : Math.max(Math.abs(x), Math.abs(z)) <= 29 ? g.owner[tile(x, z)] : -1
    choose(0, id)
  }
}
canvas.onpointerdown = (e) => {
  if (modal) return
  if (e.button === 2) {
    if (squad) selectAt(e.clientX, e.clientY)
    else choose()
    return
  }
  canvas.setPointerCapture(e.pointerId)
  const wall = tool === 5 && e.button === 0
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: e.button === 1, wall }
  if (wall) {
    drag.prev = tileUnder(e.clientX, e.clientY)
    action(5, ...drag.prev)
  }
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointermove = (e) => {
  cursor = [e.clientX, e.clientY]
  if (drag && drag.id === e.pointerId) {
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY
    if (Math.hypot(dx, dy) > 4 || drag.moved) {
      drag.moved = true
      if (drag.wall) {
        let [x, z] = drag.prev
        const [a, b] = tileUnder(...cursor)
        while (x !== a || z !== b) {
          if (Math.abs(x - a) > Math.abs(z - b)) x += Math.sign(a - x)
          else z += Math.sign(b - z)
          if (!g.call(-5, x, z)) action(5, x, z)
        }
        drag.prev = [a, b]
      } else world.pan(dx, dy)
      drag.x = e.clientX
      drag.y = e.clientY
    }
  }
  highlight()
}
canvas.onpointerup = (e) => {
  if (!drag || e.pointerId !== drag.id) return
  if (!drag.moved && !drag.wall) selectAt(e.clientX, e.clientY, e.shiftKey)
  drag = null
}
canvas.onpointercancel = () => (drag = null)
canvas.onpointerleave = () => {
  cursor = null
  highlight()
}
canvas.onwheel = (e) => {
  e.preventDefault()
  world.zoomBy(Math.exp(-e.deltaY * 0.0012))
  highlight()
}
window.onresize = () => {
  world.resize()
  highlight()
  mini.draw()
}
window.addEventListener('pointerdown', enable, { once: true })
window.addEventListener('keydown', enable, { once: true })
controls.forEach((btn, i) => {
  const k = i + 1
  btn.onclick = () => {
    sound('click')
    choose(tool === k ? 0 : k)
  }
  bindTip(btn, () => info(names[k], desc[k], cost(g, k)))
})
res.forEach((el, i) =>
  bindTip(
    el,
    () =>
      info(
        resources[i],
        i < 3
          ? 'Your colony gains ' + g.s[5 + i] + ' every 5 seconds.'
          : i === 3
            ? 'Food available after feeding residents and rangers. Farms increase supply.'
            : 'Workers available to operate new buildings. Shelters provide more workers.',
      ),
    true,
  ),
)
context.onclick = (e) => {
  const btn = e.target.closest('button')
  if (!btn) return
  tip.hidden = true
  if (btn.hasAttribute('data-close')) choose()
  else {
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
$('#mortar').onclick = () => choose(tool === 9 ? 0 : 9)
$('#strike').onclick = () => choose(tool === 8 ? 0 : 8)
$('#rally').onclick = () => choose(0, -1, !squad)
bindTip($('#mortar'), () => info('Mortar salvo', desc[9]))
bindTip($('#strike'), () => info('Firestrike', desc[8]))
bindTip($('#rally'), () =>
  info('Squad', 'Select all rangers to order them to a new position. Rangers shoot automatically.'),
)
$('#sound').onclick = () => {
  const on = toggle()
  $('#sound').innerHTML = icon(on ? 'volume-2' : 'volume-x')
  $('#sound').title = on ? 'Mute sound' : 'Enable sound'
  $('#sound').setAttribute('aria-pressed', String(on))
  paint()
  sound('click')
}

const saveKey = 'lastlight:outpost:v1'
function readSave() {
  try {
    return localStorage.getItem(saveKey)
  } catch {
    return null
  }
}
function save() {
  if (stress || g.s[13]) return
  try {
    // Only occupied records are persisted. The omitted flow field is rebuilt on load.
    const asArray = (v) => Array.from(v)
    localStorage.setItem(
      saveKey,
      JSON.stringify(
        [
          g.s,
          g.terrain,
          g.owner,
          g.b.subarray(0, g.s[17] * 7),
          g.u.subarray(0, g.s[18] * 6),
          g.e.subarray(0, g.s[16] * 7),
        ].map(asArray),
      ),
    )
    return true
  } catch {
    notice('Local save unavailable')
    return false
  }
}
function restart(load) {
  if (stress) {
    location.search = ''
    return
  }
  if (load) {
    let data
    try {
      data = JSON.parse(readSave())
      const [stats, terrain, owners, buildings, units, infected] = data
      if (
        stats.length !== 32 ||
        terrain.length !== 3481 ||
        owners.length !== 3481 ||
        buildings.length !== stats[17] * 7 ||
        units.length !== stats[18] * 6 ||
        infected.length !== stats[16] * 7 ||
        stats[16] > 24576 ||
        stats[17] > 1024 ||
        stats[18] > 256 ||
        stats[8] < 1 ||
        stats[8] > 7
      )
        throw Error()
    } catch {
      show('')
      notice('Unable to read saved colony')
      return
    }
    g.reset(data[0][21])
    ;[g.s, g.terrain, g.owner, g.b, g.u, g.e].forEach((v, i) => v.set(data[i]))
    g.s[20] = 1
    g.s[19] = 0
    g.call(18)
  } else {
    g.reset(Math.floor(Math.random() * 100000000) + 1)
    try {
      localStorage.removeItem(saveKey)
    } catch {}
  }
  world.reset()
  mini.reset()
  speed = 1
  choose()
  setPause(true)
  show('')
}
function show(mode) {
  keys.clear()
  tip.hidden = true
  modal = mode
  dialog.hidden = !mode
  if (!mode) return
  const end = mode === 'end'
  const btn = (k, label, primary = false) =>
    '<button class="btn ' + (primary ? 'primary' : '') + '" data-option="' + k + '">' + label + '</button>'
  let html = ''
  if (mode === 'guide')
    html =
      '<h2>Field manual</h2><p>Defend your <b>command post</b> through seven nights. The skull marks the next attack direction. On the final night the infected come from every side.</p><p><b>Build</b> with 1–7 or the toolbar. Place structures within seven tiles of a building or tower. Drag walls to seal a gap. Select buildings to repair, upgrade or salvage.</p><p><b>Growth</b> needs farms for food, shelters for workers and gold, sawmills for timber and quarries for stone. Income arrives every five seconds.</p><p><b>Combat</b> is automatic. Gunfire wakes nearby sleepers. A fallen shelter releases infected. Press R to rally your rangers, then click their destination. Press E to target a three-shell mortar salvo. The first round lands after a second. The others land closer to the command post. Q calls an immediate Firestrike.</p><p>Drag or WASD to pan · Wheel to zoom · Space to pause and plan · Esc to cancel · F3 for performance</p>' +
      btn('close', 'Back to colony', true)
  else if (mode === 'confirm')
    html =
      '<h2>Abandon colony?</h2><p>A new map will replace this colony and its local save.</p>' +
      btn('new', 'Start new colony') +
      btn('menu', 'Cancel', true)
  else if (end)
    html =
      '<h2>' +
      (g.s[13] > 0 ? 'Dawn breaks' : 'Colony lost') +
      '</h2><p>' +
      (g.s[13] > 0
        ? 'You survived all seven nights.'
        : 'The infected overran the command post on day ' + g.s[8] + '.') +
      ' Your defenses killed <b>' +
      g.s[12].toLocaleString() +
      '</b> infected.</p>' +
      btn('new', 'New colony', true)
  else
    html =
      '<h2>Lastlight</h2><p>Day ' +
      g.s[8] +
      ' of 7 · ' +
      g.s[12].toLocaleString() +
      ' infected killed · Map ' +
      g.seed +
      '</p>' +
      btn('close', 'Return to colony', true) +
      btn('guide', 'Field manual') +
      (!stress ? btn('save', 'Save colony') + (readSave() ? btn('load', 'Load last save') : '') : '') +
      btn('confirm', 'New colony')
  dialog.querySelector('section').innerHTML = html
}
$('#menu').onclick = () => show('menu')
$('#guide').onclick = () => show('guide')
dialog.onclick = (e) => {
  const opt = e.target.closest('button')?.dataset.option
  if (opt === 'save') {
    show('')
    if (save()) notice('Colony saved locally')
  } else if (opt === 'new' || opt === 'load') restart(opt === 'load')
  else if (opt === 'close' || (e.target === dialog && modal !== 'end')) show('')
  else if (opt) show(opt)
}
window.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === ' ' || k === 'f3') e.preventDefault()
  if (e.repeat) return
  if (modal) {
    if (k === 'escape' && modal !== 'end') show('')
    return
  }
  keys.add(k)
  if (k === 'escape') {
    if (tool || selected >= 0 || squad) choose()
    else show('menu')
  }
  if (k === ' ') setPause(!paused)
  if (/^[1-7]$/.test(k)) controls[+k - 1].click()
  if (k === 'r') $('#rally').click()
  if (k === 'e') $('#mortar').click()
  if (k === 'q') $('#strike').click()
  if (k === 'h') show('guide')
  if (k === 'home') world.focus()
  if (k === 'f3') $('#performance').hidden = !$('#performance').hidden
}
window.onkeyup = (e) => keys.delete(e.key.toLowerCase())
window.onblur = () => {
  keys.clear()
  drag = null
}
document.onvisibilitychange = () => {
  if (document.hidden && !g.s[13]) {
    setPause(true)
    if (g.s[15] && !stress) save()
  }
}
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000)
  last = now
  frames++
  if (now - sampleStart >= 750) {
    fps = (frames * 1000) / (now - sampleStart)
    frames = 0
    sampleStart = now
  }
  const dx = +keys.has('d') - keys.has('a'),
    dy = +keys.has('s') - keys.has('w')
  if (dx || dy) {
    world.pan(dx * dt * 650, dy * dt * 650)
    highlight()
  }
  if (!modal && !paused) {
    acc += dt * 20 * speed
    const ticks = Math.floor(acc)
    if (ticks > 0) {
      acc -= ticks
      const night = g.s[9] === 0,
        day = g.s[8]
      const start = performance.now()
      g.call(15, ticks)
      costMs = costMs * 0.83 + (0.17 * (performance.now() - start)) / ticks

      for (let j = 0; j < g.s[19] * 5; j += 5) {
        const kind = g.fx[j + 4]
        if (kind === 5 || kind === 6) {
          const [x] = world.project(g.fxf[j], g.fxf[j + 1])
          sound(kind === 5 ? 'launch' : 'impact', (x * 2) / innerWidth - 1)
        }
        if (kind === 0 || kind === 1 || kind === 4) sound(kind === 1 ? 'tower' : 'shot')
        if (kind === 3) {
          world.refresh()
          const x = g.fxf[j],
            z = g.fxf[j + 1]
          const side =
            Math.abs(x - z) > Math.abs(x + z) ? (x > z ? 'East' : 'West') : x + z > 0 ? 'South' : 'North'
          notice(side + ' perimeter breached')
          sound('blast')
        }
      }
      if (g.s[13]) {
        setPause(true)
        show('end')
      } else if (!night && !g.s[9]) {
        notice('Horde approaching · ' + directions[g.s[10]])
        sound('alert')
      } else if (day !== g.s[8]) {
        notice('Night survived · Day ' + g.s[8])
        save()
      }
      if (tool) highlight()
    }
  }
  world.render(dt, squad, selected, now * 0.001, paused || modal ? 0 : acc)
  if (now - lastHUD > 135) {
    lastHUD = now
    update()
  }
  requestAnimationFrame(frame)
}
setPause(true)
if (readSave() && !stress) {
  const resume = document.createElement('button')
  resume.id = 'continue'
  resume.className = 'panel'
  resume.textContent = 'Load saved colony'
  resume.onclick = () => {
    restart(true)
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
