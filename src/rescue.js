import { stat as R, tile } from './sim.js'
import { civilianTile } from './activity.js'
import { aspects, shadow } from './art.js'

export function locationOf(g) {
  const [beacon, leader] = g.rescue
  if (leader) return [g.uf[(leader - 1) * 6], g.uf[(leader - 1) * 6 + 1]]
  return [((beacon - 1) % 59) - 29, Math.floor((beacon - 1) / 59) - 29]
}
export function rescueControls(g, world, { choose, action, notice }) {
  const el = document.getElementById('distress'),
    find = el.querySelector('#locate'),
    assign = el.querySelector('#assign'),
    note = el.querySelector('small')
  function update() {
    const [beacon, leader, ticks] = g.rescue
    el.hidden = !beacon
    if (!beacon) return
    const n = g.s[R.chosen]
    const label = leader ? 'Escort underway' : 'Distress call'
    const detail = leader
      ? 'Reach the post before dusk'
      : ticks
        ? 'Hold ' + Math.ceil((g.contact - ticks) / 20) + 's · Stay close'
        : 'Hold ' + g.contact / 20 + 's · Rescue two'
    const command = leader
      ? 'Guide home'
      : !g.s[18]
        ? 'Recruit troops'
        : n
          ? 'Send ' + n + ' to signal'
          : 'Select all troops'
    const title = find.querySelector('span')
    if (title.textContent !== label) title.textContent = label
    if (note.textContent !== detail) note.textContent = detail
    if (assign.textContent !== command) assign.textContent = command
    assign.disabled = !g.s[18]
  }
  find.onclick = () => {
    const [x, z] = locationOf(g)
    world.focus((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
    world.mark(x, z)
  }
  assign.onclick = () => {
    const [beacon, leader] = g.rescue
    if (!beacon || !g.s[18]) return
    // Never redirect a different active squad by mistake. Only the escorts
    // or their selected formation should abandon an outstanding patrol.
    if (leader && !g.roster[(leader - 1) * 5 + 2]) {
      g.call(40, leader - 1)
      choose(0, -1, true)
    }
    if (!g.s[R.chosen]) {
      g.call(40, -1)
      choose(0, -1, true)
      return
    }
    const [x, z] = leader ? [0, 0] : locationOf(g)
    if (action(17, x, z)) {
      choose(0, -1, true)
      world.mark(x, z)
      notice(
        leader
          ? 'Return to the command post'
          : 'Squad dispatched · Hold the signal for ' + g.contact / 20 + 's',
      )
    }
  }
  return update
}

// A full-width escort formation can overlap the sides of a gate. Pull the
// pair in near obstacles, including the two corners of a diagonal offset.
function accompany(g, x, z, dx, dz) {
  for (let size = 1; size >= 0.125; size *= 0.5) {
    const a = x + dx * size,
      b = z + dz * size
    if (Math.abs(a) >= 29.5 || Math.abs(b) >= 29.5) continue
    if (civilianTile(g, tile(a, b)) && civilianTile(g, tile(x, b)) && civilianTile(g, tile(a, z)))
      return [a, b]
  }
  return [x, z]
}

// The pair stays close to the same escort while moving. The progress ring,
// smoke, home marker and radar all use the simulation's current coordinates.
export function drawRescue(g, gpu, c, scale, project, ellipse, flash, tick, gentle, cinema = false) {
  if (!g.rescue[0]) return
  const [x, z] = locationOf(g),
    [a, b] = project(x, z)
  const leader = g.rescue[1] - 1
  const returning = leader >= 0
  const phase = gentle ? 0 : (tick % 37) / 37
  const r = scale * 1.8
  if (!cinema && returning) {
    const [hx, hy] = project(0, 0)
    ellipse(c, hx, hy, scale * g.extract, '#81efd5bc', true)
    c.save()
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(hx, hy)
    c.strokeStyle = '#79e6cf85'
    c.lineWidth = 1.45
    c.setLineDash([6, 8])
    c.lineDashOffset = -tick * 0.84
    c.stroke()
    c.restore()
  }
  const moving = returning && g.roster[leader * 5 + 3]
  const right = returning ? (x < z ? 1 : -1) : 1
  for (let i = 0; i < 2; i++) {
    const cell = moving ? 138 + [0, 1, 2, 1][Math.floor(tick * 0.5 + i) & 3] : 139
    const side = (i - 0.5) * 0.5,
      trail = right * (returning ? 0.45 : 0.15)
    const [wx, wz] = accompany(g, x, z, side - trail, side + trail)
    const [sx, sy] = project(wx, wz)
    const h = scale * 0.78
    const depth = project.depth(wx, wz)
    gpu.draw(shadow, sx, sy, scale * 0.48, scale * 0.22, depth)
    gpu.draw(cell, sx, sy - h * 0.48, right * h * aspects[cell], h, depth + 0.05, 1.57)
  }
  if (cinema) return
  if (!returning) {
    ellipse(c, a, b, r, '#56eac019')
    ellipse(c, a, b, r, '#6fefd187', true)
    c.save()
    c.translate(a, b)
    c.scale(1, project.pitch)
    c.strokeStyle = '#a2ffda'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, r, -Math.PI / 2, Math.PI * ((2 * g.rescue[2]) / g.contact - 0.5))
    c.stroke()
    c.restore()
    const ox = a + scale * 0.36
    flash(ox, b, scale * 0.68, '#46ffbdac')
    c.save()
    for (let i = 0; i < 6; i++) {
      const f = (i / 6 + phase) % 1
      c.globalAlpha = (1 - f) * 0.52
      flash(ox + f * f * scale * 0.58, b - scale * f * 2.5, scale * (0.16 + f * 0.67), '#62ffb66f')
    }
    c.restore()
  }
  const y = b - scale * 1.38 - 4
  c.save()
  c.translate(a, y)
  c.fillStyle = '#061812ed'
  c.strokeStyle = '#79f6c9'
  c.lineWidth = 1.5
  c.beginPath()
  c.roundRect(-13, -13, 26, 21, 4)
  c.fill()
  c.stroke()
  c.fillStyle = '#97f5cc'
  c.fillRect(-1.5, -9, 3, 13)
  c.fillRect(-6.5, -4, 13, 3)
  c.restore()
}
