import { uv, tile, random } from './sim.js'
import { gradient, paintTerrain } from './terrain.js'
import { renderer } from './renderer.js'
const pitch = 0.604,
  half = Math.SQRT1_2,
  pi = Math.PI
const types = [0, 1, 2, 3, 4, 24, 5, 8]
const widths = [4.8, 2.69, 2.88, 2.94, 2.91, 0.98, 2.45, 0.89]
const heights = [4.84, 2.54, 2.75, 2.85, 2.81, 1.22, 2.87, 0.96]
const offsets = [0.31, 0.27, 0.25, 0.24, 0.27, 0.25, 0.38, 0.47]
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const cell = 418
export async function makeWorld(canvas, g) {
  const images = await Promise.all(
    ['outpost', 'woods', 'infected', 'soil'].map(async (n) => {
      const im = new Image()
      const path = '/art/' + n + '.png'
      im.src = globalThis.lastlightAssets?.[path] ?? path
      await im.decode()
      return im
    }),
  )
  const gpu = renderer(canvas, images.slice(0, 3))
  function sprite(c, k, x, y, w, h) {
    c.drawImage(
      images[Math.floor(k / 9)],
      (k % 3) * cell + 3,
      Math.floor((k % 9) / 3) * cell + 3,
      cell - 6,
      cell - 6,
      x - w / 2,
      y - h / 2,
      w,
      h,
    )
  }
  const pictures = types.map((k) => {
    const icon = document.createElement('canvas')
    icon.width = icon.height = 168
    sprite(icon.getContext('2d'), k, 84, 84, 166, 166)
    return icon.toDataURL()
  })
  const ground = document.querySelector('#ground'),
    fx = document.querySelector('#fx')
  const base = ground.getContext('2d'),
    c = fx.getContext('2d')
  const rng = random(457),
    ash = Array.from({ length: 146 }, () => [rng(), rng(), rng()])
  const occupied = new Uint8Array(512 * 512)
  let width,
    height,
    span,
    scale,
    dpr,
    zoom = 1,
    u = 0,
    v = 0,
    daylight = 1,
    dirty = true,
    map,
    hovered,
    effects = [],
    hits = [],
    aim
  function move(dx, dz) {
    u = clamp(u + dx, -23, 23)
    v = clamp(v + dz, -23, 23)
    dirty = true
  }
  function resize() {
    width = innerWidth
    height = innerHeight
    dpr = Math.min(devicePixelRatio, 1.6)
    for (const el of [canvas, fx, ground]) {
      el.width = Math.round(width * dpr)
      el.height = Math.round(height * dpr)
    }
    span = Math.max(width < 700 ? 20 : 27, (18.8 * width) / height) / zoom
    scale = width / span
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    base.setTransform(dpr, 0, 0, dpr, 0, 0)
    dirty = true
  }
  function reset() {
    map = paintTerrain(g, images[3])
    u = 0
    v = -0.37
    zoom = 1
    effects = []
    aim = null
    daylight = 1
    resize()
  }
  function point(x, y) {
    return uv(u + (x - width / 2) / scale, v + (y - height / 2) / (scale * pitch))
  }
  function project(x, z, h = 0) {
    return [width / 2 + ((x - z) * half - u) * scale, height / 2 + (((x + z) * half - v) * pitch - h) * scale]
  }
  function orientation(x, z) {
    for (const dx of [-1, 1]) {
      const id = g.owner[tile(x + dx, z)]
      if (id >= 0 && [5, 6].includes(g.b[id * 7])) return 24
    }
    return 25
  }
  function ellipse(ctx, x, y, r, color, stroke = false) {
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * pitch, 0, 0, 2 * pi)
    if (stroke) {
      ctx.lineWidth = 1.5
      ctx.strokeStyle = color
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  function redraw() {
    dirty = false
    base.fillStyle = '#0c191d'
    base.fillRect(0, 0, width, height)
    const a = (scale * half) / 64,
      b = a * pitch
    base.save()
    base.translate(width / 2 - u * scale, height / 2 - v * scale * pitch)
    base.transform(a, b, -a, b, 0, 0)
    base.drawImage(map.paper, -2048, -2048)
    base.restore()
    for (let i = 0; i < g.s[17] * 7; i += 7) {
      if (g.b[i + 3] <= 0) continue
      const k = g.b[i],
        [x, y] = project(g.bf[i + 1], g.bf[i + 2])
      base.save()
      base.translate(x, y)
      base.scale(1, pitch)
      gradient(base, 0, 0, scale * widths[k] * 0.79, '#010306f5')
      gradient(base, 0.18 * scale, 0.03 * scale, scale * widths[k] * 0.65, '#010307dd')
      gradient(base, scale * 0.21, -scale * 0.13, scale * widths[k] * 0.43, '#010304fc')
      if (k !== 5) {
        gradient(base, -0.34 * scale, scale * 0.45, scale * (k === 0 ? 2.3 : 1.4), '#ff8c263e')
        if (k === 0) gradient(base, 0, 0, scale * 5.3, '#ff91341f')
      }
      base.restore()
    }
    base.fillStyle = '#08152a'
    base.globalAlpha = (1 - daylight) * 0.65
    base.fillRect(0, 0, width, height)
    base.globalAlpha = 1
    if (hovered?.k > 0 && hovered.k < 8) {
      base.strokeStyle = '#eee8ba38'
      base.lineWidth = 0.9
      base.beginPath()
      for (let i = -29.5; i <= 29.5; i++) {
        base.moveTo(...project(-29.5, i))
        base.lineTo(...project(29.5, i))
        base.moveTo(...project(i, -29.5))
        base.lineTo(...project(i, 29.5))
      }
      base.stroke()
    }
  }
  function flash(x, y, r, col) {
    c.globalCompositeOperation = 'lighter'
    gradient(c, x, y, r, col)
    c.globalCompositeOperation = 'source-over'
  }
  function lightCone(x, y, theta) {
    const r = scale * 4
    c.save()
    c.translate(x, y)
    c.scale(1, 0.72)
    c.rotate(theta)
    const beam = c.createLinearGradient(0, 0, r, 0)
    beam.addColorStop(0, '#ffefb6b2')
    beam.addColorStop(0.12, '#fff7ce47')
    beam.addColorStop(0.75, '#e2e3c31c')
    beam.addColorStop(1, '#ffffe000')
    c.fillStyle = beam
    c.globalCompositeOperation = 'lighter'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(r, -r * 0.17)
    c.lineTo(r, r * 0.17)
    c.fill()
    gradient(c, r * 0.82, 0, scale * 1.02, '#fffbd431')
    c.restore()
    flash(x, y, 0.48 * scale, '#ffd580a5')
  }
  function buildingFX(k, x, y, w, h, t, side, i, selected) {
    if (k === 0) {
      flash(
        x + 0.06 * w,
        y - h * 0.448,
        scale * 0.64,
        '#ff1800' + (125 + Math.round(Math.sin(t * 5) * 109)).toString(16).padStart(2, '0'),
      )
      for (let dir of [-1, 1]) flash(x + w * dir * 0.37, y - h * 0.073, scale * 0.8, '#ff9b43aa')
      flash(x, y + h * 0.049, scale * 1.54, '#ff871933')
    } else if (k === 6) {
      lightCone(
        x + w * 0.277 * side,
        y - h * 0.302,
        (side === 1 ? 0 : pi) + Math.sin(t * 0.58 + i * 1.34) * 0.64,
      )
    } else if (k === 1 || k === 3) {
      flash(x + (k === 1 ? -0.15 : 0.14) * w, y + 0.067 * h, scale * 0.71, '#ff82225d')
      for (let j = 0; j < 8; j++) {
        const f = (t * 0.27 + j / 8 + i * 0.44) % 1
        c.globalAlpha = Math.sin(f * pi) * 0.49
        gradient(
          c,
          x + (k === 1 ? 0.187 : -0.078) * w + scale * (f * f * 0.84 + 0.08 * Math.sin(t + 6 * f)),
          y - h * 0.33 - scale * f * 1.47,
          (0.12 + 0.36 * f) * scale,
          '#abb4b883',
        )
      }
      c.globalAlpha = 1
    }
    const ratio = g.b[i + 3] / g.b[i + 4]
    if (selected || ratio < 1) {
      const top = y - h * 0.5 - 7
      c.fillStyle = '#0e0f11'
      c.fillRect(x - 26, top, 52, 6)
      c.fillStyle = ratio < 0.38 ? '#ff6247' : '#a5cb7c'
      c.fillRect(x - 25, top + 1, 50 * Math.max(0, ratio), 4)
      if (g.b[i + 5] > 1) {
        c.fillStyle = '#ffcc6b'
        c.font = 'bold 13px sans-serif'
        c.fillText('◆'.repeat(g.b[i + 5] - 1), x - 8, top - 4)
      }
    }
  }
  function drawWeather(t) {
    const fog = 1 - daylight
    c.fillStyle = '#112536'
    c.globalAlpha = 0.03 + fog * 0.075
    c.fillRect(0, 0, width, height)
    c.globalAlpha = 1
    for (let j = 0; j < 20; j++) {
      const x = (((ash[j][0] + t * 0.009) % 1) * 1.5 - 0.25) * width,
        y = (ash[j][1] + Math.sin(j + t * 0.09) * 0.06) * height
      c.save()
      c.translate(x, y)
      c.scale(1, 0.42)
      gradient(c, 0, 0, width * 0.24, j % 3 ? '#a5b8bd1d' : '#19314521')
      c.restore()
    }
    for (const [a, b, s] of ash) {
      c.fillStyle = s > 0.87 ? '#ffb75b99' : '#ccdfdd63'
      c.fillRect(
        ((a + t * 0.013 * s) % 1) * width,
        ((b + 10 - ((t * 0.017 * s) % 1)) % 1) * height,
        1.7 * s,
        2 * s,
      )
    }
  }
  function drawEvents(dt) {
    for (let j = 0; j < g.s[19] * 5; j += 5) {
      const [x, z, tx, tz] = g.fxf.subarray(j, j + 4),
        kind = g.fx[j + 4]
      effects.push({ x, z, tx, tz, kind, t: 0 })
    }
    g.s[19] = 0
    effects = effects.filter((p) => {
      const { x, z, tx, tz, kind: k } = p
      const big = k === 2 || k === 3,
        f = p.t / (big ? 0.98 : 0.17)
      if (f > 1) return false
      const [a, b] = project(x, z, k === 4 ? 0.52 : big ? 0 : k === 1 ? 1.99 : 1.72),
        [dx, dy] = project(tx, tz, 0.33)
      c.globalAlpha = 1 - f
      if (big) {
        const r = scale * (k === 2 ? 4 : 1.67)
        flash(a, b, r * Math.sqrt(0.06 + f), '#ff6721ff')
        ellipse(c, a, b, r * Math.sqrt(f), '#ffac56d9', true)
        for (let j = 0; j < 36; j++) {
          const s = r * (0.45 + 0.49 * Math.cos(j)) * Math.sqrt(f)
          const ax = a + s * Math.cos(j * 2.4),
            ay = b + s * pitch * Math.sin(j * 2.4) - r * f * (j % 5) * 0.23
          if (f < 0.48) flash(ax, ay, r * 0.24, '#ff9927da')
          else gradient(c, ax, ay, r * 0.29, '#45454cbf')
        }
      } else {
        flash(a, b, scale * 0.52, '#ffae48ca')
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(dx, dy)
        c.strokeStyle = '#ffdb81'
        c.lineWidth = k === 1 ? 1.5 : 0.8
        c.stroke()
        flash(dx, dy, scale * (k === 1 ? 0.68 : 0.28), '#ff7336d1')
      }
      c.globalAlpha = 1
      p.t += dt
      return true
    })
  }
  function highlight() {
    if (!hovered) return
    const { k, x, z, ok, id } = hovered
    const n = g.spec[k]?.[6] || 1,
      kind = id >= 0 ? g.b[id * 7] : k
    const [a, b] =
      id >= 0 ? project(g.bf[id * 7 + 1], g.bf[id * 7 + 2]) : project(x + (n - 1) / 2, z + (n - 1) / 2)
    if (k === 8 || k === 6 || k === 7 || id >= 0) {
      const r =
        kind === 8 || kind === 7
          ? 4
          : kind === 6 || kind === 0
            ? 4.35 + 0.35 * (id >= 0 ? g.b[id * 7 + 5] : 1)
            : g.spec[kind][6] * 0.76
      ellipse(c, a, b, r * scale, k === 8 ? '#ff3c202e' : '#ffdc8915')
      ellipse(c, a, b, r * scale, k === 8 ? '#ff7951' : '#ffdc89', true)
    }
    if (k > 0 && k < 8) {
      c.beginPath()
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ])
        c.lineTo(...project(x + i * n - 0.5, z + j * n - 0.5))
      c.closePath()
      c.fillStyle = ok ? '#8ae87660' : '#f1413990'
      c.fill()
      c.strokeStyle = ok ? '#b4ff8d' : '#ff745f'
      c.stroke()
      const h = heights[k] * scale
      c.globalAlpha = 0.76
      sprite(c, k === 5 ? orientation(x, z) : types[k], a, b - h * offsets[k], widths[k] * scale, h)
      c.globalAlpha = 1
    }
  }
  function render(dt, selected, building, t, alpha = 0) {
    const { s, b, bf, uf, ef, e } = g
    const goal = s[9] === 0 ? 0 : Math.min(1, s[9] / 270)
    if (Math.abs(goal - daylight) > 0.01) {
      daylight += (goal - daylight) * Math.min(1, dt * 3)
      dirty = true
    }
    if (dirty) redraw()
    c.clearRect(0, 0, width, height)
    for (const [k, x, z, w, h, off] of map.decor) {
      const a = width / 2 + ((x - z) * half - u) * scale,
        dep = (x + z) * half
      const y = height / 2 + ((dep - v) * pitch - h * off) * scale
      gpu.draw(k, a, y, w * scale, h * scale, dep, k < 9 || k === 26 ? 1 : 0.92)
    }
    hits = []
    for (let i = 0; i < s[17] * 7; i += 7) {
      if (b[i + 3] <= 0) continue
      const k = b[i],
        x = bf[i + 1],
        z = bf[i + 2],
        [a, foot] = project(x, z)
      const w = widths[k] * scale,
        h = heights[k] * scale,
        y = foot - h * offsets[k]
      const side = k === 6 && x < z ? -1 : 1
      if (a + w < 0 || a - w > width || y + h < 0 || y - h > height) continue
      const dep = (x + z) * half
      gpu.draw(k === 5 ? orientation(x, z) : types[k], a, y, w * side, h, dep, k === 5 ? 0.9 : 1.05)
      hits.push({ id: i / 7, a, y, w, h, dep })
      buildingFX(k, a, y, w, h, t, side, i, building === i / 7)
    }
    for (let i = 0; i < s[18]; i++) {
      const j = i * 6,
        x = uf[j],
        z = uf[j + 1],
        [a, y] = project(x, z)
      const walk = Math.hypot(uf[j + 4] - x, uf[j + 5] - z) > 0.095
      const dir = walk ? uf[j + 4] - x - uf[j + 5] + z : x - z
      gpu.draw(27, a + scale * 0.06, y, scale * 0.75, scale * 0.33, (x + z) * half - 0.08)
      gpu.draw(
        8,
        a,
        y - scale * (0.42 + (walk ? 0.046 * Math.sin(t * 11) : 0)),
        scale * 0.88 * (dir >= 0 ? 1 : -1),
        scale * 0.94,
        (x + z) * half + 0.1,
        1.29,
      )
      ellipse(c, a, y, 0.29 * scale, selected ? '#9ff6ff' : '#88d0c399', true)
    }
    // Avoid overdrawing dozens of almost exactly coincident bodies in large swarms.
    const packed = s[16] > 3500
    if (packed) occupied.fill(0)
    for (let i = 0; i < s[16]; i++) {
      const j = i * 7,
        x = ef[j] + alpha * ef[j + 4],
        z = ef[j + 1] + alpha * ef[j + 5],
        dep = (x + z) * half
      const a = width / 2 + ((x - z) * half - u) * scale,
        y = height / 2 + (dep - v) * scale * pitch
      if (a < -scale || a > width + scale || y < -scale || y > height + scale * 2) continue
      if (packed) {
        const slot = (Math.floor((x + 32) * 7) << 9) + Math.floor((z + 32) * 7)
        if (occupied[slot]) continue
        occupied[slot] = 1
      }
      const active = e[j + 6],
        phase = e[j + 3],
        size = scale * (e[j + 2] > 1 ? 1.02 : 0.64 + (phase % 7) * 0.018)
      const face = (dep < 0 ? 18 : 21) + (Math.abs(x - z) < 2 ? 2 : x > z ? 0 : 1)
      if (s[16] < 6000) gpu.draw(27, a + size * 0.1, y, size * 0.9, size * 0.39, dep - 0.1)
      gpu.draw(
        face,
        a,
        y - size * (0.43 + (active ? 0.041 : 0.012) * Math.sin(t * (active ? 9 : 2) + phase)),
        size * 0.81,
        size,
        dep + 0.03,
        1.07 + (phase % 13) * 0.033,
      )
      if (s[16] < 1700 && dep < 0) {
        c.fillStyle = '#ff4d30cf'
        c.fillRect(a + (face === 18 ? -0.08 : face === 19 ? 0.12 : 0) * size - 1, y - size * 0.78, 2, 1.35)
      }
    }
    gpu.end(daylight)
    drawWeather(t)
    drawEvents(dt)
    highlight()
    if (aim && aim.until > performance.now())
      ellipse(c, ...project(aim.x, aim.z), 0.48 * scale, '#9affdc', true)
  }
  reset()
  return {
    pictures,
    point,
    project,
    render,
    resize,
    reset,
    move,
    hover(k, x, z, ok, id) {
      if (k !== hovered?.k) dirty = true
      hovered = { k, x, z, ok, id }
    },
    refresh() {
      dirty = true
    },
    mark(x, z) {
      aim = { x, z, until: performance.now() + 1300 }
    },
    pan: (dx, dy) => move(dx / scale, dy / scale / pitch),
    focus: (x = 0, z = 0) => move(x - u, z - v),
    zoomBy(f) {
      zoom = clamp(zoom * f, 0.44, 2.8)
      resize()
    },
    get view() {
      return { u, v, span, scale, pitch }
    },
    hit(x, y) {
      const found = hits
        .filter((h) => Math.abs(h.a - x) < h.w * 0.4 && Math.abs(h.y - y) < h.h * 0.42)
        .sort((a, b) => b.dep - a.dep)
      return found[0]?.id ?? -1
    },
  }
}
