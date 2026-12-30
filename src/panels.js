import { fireControl } from './fire-control.js'
import { supplies } from './supplies.js'
import { repairs } from './rebuild.js'
import { scenarios } from './scenarios.js'
import { surveyed } from './visibility.js'
import { optionsPanel, prefs } from './preferences.js'
import { supportArt } from './art.js'
import { stat as R, regionNames, modes, difficulties, defaultDifficulty } from './sim.js'
import { names, tools, front, research, faculties, climates, campaigns, resources } from './catalog.js'
import { icon, art, amount } from './hud.js'
import { readSave } from './saves.js'

export const pad = (n) => String(n).padStart(2, '0')
export const time = (seconds) => pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60)
export const weather = ['Clear', 'Dust storm', 'Deep freeze', 'Rain']
export const labels = {
  research: 'Research',
  market: 'Exchange',
  armory: 'Armory',
  intel: 'Field report',
  supplies: 'Supplies & power',
  batteries: 'Fire control',
  guide: 'Field manual',
  catalog: 'Field catalog',
  menu: 'Lastlight',
  options: 'Sound & display',
  setup: 'New colony',
  scenarios: 'Scenarios',
  archive: 'Saved colonies',
  debug: 'Wave rewind',
  confirm: 'Replace colony?',
  end: 'Debrief',
  repairs: 'Repair & rebuild',
}
const button = (id, text, primary = false) =>
  `<button data-option="${id}" class="btn ${primary ? 'primary' : ''}">${text}</button>`
const tag = (g, id) => `<span class="sum">${art[id]}${g.s[id].toLocaleString()}</span>`
const site = (g, k) => g.s[R.sites + k] > 0
const build = (k, code = 'Build') =>
  `<button class="inline" data-place="${k}">${icon('hammer')} ${code} ${names[k]}</button>`
const costText = (g, ids) => `<div class="cost">${ids.map((id) => tag(g, id)).join('')}</div>`

export function objective(g) {
  const s = g.s
  if (s[R.power] < 0) return ['Grid offline', 'Restore power to restart industry', 8]
  if (s[3] < 0) return ['Food shortage', 'Build another farm', 2]
  if (s[4] < 0) return ['Crew shortage', 'Provide more housing', 1]
  if (!s[9])
    return ['Hold the line', front[s[10]] + ' · ' + (s[12] - s[R.beforeWave]).toLocaleString() + ' killed', 0]
  if (s[10] === 4 && s[9] < 300)
    return ['Last stand', 'Cover every front. Use support as the horde closes.', 0]
  if (!site(g, 9)) return ['Refine steel', 'Place a foundry to supply the mills', 9]
  if (!site(g, 10)) return ['Feed the guns', 'Build an ammo mill', 10]
  if (s[R.ammo] < 35) return ['Low ammunition', 'Check the armory and steel supply', -1]
  if (!site(g, 11)) return ['Restore contact', 'Build a signal lab for new support', 11]
  if (!site(g, 15)) return ['Train specialists', 'Build a barracks for field tactics', 15]
  if (!s[R.research] && !s[R.queued]) return ['First research', 'Queue a project at a facility', -2]
  if (g.rescue[0])
    return g.rescue[1]
      ? ['Survivors located', 'Press F and guide the escort home', 0]
      : ['Distress call', 'Press F to find the survivors before dusk', 0]
  if (!s[R.caches] && s[9] > 600) return ['Scout the ruins', 'Send troops to a gold cache marker', 0]
  return ['Defend ' + regionNames[s[R.region]], modes[s[R.mode]] + ' · ' + difficulties[s[R.difficulty]], 0]
}

