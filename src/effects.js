import { gradient } from './terrain.js'
import { tile } from './sim.js'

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
export function battlefield(g, c, project, ellipse, flash, pitch) {
  const beam = shaft(),
    light = new Float32Array(59 * 59),
    locks = new Map()
  let events = [],
    scale = 1
  const { reload, flight, spacing, step, radius } = g.mortar
  function begin(size, now) {
    scale = size
    light.fill(0)
    for (const [id, lock] of locks) if (now - lock.time > 1.2) locks.delete(id)
    for (let j = 0; j < g.s[19] * 5; j += 5) {
      const [x, z, tx, tz] = g.fxf.subarray(j, j + 4),
        kind = g.fx[j + 4]
      if (kind === 1) {
        const key = tile(x, z)
        const prev = locks.get(key)
        locks.set(key, { tx, tz, time: now, startX: prev?.aimX, startZ: prev?.aimZ })
      }
      events.push({ x, z, tx, tz, kind, t: 0 })
    }
    g.s[19] = 0
  }
  function lamp(x, z) {
    const [a, b] = project(x, z, 1.957)
    return [a + (x < z ? -1 : 1) * 0.679 * scale, b]
  }
  function searchlight(x, z, now, daylight) {
    const [a, b] = lamp(x, z),
      lock = locks.get(tile(x, z))
    const phase = x * 2.48 + z * 3.17
    const angle = Math.atan2(z + x, x - z) + 0.69 * Math.sin(0.59 * now + phase)
    const reach = 5.3 + 0.61 * Math.sin(now * 0.93 + phase)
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
    const strength = 1 - 0.81 * daylight
    c.save()
    c.globalAlpha = strength
    c.globalCompositeOperation = 'lighter'
    c.translate(a, b)
    c.rotate(Math.atan2(dy, dx))
    c.drawImage(beam, 0, -scale * 1.13, len + scale * 0.55, scale * 2.26)
    c.restore()
    c.save()
    c.globalAlpha = strength
    c.translate(endX, endY)
    c.scale(1, pitch)
    c.rotate(Math.atan2(tz + tx - (z + x), tx - tz - (x - z)))
    c.scale(1.53, 1)
    flash(0, 0, 1.83 * scale, '#c3daed22')
    flash(0, 0, 1.08 * scale, '#fffbd830')
    c.restore()
    flash(a, b, 0.7 * scale, '#ffd6838e')
    flash(a, b, 0.17 * scale, '#fffbead0')
    // Fixed-size lookup keeps the cost per visible infected independent of tower count.
    for (let j = Math.max(-29, Math.floor(tz) - 2); j <= Math.min(29, tz + 2); j++) {
      for (let i = Math.max(-29, Math.floor(tx) - 2); i <= Math.min(29, tx + 2); i++) {
        const idx = tile(i, j)
        light[idx] = Math.max(
          light[idx],
          strength * 0.88 * Math.max(0, 1 - ((tx - i) ** 2 + (tz - j) ** 2) / 4),
        )
      }
    }
  }
  function line(x, y, tx, ty, width, color) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(tx, ty)
    c.stroke()
  }
  function salvo(x, z, elapsed) {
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
      if (p <= 0) continue
      ellipse(c, dx, dy, r * (1 - p), '#ffb545bf', true)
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
  function explosion(a, b, r, t) {
    c.save()
    c.globalAlpha = Math.min(1, (3.5 - t) * 0.65)
    c.translate(a, b)
    c.scale(1, pitch)
    gradient(c, 0, 0, r, '#120904df')
    c.restore()
    if (t < 0.48) {
      c.globalAlpha = 1 - t / 0.48
      ellipse(c, a, b, r * Math.sqrt(t / 0.48), '#ffbb6980', true)
      flash(a, b, r * 1.65, '#ff6b13e3')
      flash(a, b, r * 0.72, '#fff8bdef')
    }
    if (t < 1.85)
      for (let i = 0; i < 17; i++) {
        const angle = i * 2.4
        const d = r * (0.16 + 0.15 * Math.sin(7 * i) + 0.14 * (i % 3)) * Math.min(1, Math.sqrt(3 * t))
        const x = a + d * Math.cos(angle) + t * t * 0.24 * scale
        const y = b + pitch * d * Math.sin(angle) - t * scale * (0.43 + (i % 4) * 0.21)
        const f = t / (1.21 + 0.21 * (i % 4))
        if (f >= 1) continue
        c.globalAlpha = (1 - f) * 0.95
        gradient(c, x, y, r * (0.24 + f * 0.37), '#322e2dec')
        if (f < 0.42) {
          c.globalAlpha = 1 - f / 0.42
          flash(x, y, r * 0.32, '#ff5706f6')
          flash(x, y, r * 0.17, '#ffdc5eff')
        }
      }
    if (t < 0.9)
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
  function draw(dt, alpha) {
    if (g.s[23] > reload - flight - 2 * spacing) salvo(g.s[24], g.s[25], reload - g.s[23] + alpha)
    events = events.filter(({ t, kind }) => t < ([2, 3, 6].includes(kind) ? 3.5 : 0.19))
    for (const p of events) {
      const { x, z, tx, tz, kind, t } = p
      p.t += dt
      if (kind === 2 || kind === 3 || kind === 6) {
        explosion(...project(x, z), scale * (kind === 3 ? 1.67 : tx), t)
        continue
      }
      const [a, b] = kind === 1 ? lamp(x, z) : project(x, z, kind === 4 ? 0.52 : 1.8)
      const f = t / 0.19
      c.globalAlpha = 1 - f
      flash(a, b, scale * (kind === 5 ? 0.98 : 0.55), '#ffab44e0')
      if (kind !== 5) {
        const [dx, dy] = project(tx, tz, 0.33)
        const head = Math.min(1, 0.48 + f * 1.8),
          tail = Math.max(0, head - 0.46 + f * 0.27)
        line(
          a + (dx - a) * tail,
          b + (dy - b) * tail,
          a + (dx - a) * head,
          b + (dy - b) * head,
          kind === 1 ? 1.8 : 0.97,
          '#ffdf8b',
        )
        if (head === 1) {
          flash(dx, dy, scale * (kind === 1 ? 0.83 : 0.32), '#ff6c28ed')
          for (let i = 0; i < 5; i++) {
            const ox = Math.sin(i * 2.4) * scale * f * 0.31,
              oy = Math.cos(i * 2.4) * scale * f * 0.28
            line(dx + ox, dy + oy, dx + ox * 0.56, dy + oy * 0.56, 1.3, '#ffd477')
          }
        }
      }
      c.globalAlpha = 1
    }
  }
  return {
    begin,
    searchlight,
    damage,
    light,
    salvo,
    draw,
    reset() {
      events = []
      locks.clear()
    },
  }
}
