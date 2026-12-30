import { prefs } from './preferences.js'
import { gradient } from './terrain.js'
import { towerSockets, heading, vehicles } from './art.js'
import { tile, stat as R } from './sim.js'

// A feathered shaft of light through mist. Bake the falloff across and along
// the beam once, then project between the lantern and a point on the ground.
function shaft() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(384, 128)
  for (let x = 0; x < 384; x++) {
    const p = x / 384,
      width = 2 + 53 * p
    for (let y = 0; y < 128; y++) {
      const i = (y * 384 + x) * 4
      const d = (y - 63.5) / width
      pixels.data[i] = 237
      pixels.data[i + 1] = 246
      pixels.data[i + 2] = 225
      pixels.data[i + 3] = (50 + 125 * Math.exp(-p * 9)) * Math.exp(-2.7 * d * d) * Math.min(1, (1 - p) * 4)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

const half = Math.SQRT1_2
export function battlefield(g, c, project, ellipse, flash, pitch, sprite) {
  const beam = shaft(),
    // Red channel is blast light. Green is the moving pool from each lamp.
    lighting = new Uint8Array(2 * 59 * 59),
    stains = [],
    scorch = [],
    // Combat notices that carry ids instead of target coordinates must
    // never be interpreted as tracers.
    lifetime = [
      0.16, 0.18, 3.5, 3.5, 0.16, 0.18, 3.5, 0, 0.83, 0.23, 0.15, 0.63, 0.32, 0.16, 0.21, 0.15, 0.48, 0.19,
      0.18, 0, 0.41, 0.46, 0.27, 0, 0.31, 0, 0.74, 0, 0, 0, 0, 0.26,
    ],
    locks = new Map(),
    guns = new Map(),
    muzzles = new Map(),
    aim = new Map()
  let events = [],
    scale = 1
  const { reload, flight, spacing, step, radius } = g.mortar
  function illuminate(x, z, radius, intensity) {
    if (prefs.gentle) return
    const r2 = radius * radius
    for (let i = Math.max(-29, Math.ceil(x - radius)); i <= Math.min(29, x + radius); i++)
      for (let j = Math.max(-29, Math.ceil(z - radius)); j <= Math.min(29, z + radius); j++) {
        const f = 1 - ((x - i) ** 2 + (z - j) ** 2) / r2
        if (f <= 0) continue
        const p = tile(i, j) * 2
        lighting[p] = Math.max(lighting[p], intensity * f * f)
      }
  }
  function begin(size, now) {
    scale = size
    pitch = project.pitch
    muzzles.clear()
    lighting.fill(0)
    for (const [id, a] of guns) if (g.s[15] - a.time > 40) guns.delete(id)
    for (const [id, a] of aim) if (g.s[15] - a.time > 23) aim.delete(id)
    for (const [id, lock] of locks) if (now - lock.time > 1.2) locks.delete(id)
    for (let j = 0; j < g.s[19] * 5; j += 5) {
      const [x, z, tx, tz] = g.fxf.subarray(j, j + 4),
        kind = g.fx[j + 4]
      if ([0, 1, 9, 10, 11, 12, 13, 31].includes(kind)) guns.set(tile(x, z), { tx, tz, time: g.s[15] })
      if (kind === 4 || kind === 12 || (kind >= 14 && kind <= 18)) {
        aim.set(tile(x, z), { tx, tz, time: g.s[15] })
      }
      if (kind === 24) {
        stains.push({ x, z, phase: tx, t: g.s[15] })
        continue
      }
      if ([2, 3, 6, 26].includes(kind))
        scorch.push({ x, z, ruin: kind === 3, r: kind === 3 ? 1.4 : tx, t: g.s[15] })
      if (kind === 1 || kind === 19) {
        const key = tile(x, z)
        const prev = locks.get(key)
        locks.set(key, { tx, tz, time: now, startX: prev?.aimX, startZ: prev?.aimZ })
      }
      if (lifetime[kind]) {
        const [a, b] = project(x, z)
        if (a > -scale * 11 && b > -scale * 11 && a < innerWidth + scale * 11 && b < innerHeight + scale * 11)
          events.push({ x, z, tx, tz, kind, t: 0 })
      }
    }
    if (events.length > 340) events.splice(0, events.length - 340)
    if (stains.length > 270) stains.splice(0, stains.length - 270)
    if (scorch.length > 75) scorch.splice(0, scorch.length - 75)
    for (const { x, z, tx, kind, t } of events) {
      if ((kind === 2 || kind === 3 || kind === 6 || kind === 26) && t < 0.89) {
        const radius = kind === 3 ? 5 : kind === 26 ? tx * 1.8 : 3 + 1.5 * tx
        illuminate(x, z, radius, 249 * (1 - t / 0.89) ** 2)
      }
      if ((kind === 1 || kind === 11 || kind === 16 || kind === 18 || kind === 31) && t < 0.15)
        illuminate(x, z, 2.1, 91 * (1 - t / 0.15))
    }
    const fire = g.support[3],
      s = g.s
    const age = fire.reload - s[fire.slot] - fire.delay
    const duration = (fire.pattern.length - 1) * fire.interval + 5
    if (age >= 0 && age < duration)
      illuminate(
        s[fire.slot + 1],
        s[fire.slot + 2],
        fire.radius + 3.7,
        (155 + 21 * Math.sin(age * 0.79)) * Math.min(1, (duration - age) / 16),
      )
    g.s[19] = 0
  }
  function lamp(x, z, gun = false) {
    const id = g.owner[tile(x, z)],
      tier = id >= 0 ? g.b[id * 7 + 5] : 1
    const [lightX, lightY, gunX, gunY] = towerSockets[tier >= 2 ? 1 : 0]
    const [a, b] = project(x, z, gun ? gunY : lightY)
    return [a + (x < z ? -1 : 1) * (gun ? gunX : lightX) * scale, b]
  }
  function searchlight(x, z, now, daylight, flood = false, lookout = null, volume = null) {
    const [a, b] = lookout ?? (flood ? project(x, z, 1.235) : lamp(x, z)),
      lock = locks.get(tile(x, z))
    const phase = x * 2.48 + z * 3.17
    const angle =
      Math.atan2(z + x, x - z) + (lookout ? 1.28 : 0.69) * Math.sin((lookout ? 0.29 : 0.59) * now + phase)
    const reach = (lookout ? 9.4 : flood ? 6.6 : 5.3) + 0.61 * Math.sin(now * 0.93 + phase)
    const u = reach * Math.cos(angle),
      v = reach * Math.sin(angle)
    let tx = x + (u + v) * half,
      tz = z + (v - u) * half
    if (lock) {
      const age = now - lock.time
      const acquire = 1 - Math.pow(1 - Math.min(1, age / 0.15), 3)
      const release = Math.max(0, (age - 0.7) * 2)
      const x0 = lock.startX ?? tx,
        z0 = lock.startZ ?? tz
      lock.aimX = tx * release + (x0 + (lock.tx - x0) * acquire) * (1 - release)
      lock.aimZ = tz * release + (z0 + (lock.tz - z0) * acquire) * (1 - release)
      tx = lock.aimX
      tz = lock.aimZ
    }
    const [endX, endY] = project(tx, tz)
    const dx = endX - a,
      dy = endY - b,
      len = Math.hypot(dx, dy)
    const strength = Math.min(1, (flood ? 1.27 : 1) - (flood ? 0.73 : 0.8) * daylight)
    if (volume) volume(tx, tz, strength)
    else {
      c.save()
      c.globalAlpha = strength
      c.globalCompositeOperation = 'lighter'
      c.translate(a, b)
      c.rotate(Math.atan2(dy, dx))
      const halfWidth = scale * (flood ? 1.83 : 1.18)
      c.drawImage(beam, 0, -halfWidth, len + scale * 0.55, 2 * halfWidth)
      if (flood) c.drawImage(beam, 0, -halfWidth * 0.74, len + 0.32 * scale, halfWidth * 1.48)
      c.restore()
    }
    c.save()
    c.globalAlpha = strength
    c.translate(endX, endY)
    c.scale(1, pitch)
    c.rotate(Math.atan2(project.depth(tx - x, tz - z), project.east(tx - x, tz - z)))
    c.scale(1.53, 1)
    flash(0, 0, 1.83 * scale, '#c3daed22')
    flash(0, 0, 1.08 * scale, '#fffbd830')
    c.restore()
    if (flood) {
      if (!volume) for (const sign of [-1, 1]) flash(a + sign * scale * 0.2, b, scale * 0.24, '#fff6bdc2')
      if (lock) {
        c.save()
        c.globalAlpha = Math.max(0, 1 - (now - lock.time) * 2.5)
        ellipse(c, endX, endY, (0.4 + (now - lock.time) * 2) * scale, '#9ae4ff7a', true)
        c.restore()
      }
    }
    if (!volume) {
      flash(a, b, 0.7 * scale, '#ffd6838e')
      flash(a, b, 0.17 * scale, '#fffbead0')
    }
    // Fixed-size lookup keeps the cost per visible infected independent of tower count.
    for (let j = Math.max(-29, Math.floor(tz) - 2); j <= Math.min(29, tz + 2); j++) {
      for (let i = Math.max(-29, Math.floor(tx) - 2); i <= Math.min(29, tx + 2); i++) {
        const idx = tile(i, j) * 2 + 1
        lighting[idx] = Math.max(
          lighting[idx],
          strength * 255 * Math.max(0, 1 - ((tx - i) ** 2 + (tz - j) ** 2) / 4),
        )
      }
    }
  }
  function runningLights(x, y, car, daylight) {
    if (x < -4 * scale || x > innerWidth + 4 * scale || y < -4 * scale || y > innerHeight + 4 * scale) return
    const strength = 0.95 - 0.72 * daylight
    c.save()
    c.globalAlpha = strength
    for (const [u, v] of car.lamps) {
      const a = x + u * scale,
        b = y + v * scale
      if (car.red) flash(a, b, scale * 0.24, '#ff1405a8')
      else {
        const dx = scale * car.u * 2.15,
          dy = scale * (car.v * 2.15 * pitch + 0.21)
        c.save()
        c.translate(a, b)
        c.rotate(Math.atan2(dy, dx))
        c.globalCompositeOperation = 'lighter'
        c.drawImage(beam, 0, -0.48 * scale, Math.hypot(dx, dy), 0.96 * scale)
        c.restore()
        flash(a, b, 0.38 * scale, '#ffcd75bf')
        flash(a + dx, b + dy, scale * 0.63, '#ffdb7029')
      }
    }
    c.restore()
  }
  function line(x, y, tx, ty, width, color) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(tx, ty)
    c.stroke()
  }
  function orderMarker(x, y, number, shade) {
    c.save()
    c.beginPath()
    c.arc(x, y, 8.5, 0, 2 * Math.PI)
    c.fillStyle = '#171b1ddf'
    c.fill()
    c.lineWidth = 1.25
    c.strokeStyle = shade
    c.stroke()
    c.font = '700 13px "Barlow Condensed"'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = shade
    c.fillText(String(number), x, y + 0.5)
    c.restore()
  }
  function salvo(x, z, elapsed, physical = false) {
    const preview = elapsed === undefined
    const distance = Math.max(0.001, Math.hypot(x, z))
    const [a, b] = project(0, 0, 1.8)
    for (let i = 0; i < 3; i++) {
      const f = Math.max(0, 1 - (i * step) / distance)
      const [dx, dy] = project(x * f, z * f)
      const p = preview ? 0 : (elapsed - i * spacing) / flight
      if (p >= 1) continue
      c.save()
      const r = radius * scale
      if (preview) ellipse(c, dx, dy, r, '#ff94331c')
      c.setLineDash([6, 5])
      ellipse(c, dx, dy, r, preview ? '#ffd583dc' : '#ffb65988', true)
      c.restore()
      if (preview && (i === 0 || distance >= i * step) && scale >= 22) orderMarker(dx, dy, i + 1, '#ffcd7d')
      if (p <= 0) continue
      ellipse(c, dx, dy, r * (1 - p), '#ffb545bf', true)
      if (physical) continue
      const arc = Math.min(5.4, 2.15 + distance * 0.22) * scale
      const pos = (q) => [a + (dx - a) * q, b + (dy - b) * q - 4 * q * (1 - q) * arc]
      const [sx, sy] = pos(p)
      for (let j = 0; j < 9; j++) {
        const q = p - 0.013 * j
        if (q < 0) break
        const [px, py] = pos(q)
        gradient(c, px, py, scale * (0.09 + j * 0.019), '#c7c2b345')
      }
      const [tailX, tailY] = pos(Math.max(0, p - 0.05))
      line(tailX, tailY, sx, sy, Math.max(1.4, scale * 0.05), '#ffad44')
      flash(sx, sy, 0.35 * scale, '#ff8214e5')
      flash(sx, sy, 0.115 * scale, '#fffedeff')
    }
  }
  function damage(a, b, r, time) {
    flash(a, b, r * 1.6, '#ff47057f')
    for (let i = 0; i < 9; i++) {
      const f = (time * 0.77 + i / 9) % 1
      const x = a + r * (Math.sin(i * 17) * 0.43 + f * f * 0.47)
      const y = b - r * f * (1.7 + (i % 3) * 0.38)
      c.globalAlpha = Math.sin(Math.PI * f)
      if (f < 0.33) {
        flash(x, y, r * (0.55 - f), '#ff5900fc')
        flash(x, y, r * 0.23, '#ffde72f3')
      } else gradient(c, x, y, r * (0.3 + f * 0.65), '#242225dc')
    }
    c.globalAlpha = 1
  }
  function explosion(a, b, r, t, phase) {
    if (!prefs.gentle && t < 0.39) {
      c.globalAlpha = 1 - t / 0.39
      ellipse(c, a, b, r * Math.sqrt(t / 0.39), '#ffbb6980', true)
      flash(a, b, r * 1.85, '#ff6b13c3')
      flash(a, b, r * 0.85, '#fff8bdb8')
    }
    // The bright pressure front leads a rolling fireball and a longer,
    // downwind smoke column. Their times overlap to hide frame changes.
    const extent = Math.min(r, scale * 2.5) * (0.97 + Math.sin(phase * 9.17) * 0.18)
    const drift = scale * (0.61 + 0.34 * Math.sin(phase * 2.4))
    if (!prefs.gentle && t < 0.37) {
      const h = extent * (1 + Math.sqrt(t) * 1.08)
      c.globalAlpha = Math.min(1, (0.37 - t) * 5)
      sprite(c, 81, a, b - h * 0.34, h * 1.12, h)
    }
    if (t > 0.076 && t < 1.08) {
      const h = extent * 1.47
      c.globalAlpha = Math.min(1, (t - 0.076) * 6, (1.08 - t) * 2.04)
      sprite(c, 82, a + drift * t * 0.34, b - h * 0.39 - t * scale * 0.38, h, h)
    }
    if (t > 0.45 && t < 2.85) {
      const h = extent * (1.24 + t * 0.31)
      c.globalAlpha = 0.63 * Math.min(1, (t - 0.45) * 2.6, (2.85 - t) * 0.52)
      sprite(c, 83, a + drift * t * t * 0.42, b - h * 0.43 - t * drift * 0.87, h, h)
    }
    if (!prefs.gentle && t < 0.9)
      for (let i = 1; i <= 32; i++) {
        const f = t / (0.5 + 0.1 * (i % 5))
        if (f > 1) continue
        c.globalAlpha = 1 - f
        const dx = r * Math.cos(i * 2.4) * (0.67 + 0.22 * (i % 4)),
          dy = r * pitch * Math.sin(i * 2.4)
        const h = r * (0.55 + 0.36 * (i % 7))
        const x = a + dx * f,
          y = b + dy * f - h * f * (1 - f)
        line(x, y, x - dx * 0.042, y - (dy - h * (1 - 2 * f)) * 0.042, 1.6, i % 3 ? '#ffcc61' : '#291d16')
      }
    c.globalAlpha = 1
  }
  // Support trajectories are rebuilt directly from saved aim coordinates
  // and tick counters, including the fire left behind by the helicopter.
  function target(id, x, z, elapsed) {
    const { delay, interval, pattern, radius } = g.support[id]
    const preview = elapsed === undefined
    const [cx, cy] = project(x, z)
    const finish = delay + (pattern.length - 1) * interval
    if (!preview && elapsed > finish + 25) return
    const r = radius * scale
    if (id === 3 && !preview && elapsed >= delay) {
      if (elapsed <= finish + 5) {
        const time = (elapsed - delay) / 20
        const fade = Math.min(1, (finish + 5 - elapsed) / 16)
        c.save()
        c.globalAlpha = fade
        ellipse(c, cx, cy, r, '#d2470c1d')
        flash(cx, cy, r * 1.4, '#fc320256')
        for (let i = 0; i < 49; i++) {
          const theta = i * 2.39996 + Math.sin(17.47 * i) * 0.13,
            dist = r * (0.94 + 0.09 * Math.sin(i * 13.5)) * Math.sqrt((i + 1) / 49)
          const a = cx + Math.cos(theta) * dist,
            b = cy + Math.sin(theta) * dist * pitch
          const phase = time * (0.77 + 0.11 * (i % 6)) + i * 0.591
          const f = phase % 1
          c.globalAlpha = Math.sin(Math.PI * f) * fade
          const h = scale * (1.36 + 0.67 * Math.sin(i * 39.81) + 0.12 * Math.sin(phase * 8))
          flash(a, b, h * 0.98, '#fe570073')
          sprite(c, 84 + ((i + Math.floor(phase)) % 3), a + 0.12 * scale * f, b - h * 0.36, h * 0.93, h)
          if (i % 3 === 0)
            gradient(c, a + f * 0.47 * scale, b - f * 1.83 * scale, (0.21 + 0.39 * f) * scale, '#2d251fb8')
          if (i % 5 === 0) {
            c.globalAlpha = fade * Math.sin(Math.PI * f) * 0.46
            sprite(c, 83, a + f * f * 1.5 * scale, b - f * 2.8 * scale, h * (0.8 + f), h * (0.83 + f))
          }
        }
        c.restore()
      }
    }
    if (id >= 2 && !preview && elapsed <= delay + 33) {
      const t = elapsed - delay
      const dx = scale * (id === 2 ? (t - 10) * 0.551 : t * 0.94)
      const a = cx + dx,
        b = cy - scale * (3.9 - Math.cos(t * 0.07) * 0.2)
      ellipse(c, a - scale * 0.41, cy, 1.56 * scale, '#17181f5a')
      sprite(c, 61, a, b, 4.5 * scale, 3.78 * scale)
      // Motion blur across the tip path of the rotor, not the fuselage.
      c.save()
      c.translate(a, b - scale * 0.62)
      c.scale(1, 0.47)
      c.strokeStyle = '#e7f0ff4a'
      c.lineWidth = 0.055 * scale
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.arc(0, 0, scale * 2.1, t * 0.68 + (i * Math.PI) / 2, t * 0.68 + (i * Math.PI) / 2 + 0.77)
        c.stroke()
      }
      c.restore()
      flash(a + scale * 1.23, b + scale * 0.54, 0.39 * scale, '#ffbd67d6')
      if (Math.floor(elapsed / 3) % 2 === 0)
        flash(a - 1.81 * scale, b - scale * 1.11, 0.28 * scale, '#ff2100f7')
    }
    c.save()
    for (let i = 0; i < (id === 3 ? 1 : pattern.length); i++) {
      const [ox, oz] = pattern[i]
      const [a, b] = project(x + ox, z + oz)
      const left = preview ? Infinity : delay + interval * i - elapsed
      if (left < 0) continue
      const shade = id === 0 ? '#ffdf88' : id === 1 ? '#ffc06b' : id === 2 ? '#abcfff' : '#ff784f'
      if (preview) ellipse(c, a, b, r, shade + '19')
      c.setLineDash([6, 4])
      ellipse(c, a, b, r, shade + (preview ? 'd7' : '87'), true)
      c.setLineDash([])
      if (preview && (id === 1 || id === 2) && scale >= 19) orderMarker(a, b, i + 1, shade)
      if (preview || left > 12) continue
      ellipse(c, a, b, (r * left) / 12, shade + 'a5', true)
      const f = left / 12
      const px = a + scale * f * (id === 1 ? -2.4 : id === 2 ? -1.1 : 0.14)
      const py = b - scale * (id === 1 ? f * 8 : 3.5 * f * f)
      line(px, py, px - 0.1 * scale, py - 0.43 * scale, Math.max(1.7, 0.052 * scale), '#ffecc5')
      flash(px, py, 0.33 * scale, '#ff6901ca')
      flash(px, py, 0.15 * scale, '#fff799f7')
    }
    c.restore()
  }
  function aftermath(gpu) {
    const time = g.s[15]
    while (stains.length && time - stains[0].t > 710) stains.shift()
    while (scorch.length && time - scorch[0].t > 1200) scorch.shift()
    for (const { x, z, r, t, ruin } of scorch) {
      const [a, b] = project(x, z)
      const extent = scale * Math.min(3.3, r * 1.25)
      gpu.draw(
        ruin ? 89 : 87,
        a,
        b,
        extent,
        extent * 0.77,
        -46,
        0.85,
        Math.min(0.91, (1200 - time + t) / 400),
      )
    }
    for (const { x, z, phase, t } of stains) {
      const [a, b] = project(x, z)
      const w = scale * (phase >= 1000 && phase < 2000 ? 1.42 : 0.79)
      gpu.draw(88, a, b, phase % 2 ? -w : w, w * 0.64, -45, 1.25, Math.min(0.84, (710 - time + t) / 270))
    }
  }
  function arc(a, b, dx, dy, phase) {
    c.beginPath()
    c.moveTo(a, b)
    for (let j = 1; j <= 11; j++) {
      const noise = j === 11 ? 0 : Math.sin(phase * 3 + j * 12.81 + j * j) * 0.19 * scale
      c.lineTo(a + ((dx - a) * j) / 11 + noise, b + ((dy - b) * j) / 11 - noise * 0.66)
    }
    c.strokeStyle = '#4d93ff82'
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = '#d6faff'
    c.lineWidth = 1.46
    c.stroke()
  }
  function barrel(x, z, tx, tz) {
    const [a, b] = project(x, z)
    const [dx, dy] = vehicles[heading(tx - x, tz - z)].muzzle
    return [a + dx * scale, b + dy * scale]
  }
  function weapon({ x, z, tx, tz, kind, t }) {
    const f = t / lifetime[kind]
    const muzzle = [0, 1, 9, 10, 11, 12, 13, 18, 31].includes(kind) ? muzzles.get(tile(x, z)) : null
    const [a, b] =
      muzzle ??
      (kind === 1
        ? lamp(x, z, true)
        : kind === 18
          ? barrel(x, z, tx, tz)
          : project(
              x,
              z,
              kind === 31
                ? 0.64
                : kind === 0
                  ? 1.8
                  : kind === 9
                    ? 1.59
                    : kind === 10
                      ? 0.99
                      : kind === 11
                        ? 0.84
                        : 0.54,
            ))
    c.globalAlpha = 1 - f
    if (kind === 5) {
      flash(a, b, scale * 0.98, '#ffab44ed')
      return
    }
    if (kind === 22) {
      flash(a, b, scale * 0.7, '#ff450495')
      for (let i = 0; i < 5; i++) {
        const w = Math.sin(i * 5) * f * 0.37 * scale,
          h = (i * 0.36 * f - f * f * 2.14) * scale
        line(a + w, b - h, a + w * 1.16, b - h * 0.85, 1.2, '#ff9c53')
      }
      return
    }
    if (kind === 8 || kind === 20) {
      const [x0, y0] = kind === 8 ? [a, b] : project(tx, tz, 0.6)
      const m = y0 - 0.7 * f * scale,
        r = scale * 0.12
      const col = kind === 20 ? '#82fbbd' : '#ffda82'
      flash(x0, m, 0.8 * scale, col + '9f')
      line(x0 - r, m, x0 + r, m, 2.6, col)
      line(x0, m - r, x0, m + r, 2.6, col)
      return
    }
    const [dx, dy] = project(tx, tz, 0.33)
    if (kind === 9) {
      flash(a, b, 0.61 * scale, '#4195fff2')
      flash(dx, dy, 1.47 * scale, '#459cfff6')
      arc(a, b, dx, dy, Math.floor(t * 24))
      for (let j = 0; j < 3; j++)
        arc(
          dx,
          dy,
          dx + Math.cos(j * 3.8) * scale * 0.81,
          dy + Math.sin(j * 3.8) * scale * 0.58,
          j * 4 + Math.floor(t * 24),
        )
      return
    }
    if (kind === 12) {
      for (let i = 0; i < 14; i++) {
        const p = Math.min(1.11, i / 15 + 0.19 * f),
          d = scale * p
        const px = a + (dx - a) * p + Math.sin(i * 31) * d * 0.35
        const py = b + (dy - b) * p + Math.cos(i * 5) * d * 0.23 - scale * f * 0.49
        flash(px, py, 0.13 * scale + 0.47 * d, '#ff6703d6')
        flash(px, py, 0.07 * scale + 0.1 * d, '#ffec7aee')
        if (i > 6 && i % 3 === 0) sprite(c, 84 + (i % 2), px, py - d * 0.21, d * 0.78, d * 0.89)
      }
      return
    }
    if (kind === 11 || kind === 16) {
      if (f < 0.22) flash(a, b, scale * (0.51 + f), '#ff9332db')
      return
    }
    if (kind === 26) {
      c.globalAlpha = 1 - f
      const r = scale * tx
      if (f < 0.37) {
        flash(a, b, r * (0.53 + f * 2), '#ff6b16c0')
        flash(a, b, r * 0.39, '#ffdc8ff5')
        ellipse(c, a, b, r * Math.sqrt(f * 2.7), '#ffb465a3', true)
      }
      c.globalAlpha = Math.pow(1 - f, 1.7) * 0.8
      sprite(c, 82, a, b - r * (0.18 + f * 0.36), r * (0.58 + f), r * (0.59 + f))
      c.globalAlpha = (1 - f) * 0.49
      sprite(c, 84, a, b - r * (0.23 + f * 0.77), r * (0.57 + f * 0.71), r * (0.55 + f * 0.74))
      return
    }
    if (kind === 21) {
      const p = Math.min(1, f * 1.48),
        amp = 0.78
      const col = '#a6fb23'
      if (p < 1) {
        for (let i = 0; i < 6; i++) {
          const q = Math.max(0, p - 0.047 * i)
          const px = a + (dx - a) * q,
            py = b + (dy - b) * q - q * (1 - q) * 4 * scale * amp
          gradient(c, px, py, scale * (0.08 + i * 0.023), '#b7f04a67')
          if (i === 0) flash(px, py, 0.26 * scale, col + 'f6')
        }
      } else {
        c.globalAlpha = (1 - f) * 2.78
        flash(dx, dy, scale * 0.89, col + 'df')
        flash(dx, dy, scale * 0.62, '#a3ed44a5')
        ellipse(c, dx, dy, scale * (f - 0.64) * 2.35, col + 'b6', true)
      }
      return
    }
    const heavy = kind === 1 || kind === 18 || kind === 13 || kind === 31
    const tracer = kind === 31 ? '#ff9850' : kind === 17 ? '#a4beac' : kind === 14 ? '#a7f0ff' : '#ffdf8b'
    if (kind !== 17) flash(a, b, scale * (heavy ? 0.65 : 0.35), '#ffb64be0')
    for (let i = 0; i < (kind === 10 || kind === 15 ? 3 : 1); i++) {
      const head = Math.min(1, 0.48 + f * 1.8) - i * 0.19,
        tail = Math.max(0, head - (kind === 31 || kind === 14 ? 0.94 : 0.46) + f * 0.27)
      line(
        a + (dx - a) * tail,
        b + (dy - b) * tail,
        a + (dx - a) * head,
        b + (dy - b) * head + i * 1.7,
        heavy || kind === 14 ? 1.8 : 0.97,
        tracer,
      )
      if (head === 1 && kind !== 17) {
        flash(dx, dy, scale * (heavy ? 0.83 : 0.32), '#ff6c28ed')
        for (let j = 0; j < 4; j++) {
          const ox = Math.sin(j * 2.4) * scale * f * 0.31,
            oy = Math.cos(j * 2.4) * scale * f * 0.28
          line(dx + ox, dy + oy, dx + ox * 0.56, dy + oy * 0.56, 1.3, '#ffd477')
        }
      }
    }
  }
  // The flight clock lives in Blood. Tactical pause, speed changes and an
  // imported save all show the round at the same point along the same arc.
  function drawRounds(alpha) {
    for (let i = 0; i < g.s[R.airborne] * 7; i += 7) {
      const id = g.rounds[i + 4],
        high = id === 5,
        ticks = g.flights[id]
      const t = 1 - (g.rounds[i + 6] - alpha) / ticks
      const [a, b] =
        (high ? muzzles.get(tile(g.roundsf[i], g.roundsf[i + 1])) : null) ??
        project(g.roundsf[i], g.roundsf[i + 1], high ? 0.84 : 0.54)
      const [x, y] = project(g.roundsf[i + 2], g.roundsf[i + 3], 0.09)
      const height = scale * (high ? 2.66 : 0.37)
      const point = (p) => [a + (x - a) * p, b + (y - b) * p - 4 * height * p * (1 - p)]
      const [px, py] = point(t)
      if (px < -scale || py < -scale || px > innerWidth + scale || py > innerHeight + scale) continue
      c.globalAlpha = 1
      for (let j = 1; j <= 5; j++) {
        const p = t - j * 0.037
        if (p < 0) break
        const [u, v] = point(p)
        gradient(c, u, v, scale * (0.05 + j * 0.021), '#e8dac865')
      }
      const [tailX, tailY] = point(Math.max(0, t - 0.062))
      line(tailX, tailY, px, py, Math.max(1.6, scale * 0.052), '#ffd791')
      flash(px, py, scale * 0.24, '#ff9507f0')
      flash(px, py, scale * 0.096, '#ffffeeff')
    }
  }
  function draw(dt, alpha, physical = false, cinema = false) {
    if (!physical) drawRounds(alpha)
    if (!(cinema && physical) && g.s[23] > reload - flight - 2 * spacing)
      salvo(g.s[24], g.s[25], reload - g.s[23] + alpha, physical)
    for (let id = 1; id < g.support.length; id++) {
      const { slot, reload } = g.support[id]
      if (g.s[slot]) target(id, g.s[slot + 1], g.s[slot + 2], reload - g.s[slot] + alpha)
    }
    events = events.filter(({ t, kind }) => t < lifetime[kind])
    for (const p of events) {
      if (p.kind === 2 || p.kind === 3 || p.kind === 6)
        explosion(...project(p.x, p.z), scale * (p.kind === 3 ? 1.67 : p.tx), p.t, p.x + 3.13 * p.z)
      else if (!physical || ![5, 11, 16].includes(p.kind)) weapon(p)
      c.globalAlpha = 1
      p.t += dt
    }
  }
  return {
    begin,
    searchlight,
    runningLights,
    damage,
    lighting,
    guns,
    muzzles,
    aim,
    salvo,
    draw,
    target,
    aftermath,
    reset() {
      events = []
      stains.length = scorch.length = 0
      locks.clear()
      guns.clear()
      muzzles.clear()
      aim.clear()
    },
  }
}