function projects(g, pictures) {
  const s = g.s
  return `<div class="lead">Three teams work in parallel. Queue up to three projects per team. Pay when work starts. Cancel a paid project for a full refund. Close to resume play.
 ${costText(g, [0, R.steel])}</div>
 ${s[R.power] < 0 ? '<p class="short">Grid offline. Research is suspended.</p>' : ''}
 <div class="research-grid">${faculties
   .map((k, lane) => {
     const off = lane * 4,
       id = g.queue[off],
       lv = s[R.sites + k],
       paid = !!s[R.funded + lane],
       waiting = !lv || s[R.power] < 0 ? 'Paused' : !paid ? 'Awaiting supplies' : ''
     const rate = Math.min(3, lv),
       pct = id ? Math.min(100, (g.queue[off + 3] * 5) / g.projects[id][0]) : 0
     const remaining = id && rate ? Math.ceil((g.projects[id][0] * 20 - g.queue[off + 3]) / 20 / rate) : 0
     return `<div class="lane"><div class="lane-head"><b>${names[k]}</b>${!lv ? build(k) : `<span>${rate}× · ${id ? research[id][0] + ' · ' + (waiting || remaining + 's') : 'Available'}</span>`}</div><div class="meter"><div style="width:${pct}%"></div></div>
   ${research
     .slice(lane * 8 + 1, lane * 8 + 9)
     .map(([name, detail, sprite], n) => {
       const j = lane * 8 + n + 1,
         [secs, gold, steel, prev] = g.projects[j]
       const queue = Array.from(g.queue.slice(off, off + 3)).indexOf(j)
       const req = prev && !g.tech[prev],
         done = g.tech[j]
       const state = done ? 'done' : queue >= 0 ? 'reserved' : req || !lv ? 'locked' : ''
       let phrase = done
         ? 'Learned'
         : queue === 0
           ? (waiting || 'In progress') + ' · Cancel'
           : queue > 0
             ? 'Queued ' + (queue + 1) + ' · Cancel'
             : req
               ? 'Needs ' + research[prev][0]
               : time(Math.ceil(secs / (rate || 1)))
       return `<button data-tech="${j}" class="project ${state}" ${done ? 'disabled' : ''}>
        <img alt="" src="${pictures[sprite]}"><span><strong>${name}</strong><span>${detail}</span></span>
        <div class="price">${!done && (queue !== 0 || !paid) && !req ? `<div class="cost">${amount(g, 0, gold)}${steel ? amount(g, R.steel, steel) : ''}</div>` : ''}<small>${phrase}</small></div>
        </button>`
     })
     .join('')}</div>`
   })
   .join('')}</div>`
}

function market(g) {
  return `<div class="lead">Each order trades one lot. Hold Shift for five lots.${costText(g, [0])}</div>
 ${site(g, 12) ? '' : `<p>The exchange needs Open channel research from the signal lab.</p>${g.tech[1] ? build(12) : button('research', 'Open research')}`}
 <div class="lots">${[1, 2, R.steel, R.fuel, R.ammo]
   .map((id, i) => {
     const [buy, sell, qty] = g.market[i]
     return `<div>${art[id]}<span><strong>${qty} ${resources[id].toLowerCase()}</strong><small>${g.s[id]} / ${g.call(35, id)} stored</small></span>
   <button data-buy="${i}" class="inline" ${site(g, 12) ? '' : 'disabled'}>Buy ${art[0]}${buy}</button>
   <button data-sell="${i}" class="inline" ${site(g, 12) ? '' : 'disabled'}>Sell ${art[0]}${sell}</button>
   </div>`
   })
   .join('')}</div>`
}

function armory(g, world) {
  const s = g.s,
    p = s[R.recipe]
  return `<div class="lead">One cycle every five seconds. Ballistic weapons reload twice as slowly without enough ammunition.${costText(g, [R.steel, R.ammo, R.shells])}</div>
 ${!site(g, 10) ? build(10) : ''}
 <div class="arm-grid"><article><small>Production</small>
 <h3>${['Ammunition', 'Grenades', 'Paused'][p]}</h3>
 <p>${!site(g, 10) ? 'Build an ammo mill to start production.' : s[R.power] < 0 ? 'Grid offline. Restore power to restart the mills.' : p === 0 ? 'Each level turns 2 steel into 45 rounds.' : p === 1 ? 'Each level turns 4 steel into a grenade.' : 'Steel is being held in reserve.'}</p>
 <button class="inline" data-recipe="0">Switch to ${['grenades', 'reserve', 'ammo'][p]}</button></article>
 <article><small>Instant orders</small><h3>Field supplies</h3>
 <button class="inline" data-recipe="1">${art[R.ammo]}60 rounds · 3 steel</button>
 <button class="inline" data-recipe="2">${art[R.shells]}1 grenade · 4 steel</button></article></div>
 <button class="inline manage-guns" data-option="batteries">Manage fixed guns & lights</button>
 <small>Support readiness${s[R.paused] ? ' · Resume to fire' : ''}</small>
 <div class="tools-list">${tools
   .map(([id, name, key, symbol, cmd, index, ticks, detail], i) => {
     const done = s[index] === 0
     const blocked = i >= 2 ? g.call(55, i - 2) : 0
     const status = !done
       ? Math.ceil(s[index] / 20) + 's'
       : blocked === 16
         ? 'Research'
         : blocked === 26
           ? 'Build flight deck'
           : blocked
             ? 'Resupply'
             : s[R.paused]
               ? 'Paused'
               : 'Ready'
     return `<button data-arm="${i}" class="entry" ${s[R.paused] && ![16, 26].includes(blocked) ? 'disabled' : ''}><img src="${world.portrait(supportArt[i])}" alt=""><span><strong>${name} · ${key}</strong><span>${detail}</span></span><b>${status}</b></button>`
   })
   .join('')}</div>`
}

const guide = `<div class="guide">
<article><h3>First daylight</h3><p>Keep the command post alive. Walls block movement. Leave a gate so troops can return. Reinforce the side marked on the minimap and set a second line of guns behind it. Use Space to plan while paused. Resume before aiming or firing support.</p>
<h3>Run the colony</h3><p>Build farms for food, then housing for workers and gold. Shortfalls halve basic income. Place a quarry, foundry and ammo mill to turn stone into bullets. Add turbines before the grid runs low. The resource bar shows net output per five seconds. Click it to inspect supplies and power after dark.</p>
<h3>Expand</h3><p>Build within seven tiles of most structures, or thirteen of a relay. Drag to lay fences, gates, mines or wire. Shift repeats a placement. Use B to clear trees or rubble at the edge of open ground. Click a building to repair, salvage or upgrade it up to level three. By day, J repairs standing buildings and rebuilds lost sites. Amber crosses mark the plans.</p></article>
<article><h3>Into the field</h3><p>R selects everyone. Click a unit or Shift-drag a box to select a squad. Click the ground to move. Right-click to retain control. Groups use Ctrl + 1–4 to assign and Alt + 1–4 to recall. Click an empty group to assign. In a mixed squad click a portrait to select that role or Shift-click to remove it. L centers the squad. Use Advance (Shift + A) then click to fire at will, stopping to fight before resuming the route. Press P then mark a patrol endpoint. The squad returns to its starting positions and repeats until you move or stop it. Use Hold fire to slip past sleepers. N shows noise. Red tiles wake them. U maps fixed gun coverage. Select Locate to jump to a gap.</p>
<h3>Fog of war</h3><p>Enable it in New colony. Explore with scouts, lookouts, watchtowers or powered relays. Dashed green rings show sight. Gold rings show weapon reach.</p>
<h3>Ruin caches</h3><p>Send troops to gold markers for resources. Scouts recover double and use silent bolts. On rescue days, F finds the call. Hold the signal for four seconds, then guide the pair to the command post before dusk. The fallen return as infected if a residence is breached. A powered infirmary cuts those losses.</p>
<h3>Know the infected</h3><p>Runners in orange rush the perimeter. Brutes absorb bullets and hit harder. Green carriers spit acid from behind the pack. Sharpshooters focus on high-health targets. Select a gun to set targeting. Use Fire control in the armory or coverage map to issue an order by weapon type. Awake only spares sleepers. Crowds aims at dense groups.</p></article>
<article><h3>Command keys</h3>
${[['Space', 'Pause or resume'], ['1–9', 'Build from the open tab'], ['WASD', 'Pan · drag the map'], ['Wheel', 'Zoom or pinch · Home centers'], ['Alt + drag', 'Turn or tilt the 3D view'], ['[ / ]', 'Rotate · comma and period tilt'], ['0', 'Reset camera angle and zoom'], ['F3', 'Performance details'], ['F8', 'Debug mode · Wave rewind'], ['F4', 'Hide controls · Tap map to return'], ['Esc', 'Cancel or open menu'], ['O', 'Play a scenario'], ['T / I / M', 'Research, armory, trade'], ['B / N', 'Clear land, show noise'], ['U', 'Gun coverage'], ['J', 'Repair and rebuild'], ['Y', 'Supplies and power'], ['K', 'Field catalog'], ['F3', 'Performance'], ['H', 'Manual'], ...tools.map((t) => [t[2], t[1]])].map(([a, b]) => `<div class="pair"><kbd>${a}</kbd>${b}</div>`).join('')}
<p>Click the radar to jump. Click an alert to inspect an attack. F8 lets you set a checkpoint during play or retry the last wave after a defeat.</p></article></div>`

function situations() {
  return `<p class="briefing">Take over a Keeper colony. Each scenario starts paused and leaves your autosave alone. Use Saved colonies or export a file to keep your progress.</p>
  <div class="situations">${scenarios
    .map(
      (m) => `<button class="situation" data-scenario="${m.id}">
    <div class="landscape scene${m.region}"></div>
    <span class="location">${regionNames[m.region]} · ${m.phase}${m.fog ? ' · Fog of war' : ''}</span>
    <strong>${m.name} ${icon('arrow-right')}</strong><span class="summary">${m.summary}</span>
  </button>`,
    )
    .join('')}</div>`
}

function setup(g) {
  const s = g.s
  return `<div class="lead">Deploying a new colony replaces the active local save. <button type="button" class="inline" data-option="scenarios">Play a scenario  ·  O</button></div>
 <form id="scenario">
 <div class="biomes">${regionNames.map((name, i) => `<label><input type="radio" name="region" value="${i}" ${s[R.region] === i ? 'checked' : ''}><div class="landscape scene${i}"></div><strong>${name}</strong><span>${climates[i]}</span></label>`).join('')}</div>
 <div class="modes">${modes.map((name, i) => `<label><input type="radio" name="mode" value="${i}" ${s[R.mode] === i ? 'checked' : ''}><strong>${name}</strong><span>${campaigns[i]}</span></label>`).join('')}</div>
 <label class="fog-choice"><input type="checkbox" name="fog" ${s[R.fog] ? 'checked' : ''}><strong>Fog of war</strong><span>Scout to find caches. Infected disappear from view when your patrols leave.</span></label>
 <div class="settings"><label>Difficulty<select name="difficulty">${difficulties.map((n, i) => `<option value="${i}" ${defaultDifficulty === i ? 'selected' : ''}>${n} · ${[60, 100, 120][i]}% swarm</option>`).join('')}</select></label>
 <label>Map seed<input name="seed" type="number" value="${Math.floor(Math.random() * 100000000) + 1}" required min="0" max="999999999" step="1"></label>
 <button class="btn primary" type="submit">Deploy colony ${icon('arrow-right')}</button></div></form>`
}

function intel(g) {
  const s = g.s,
    day = s[8],
    mode = s[R.mode],
    r = s[R.region],
    [title, tip, action] = objective(g)
  return `<div class="lead">${regionNames[r]} · ${modes[mode]} · ${difficulties[s[R.difficulty]]} · Seed ${g.seed}</div>
 ${s[R.fog] ? `<article><small>Fog of war</small><h3>${surveyed(g)} charted · ${s[R.charted].toLocaleString()} tiles</h3><p>Only observers can spot infected. Charted land stays on the map. You can fire support on charted ground. Construction and clearing require current sight. Use a scout, powered relay or floodlight to extend it.</p>${build(34, 'Recruit')}</article>` : ''}
 <article><small>Priority</small><h3>${title}</h3><p>${tip}</p>${action > 0 ? build(action) : action < 0 ? button(action === -1 ? 'armory' : 'research', 'Open orders') : ''}</article>
 <article><small>Day ${day} · ${weather[s[R.weather]]}</small><h3>${front[s[10]]} · ${s[R.wave].toLocaleString()} expected attackers</h3>
 <p>${climates[r]} ${campaigns[mode]}</p>
 <p>${s[R.residents]} residents · ${s[18]} troops · ${s[R.caches]} caches recovered · ${s[R.cleared]} tiles cleared · ${s[R.roused]} awakened by noise · ${s[R.research]} projects complete</p></article>
 <article><small>Rescue network</small><h3>${2 * g.rescue[3]} people escorted home</h3>
 <p>${g.rescue[0] ? 'Locate today’s call with F. Select troops, send them to the signal, and hold for four seconds. Noise can attract infected. Guide the escort within four tiles of the command post before dusk.' : 'On even days before the finale, watch for a green signal outside the perimeter. The survivors bring their own supplies. Each pair adds two workers and two gold per cycle.'}</p></article>
 <article><small>Power balance</small><h3>${s[R.power]} spare · ${s[R.gridSize]} generated</h3><p>Solar shuts off at dusk. A deficit suspends research, foundries, pumps, ammo mills, arc spires and floods. Diesel plants consume up to one fuel per level each cycle.</p>${button('supplies', 'Review supplies & power')}</article>`
}
function debugPanel(g, history, mission) {
  const { wave, marker, canUndo } = history
  const ended = !!g.s[13]
  const label = wave?.daylight ? 'Replay night ' + wave.day : 'Return to loaded battle'
  const detail = wave?.daylight
    ? front[wave.side] + ' · ' + wave.size.toLocaleString() + ' incoming · Just before dusk'
    : 'Night ' + wave?.day + ' · This run began mid-wave'
  const checkpoint = marker
    ? (marker.daylight ? 'Day ' : 'Night ') + marker.day + ' · ' + time(marker.elapsed) + ' elapsed'
    : 'No checkpoint set'
  const toggle = `<div class="tuning">
      <label><input type="checkbox" id="debug-mode" ${prefs.debug ? 'checked' : ''}> Enable debug mode</label>
      <p>The last wave stays in this tab, even after defeat. Press F8 to return here. Restoring a position pauses the game at 1× speed.</p>
    </div>`
  const controls = prefs.debug
    ? `<div class="rewind">
    <article><small>Last wave</small>
      ${wave ? `<p>${detail}</p>${button('wave', label, true)}` : '<p>Your first wave will be ready to replay at dusk.</p>'}
    </article>
    <article><small>Manual checkpoint</small><p>${checkpoint}</p>
      ${!ended ? button('mark', marker ? 'Replace checkpoint' : 'Set checkpoint here') : ''}
      ${marker ? button('marker', 'Restore checkpoint') : ''}
    </article>
    ${canUndo ? button('undo', 'Undo last rewind') : ''}
    </div>`
    : ''
  return (
    toggle +
    controls +
    `<p>${
      mission
        ? 'Scenario checkpoints stay in this tab. Your campaign saves are safe.'
        : 'With debug enabled, each dusk updates Saved colonies → Last wave.'
    }
    Manual checkpoints and undo are available for this run only.</p>` +
    `<div class="pair">${button('archive', 'Saved colonies')}${button(ended ? 'end' : 'close', ended ? 'Back to results' : 'Return to colony')}</div>`
  )
}

export function panel(mode, g, world, stress, mission, canReturn, history) {
  const s = g.s,
    end = mode === 'end',
    canLoad = !!readSave()
  const debug = stress ? '' : button('debug', prefs.debug ? 'Wave rewind · F8' : 'Debug mode · F8')
  let title = labels[mode],
    content = ''
  if (mode === 'catalog') content = '<div id="library"></div>'
  else if (mode === 'research') content = projects(g, world.pictures)
  else if (mode === 'armory') content = armory(g, world)
  else if (mode === 'market') content = market(g)
  else if (mode === 'setup') content = setup(g)
  else if (mode === 'scenarios') content = situations()
  else if (mode === 'archive')
    content =
      `<p>Latest dawn updates after each campaign night. ${prefs.debug ? 'Last wave saves the moment before each campaign attack. ' : ''}Manual slots stay here when you start a new colony. Loading a save opens it as your active campaign.</p><div id="saved-slots">Opening local saves…</div>` +
      (s[13] ? button('end', 'Return to results') : button('menu', 'Back to menu'))
  else if (mode === 'debug') content = debugPanel(g, history, mission)
  else if (mode === 'options') content = optionsPanel(world.view)
  else if (mode === 'guide') content = guide + button('catalog', 'Browse the field catalog  ·  K', true)
  else if (mode === 'intel') content = intel(g)
  else if (mode === 'supplies') content = supplies(g)
  else if (mode === 'batteries') content = fireControl(g)
  else if (mode === 'repairs') content = repairs(g)
  else if (mode === 'confirm')
    content =
      '<p>Starting a new colony replaces the current local save. You can export a copy from the menu first.</p>' +
      button('new', 'Start new colony') +
      button('menu', 'Cancel', true)
  else if (end) {
    title = s[13] > 0 ? 'Signal received' : 'Last transmission'
    content =
      `<p>${s[13] > 0 ? 'Dawn breaks. Your outpost held through all ' + s[R.nights] + ' nights.' : 'The command post fell on day ' + s[8] + '.'}</p><div class="results">
    ${[
      [s[12], 'Infected killed'],
      [s[R.breaches], 'Structures lost'],
      [s[R.losses], 'Troops lost'],
      [s[R.research], 'Projects'],
      [s[R.spent], 'Rounds fired'],
      [s[R.caches], 'Caches'],
      [2 * g.rescue[3], 'Escorted home'],
      [s[R.residents], 'Residents'],
      [s[R.roused], 'Woken by noise'],
    ]
      .map(([n, label]) => `<div><strong>${n.toLocaleString()}</strong><small>${label}</small></div>`)
      .join('')}</div>
   <p>${regionNames[s[R.region]]} · Seed ${g.seed} · ${difficulties[s[R.difficulty]]}</p>` +
      (!stress ? `<div class="pair">${debug}${button('archive', 'Saved colonies')}</div>` : '') +
      (canLoad && !stress ? button('load', 'Load last save') : '') +
      (canReturn ? button('return', 'Back to campaign') : '') +
      button('retry', mission ? 'Replay scenario' : 'Replay this map') +
      button('setup', 'Choose new run', true)
  } else
    content =
      `<p>${regionNames[s[R.region]]} · ${modes[s[R.mode]]} · ${difficulties[s[R.difficulty]]} · Day ${s[8]} · Seed ${g.seed}</p>` +
      (mission ? `<p class="exercise">${mission.name} · Scenario · Autosave off</p>` : '') +
      button('close', 'Return to colony', true) +
      (canReturn ? button('return', 'Back to campaign') : '') +
      `<div class="pair">${button('options', 'Sound & display')}${debug}</div>` +
      `<div class="pair">${button('guide', 'Field manual')}${button('catalog', 'Field catalog')}</div>` +
      button('intel', 'Field report') +
      (!stress
        ? button('archive', 'Saved colonies') +
          `<div class="pair">${mission ? '' : button('save', 'Save colony')}${canLoad ? button('load', 'Load last save') : ''}</div>` +
          `<div class="pair">${button('export', 'Export save')}${button('import', 'Import save')}</div>`
        : '') +
      (!stress
        ? `<div class="pair">${button('setup', 'Map & rules')}${button('scenarios', 'Scenarios · O')}</div>`
        : button('setup', 'Choose map & rules')) +
      button('confirm', 'New colony')
  return `<div class="heading"><h2>${title}</h2>${end ? '' : `<button data-option="close" aria-label="Close">${icon('x')}</button>`}</div>${content}<div class="response" role="status"></div>`
}
