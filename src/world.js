import { projectiles } from './hybrid/ordnance.js'
import { pick } from './hybrid/pick.js'
import { library } from './hybrid/library.js'
import { landscape } from './hybrid/landscape.js'
import { motorPool } from './hybrid/vehicle.js'
import { colony } from './hybrid/colony.js'
import { plannedJoin, towerBarrier, wallShape } from './walls.js'
import { plotSites } from './rebuild.js'
import { gunMap } from './coverage.js'
import { observationMap } from './visibility.js'
import { drawRescue } from './rescue.js'
import { activity } from './activity.js'
import { prefs } from './preferences.js'
import { sunlight, wallShadow } from './shadows.js'
import { SUPPORT, CLEAR, types as baseTypes, widths, heights as baseHeights, offsets } from './catalog.js'
import {
  atlases,
  atlasFor,
  shadow,
  crops,
  upgradeArt,
  march,
  heading,
  vehicles,
  infectedStride,
  aspects,
  supplyArt,
  settlements,
} from './art.js'
import { uv, tile, barrier, stat as R } from './sim.js'
import { bridge } from './bridge.js'
import { gradient, paintTerrain } from './terrain.js'
import { battlefield } from './effects.js'
import { weather } from './weather.js'
import { renderer, webGL } from './renderer.js'
const elevation = 0.604,
  half = Math.SQRT1_2,
  pi = Math.PI
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export async function makeWorld(canvas, g) {
  let modelError
  function requestModels() {
    return library().catch((error) => {
      modelError = error
      console.warn('3D assets unavailable, using illustrations.', error)
    })
  }
  // Fetch the geometry alongside the illustrated atlases, but let a
  // device with WebGL disabled or 3D switched off skip it entirely.
  const gl = webGL(canvas)
  const pending = gl && prefs.hybrid && requestModels()
  const images = await Promise.all(
    [...atlases, 'soil', 'ground'].map(async (n) => {
      const im = new Image()
      const path = '/art/' + n + '.webp'
      im.src = globalThis.lastlightAssets?.[path] ?? path
      await im.decode()
      return im
    }),
  )
  let gpu = renderer(canvas, images.slice(0, atlases.length), gl)
  let data = await pending,
    scene,
    models
  function loadScene() {
    try {
      scene = data && gpu.models?.(data)
    } catch (error) {
      scene = null
      modelError = error
      console.warn('3D renderer unavailable, using illustrations.', error)
    }
    models = prefs.hybrid ? scene : null
  }
  loadScene()
  function sprite(c, k, x, y, w, h) {
    c.drawImage(images[atlasFor(k)], ...crops[k], x - w / 2, y - h / 2, w, h)
  }
  const cast = sunlight(sprite)
  // Only sample a wall silhouette on a click. Its transparent corners
  // must not intercept a neighboring tile, especially on diagonal runs.
  const masks = new Map()
  function hitSprite({ art, a, y, w, h }, px, py) {
    const dx = (px - a) / w,
      dy = (py - y) / h
    if (!art.mesh) return Math.abs(dx) < 0.4 && Math.abs(dy) < 0.42
    if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) return false
    const n = 96
    if (!masks.has(art.cell)) {
      const mask = document.createElement('canvas')
      mask.width = mask.height = n
      const ctx = mask.getContext('2d')
      sprite(ctx, art.cell, n / 2, n / 2, n, n)
      masks.set(art.cell, ctx.getImageData(0, 0, n, n).data)
    }
    const pixel = Math.floor((0.5 + dx * art.side) * n) + n * Math.floor((0.5 + dy) * n)
    return masks.get(art.cell)[pixel * 4 + 3] >= 46
  }
  const portraits = new Map()
  function portrait(k) {
    if (portraits.has(k)) return portraits.get(k)
    const icon = document.createElement('canvas')
    icon.width = icon.height = 168
    const ratio = aspects[k]
    sprite(icon.getContext('2d'), k, 84, 84, 166 * Math.min(ratio, 1), 166 * Math.min(1 / ratio, 1))
    const data = icon.toDataURL()
    portraits.set(k, data)
    return data
  }
  const types = baseTypes.slice(),
    heights = baseHeights.slice()
  const pictures = types.map(portrait)
  const ground = document.querySelector('#ground'),
    fx = document.querySelector('#fx')
  const base = ground.getContext('2d'),
    c = fx.getContext('2d')
  const shadeMap = observationMap(g)
  const coverage = gunMap(g, project)
  const drawWeather = weather(g, c)
  const workers = activity(g, project)
  const occupied = new Uint8Array(512 * 512)
  const vehicleDirections = new Int8Array(256).fill(-1)
  let width,
    height,
    span,
    scale,
    dpr,
    zoom = 1,
    turn = 0,
    pitch = elevation,
    right = half,
    forward = half,
    spinX = 1,
    spinZ = 0,
    u = 0,
    v = 0,
    daylight = 1,
    sunAngle = 1,
    saving = prefs.quality === 'fast',
    survey = false,
    cinema = false,
    dirty = true,
    map,
    land,
    hovered,
    plan,
    hits = [],
    aim
  const groundPoint = (a, b) => [a * right + b * forward, b * right - a * forward]
  const east = (x, z) => right * x - forward * z
  const depth = (x, z) => forward * x + right * z
  function rotate(angle, tilt = 0) {
    const [x, z] = groundPoint(u, v)
    turn = models ? Math.atan2(Math.sin(turn + angle), Math.cos(turn + angle)) : 0
    if (Math.abs(turn) < 0.00001) turn = 0
    pitch = models ? clamp(pitch + tilt, 0.355, 0.81) : elevation
    right = turn ? Math.cos(pi / 4 + turn) : half
    forward = turn ? Math.sin(pi / 4 + turn) : half
    spinX = Math.cos(turn)
    spinZ = Math.sin(turn)
    u = east(x, z)
    v = depth(x, z)
    project.right = right
    project.forward = forward
    project.vertical = Math.sqrt(1 - pitch * pitch)
    project.pitch = pitch
    dirty = true
  }
  function move(dx, dz) {
    // Clamp in world coordinates so all four map corners can be inspected.
    const [x, z] = groundPoint(u + dx, v + dz).map((n) => clamp(n, -29, 29))
    u = east(x, z)
    v = depth(x, z)
    dirty = true
  }
  function resize() {
    width = innerWidth
    height = innerHeight
    // Full detail also supersamples on 1x displays. Limit the backing buffers
    // on high-DPI devices, especially when WebGL shares RAM with the CPU.
    const full = prefs.quality === 'full' && !!models
    const density = saving
      ? Math.min(devicePixelRatio, 0.76)
      : full
        ? clamp(devicePixelRatio, 1.5, 2)
        : Math.min(devicePixelRatio, 1.6)
    dpr = Math.min(density, Math.sqrt(8_300_000 / (width * height)), 8192 / Math.max(width, height))
    for (const el of [canvas, fx, ground]) {
      if (el.width !== Math.round(width * dpr)) el.width = Math.round(width * dpr)
      if (el.height !== Math.round(height * dpr)) el.height = Math.round(height * dpr)
    }
    span = Math.max(width < 700 ? 20 : 27, (18.8 * width) / height) / zoom
    scale = width / span
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    base.setTransform(dpr, 0, 0, dpr, 0, 0)
    dirty = true
  }
  function reset(keepCamera = false) {
    const local = settlements[g.s[R.region]]
    for (let k = 0; k < 3; k++) {
      types[k] = local.cell + k
      heights[k] = local.heights[k]
      pictures[k] = portrait(types[k])
    }
    map = paintTerrain(g, images.at(-2), images.at(-1))
    land = scene ? landscape(g, map, cast) : null
    if (!keepCamera) {
      rotate(-turn, elevation - pitch)
      u = 0
      v = -0.37
      zoom = 1
    }
    workers.rebuild()
    combat.reset()
    buildings.reset()
    motors.reset()
    vehicleDirections.fill(-1)
    plan = null
    aim = null
    daylight = Math.min(1, g.s[9] / 270)
    resize()
  }
  function point(x, y) {
    return groundPoint(u + (x - width / 2) / scale, v + (y - height / 2) / (scale * pitch))
  }
  function project(x, z, h = 0) {
    return [width / 2 + (east(x, z) - u) * scale, height / 2 + ((depth(x, z) - v) * pitch - h) * scale]
  }
  project.depth = depth
  project.east = east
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
  function appearance(k, x, z, tier = 1) {
    const shape = wallShape(g, k, x, z, tier, plan)
    if (shape) return shape
    const upgrade = upgradeArt(k, tier)
    return {
      cell: upgrade?.[0] ?? types[k],
      width: widths[k],
      height: upgrade?.[1] ?? heights[k],
      offset: offsets[k],
      side: k === 6 && x < z ? -1 : 1,
      footing: k === 6 ? towerBarrier(g, x, z, tier, plan) : undefined,
    }
  }
  function redraw() {
    dirty = false
    base.fillStyle = '#0c191d'
    base.fillRect(0, 0, width, height)
    const a = scale / 64
    base.save()
    base.translate(width / 2 - u * scale, height / 2 - v * scale * pitch)
    base.transform(a * right, a * forward * pitch, -a * forward, a * right * pitch, 0, 0)
    base.drawImage(map.paper, -2048, -2048)
    base.restore()
    const frost = g.s[R.region] === 1
    for (const row of map.decor) {
      const [cell, x, z, w, h, off, p] = row
      if (p !== undefined && !g.terrain[p]) continue
      const [a, b] = project(x, z)
      if (a + 4 * scale < 0 || a - 4 * scale > width || b + 3 * scale < 0 || b - 3 * scale > height) continue
      cast(base, cell, a, b, w * scale, h * scale, off, daylight, sunAngle, frost)
    }
    const wallShade = new Path2D()
    for (let i = 0; i < g.s[17] * 7; i += 7) {
      if (g.b[i + 3] <= 0) continue
      const k = g.b[i],
        wx = g.bf[i + 1],
        wz = g.bf[i + 2],
        [x, y] = project(wx, wz)
      if (x + scale * 6 < 0 || x - scale * 6 > width || y + scale * 4 < 0 || y - scale * 4 > height) continue
      const art = appearance(k, wx, wz, g.b[i + 5])
      if (art.footing) wallShadow(wallShade, art.footing, wx, wz, project, scale, sunAngle)
      if (art.top) wallShadow(wallShade, art, wx, wz, project, scale, sunAngle)
      else
        cast(
          base,
          art.cell,
          x,
          y,
          art.width * scale * art.side,
          art.height * scale,
          art.offset,
          daylight,
          sunAngle,
          frost,
        )
      base.save()
      base.translate(x, y)
      base.scale(1, pitch)
      const radius = scale * widths[k]
      gradient(base, 0, 0, radius * 0.59, frost ? '#112032b2' : '#03080cb5')
      gradient(base, 0, 0, radius * 0.42, '#030709b9')
      if (!barrier(k)) {
        base.globalAlpha = 0.4 + 0.6 * (1 - daylight)
        gradient(base, -0.22 * scale, 0.45 * scale, scale * (k === 0 ? 2.3 : 1.4), '#ff8c263e')
        if (k === 0) gradient(base, 0, 0, scale * 4.6, '#ff91341f')
      }
      base.restore()
    }
    base.save()
    base.globalAlpha = daylight * (frost ? 0.28 : 0.36)
    base.filter = 'blur(' + Math.min(3, scale * dpr * 0.027) + 'px)'
    base.fillStyle = '#101e2e'
    base.fill(wallShade)
    base.restore()
    base.fillStyle = '#08152a'
    base.globalAlpha = (1 - daylight) * 0.65
    base.fillRect(0, 0, width, height)
    base.globalAlpha = 1
    if (map.crossing) bridge(base, project, scale, map.crossing, daylight, frost)
    if (!cinema && hovered?.k > 0 && hovered.k < SUPPORT) {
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
    if (prefs.gentle) {
      c.save()
      c.globalAlpha *= 0.38
    }
    gradient(c, x, y, r, col)
    if (prefs.gentle) c.restore()
    c.globalCompositeOperation = 'source-over'
  }
  const combat = battlefield(g, c, project, ellipse, flash, pitch, sprite)
  const buildings = colony(g, c, project, combat)
  const motors = motorPool(project, combat)
  function buildingFX(k, x, y, w, h, t, i, selected, model) {
    if (!model) {
      if (k === 0) {
        const [sx, sy] = settlements[g.s[R.region]].beacon
        flash(
          x + sx * w,
          y + sy * h,
          scale * 0.64,
          '#ff1800' + (125 + Math.round(Math.sin(t * 5) * 109)).toString(16).padStart(2, '0'),
        )
        for (let dir of [-1, 1]) flash(x + w * dir * 0.37, y - h * 0.073, scale * 0.8, '#ff9b43aa')
        flash(x, y + h * 0.049, scale * 1.54, '#ff871933')
      } else if (k === 6 || (k === 24 && g.s[R.power] >= 0)) {
        combat.searchlight(g.bf[i + 1], g.bf[i + 2], t, daylight, k === 24)
      } else if (k === 42) {
        combat.searchlight(g.bf[i + 1], g.bf[i + 2], t, daylight, false, [x + w * 0.25, y - h * 0.27])
        flash(x - w * 0.08, y - h * 0.44, scale * 0.25, '#ff4b2288')
      } else if (k === 43 && g.s[R.power] >= 0) {
        flash(x - w * 0.2, y + h * 0.14, scale * 0.91, '#ffb73582')
        const welding = Math.sin(t * 3 + i) > 0.78 && Math.sin(t * 39) > 0.19
        if (welding) flash(x - w * 0.13, y + h * 0.25, scale * 0.6, '#7bdeffbb')
      } else if (k === 21 && g.s[R.power] >= 0) {
        flash(x, y - h * 0.35, 0.49 * scale, '#48bbffc4')
        flash(x, y - h * 0.35, 0.22 * scale, '#d9fbffd8')
      } else if (k === 38 && g.s[R.power] >= 0) {
        if (t % 1.6 < 0.28) flash(x, y - h * 0.47, 0.48 * scale, '#ff4305cc')
      } else if (k === 20) {
        if ((t + 0.17 * i) % 1.25 < 0.22) flash(x, y, 0.17 * scale, '#ff1700ef')
      } else if (k === 2) {
        flash(x, y + h * 0.015, w * 0.51, '#ffb33d32')
      } else if (k === 1 || k === 3 || [9, 10, 14, 29, 39].includes(k)) {
        flash(x + (k === 1 ? -0.15 : 0.14) * w, y + 0.067 * h, scale * 0.71, '#ff82225d')
        const chimney = k === 1 && g.b[i + 5] === 1 ? [0.187, -0.183, 0.21, -0.15][g.s[R.region]] : 0.187
        const smokes = k !== 1 || g.s[R.region] !== 2 || g.b[i + 5] > 1
        for (let j = 0; smokes && j < 8; j++) {
          const f = (t * 0.27 + j / 8 + i * 0.44) % 1
          c.globalAlpha = Math.sin(f * pi) * 0.49
          gradient(
            c,
            x + (k === 1 ? chimney : -0.078) * w + scale * (f * f * 0.84 + 0.08 * Math.sin(t + 6 * f)),
            y - h * 0.33 - scale * f * 1.47,
            (0.12 + 0.36 * f) * scale,
            '#abb4b883',
          )
        }
        c.globalAlpha = 1
      }
      if (k > 6 && !barrier(k) && ![8, 21, 24, 38, 37].includes(k)) flash(x, y, 0.68 * scale, '#ff984430')
      if (g.b[i + 5] === 3 && !barrier(k)) {
        flash(x - 0.19 * w, y + 0.052 * h, scale * 0.39, '#ffd38070')
        if (k === 6 || k === 23 || k === 22) {
          const sign = g.bf[i + 1] < g.bf[i + 2] ? -1 : 1
          const pulse = Math.max(0, Math.sin(t * 4 + i))
          c.globalAlpha = pulse
          flash(x - sign * 0.22 * w, y - 0.35 * h, scale * 0.21, '#fa330bae')
          c.globalAlpha = 1
        }
      }
    }
    const ratio = g.b[i + 3] / g.b[i + 4]
    if (ratio < 0.4) combat.damage(x, y, Math.min(0.74 * scale, w * 0.42), t + i * 0.31)
    if (!cinema && (selected || ratio < 1)) {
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
  function cell(x, z, side, color, edge) {
    const r = side * 0.5
    c.beginPath()
    c.moveTo(...project(x - r, z - r))
    c.lineTo(...project(x + r, z - r))
    c.lineTo(...project(x + r, z + r))
    c.lineTo(...project(x - r, z + r))
    c.closePath()
    c.fillStyle = color
    c.fill()
    if (edge) {
      c.lineWidth = 1.6
      c.strokeStyle = edge
      c.stroke()
    }
  }
  function surveyWork(t) {
    if (survey) {
      for (let p = 0; p < g.noise.length; p++) {
        const n = g.noise[p]
        if (!n || (g.s[R.fog] && g.vision[p] < 2)) continue
        c.globalAlpha = Math.min(0.62, 0.11 + n / 225)
        cell((p % 59) - 29, Math.floor(p / 59) - 29, 1, n >= 70 ? '#fb452c' : '#ffc453')
      }
      c.globalAlpha = 1
    }
    for (const slot of [R.jobs, R.jobs + 2]) {
      const p = g.s[slot] - 1
      if (p < 0) continue
      const x = (p % 59) - 29,
        z = Math.floor(p / 59) - 29
      cell(x, z, 3, '#e183223a', '#ffa251')
      const [a, b] = project(x, z, 1.5)
      if (g.s[9] > 0) {
        for (let i = 0; i < 7; i++) {
          const f = (i / 7 + t * 0.61) % 1
          c.globalAlpha = 0.47 * Math.sin(Math.PI * f)
          gradient(
            c,
            a + scale * (Math.cos(i * 11) + f * 0.6),
            b + scale * (1.4 - f * 1.42),
            scale * (0.45 + 0.43 * f),
            '#e0b07b97',
          )
        }
        c.globalAlpha = 1
      }
      c.fillStyle = '#151412'
      c.fillRect(a - 29, b - 4, 58, 8)
      c.fillStyle = '#ffcb6b'
      c.fillRect(a - 27, b - 2, 54 * (1 - g.s[slot + 1] / 160), 4)
    }
  }
  function highlight(ghost) {
    if (!hovered || (!hovered.k && hovered.id < 0)) return
    const { k, x, z, ok, id } = hovered
    if (k === CLEAR) {
      const shade = ok ? '#ffce6d' : '#ff6544'
      cell(x, z, 3, shade + '24', shade)
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          if (
            Math.max(Math.abs(x + i), Math.abs(z + j)) <= 29 &&
            [2, 3].includes(g.terrain[tile(x + i, z + j)])
          )
            cell(x + i, z + j, 1, shade + '55')
        }
      return
    }
    if (k >= SUPPORT) {
      if (!ok) {
        if (Math.max(Math.abs(x), Math.abs(z)) <= 29) cell(x, z, 1, '#d0353061', '#ff7961')
        return
      }
      if (k === SUPPORT) combat.salvo(x, z)
      else if (k === SUPPORT + 1) {
        ellipse(c, ...project(x, z), g.fireRadius * scale, '#ff3c202e')
        ellipse(c, ...project(x, z), g.fireRadius * scale, '#ff7951', true)
      } else combat.target(k - SUPPORT - 2, x, z)
      return
    }
    const n = g.spec[k]?.[6] || 1,
      kind = id >= 0 ? g.b[id * 7] : k
    const [a, b] =
      id >= 0 ? project(g.bf[id * 7 + 1], g.bf[id * 7 + 2]) : project(x + (n - 1) / 2, z + (n - 1) / 2)
    const level = id >= 0 ? g.b[id * 7 + 5] : 1
    const range =
      g.call(46, kind, level) / 100 ||
      (kind === 24 ? 6.2 + level * 0.6 : kind === 42 ? g.sight(kind, level) : kind === 38 ? 13 : 0)
    if (g.s[R.fog] && (k > 0 || id >= 0)) {
      const sight = g.sight(kind, level)
      c.save()
      c.setLineDash([6, 7])
      ellipse(c, a, b, sight * scale, '#71ddccbb', true)
      c.restore()
    }
    if (range || id >= 0) {
      const r = range || g.spec[kind][6] * 0.76
      ellipse(c, a, b, r * scale, '#ffdc8915')
      ellipse(c, a, b, r * scale, '#ffdc89', true)
    }
    if (k > 0 && k < SUPPORT) {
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
      if (!ghost) return
      function part(art) {
        const h = art.height * scale
        c.save()
        c.globalAlpha = 0.76
        c.translate(a, b - h * art.offset)
        c.scale(art.side, 1)
        sprite(c, art.cell, 0, 0, art.width * scale, h)
        c.restore()
      }
      if (ghost.footing) part(ghost.footing)
      part(ghost)
    }
  }
  function render(dt, selectionPreview, building, t, alpha = 0) {
    const { s, b, bf, uf, ef, e } = g
    const goal = s[9] === 0 ? 0 : Math.min(1, s[9] / 270)
    if (Math.abs(goal - daylight) > 0.01) {
      daylight += (goal - daylight) * Math.min(1, dt * 3)
      dirty = true
    }
    const angle = Math.round((s[9] / 900 - 1) * 80) / 80
    if (angle !== sunAngle) {
      sunAngle = angle
      dirty = true
    }
    if (dirty && !models) redraw()
    c.clearRect(0, 0, width, height)
    combat.begin(scale, t)
    combat.aftermath(gpu)
    const camera = {
      u,
      v,
      dx: width / (scale * 2),
      dy: height / (scale * 2),
      right,
      forward,
      pitch,
      day: daylight,
      angle: sunAngle,
      region: g.s[R.region],
      fast: saving,
      grid: !cinema && hovered?.k > 0 && hovered.k < SUPPORT,
      surface: land?.surface,
      time: prefs.gentle ? 0 : t,
      full: prefs.quality === 'full',
    }
    // Dragging immediately commits the tile under the pointer. Keep its
    // actual join visible instead of drawing another barrier over it.
    const barrierOccupied =
      camera.grid &&
      barrier(hovered.k) &&
      Math.max(Math.abs(hovered.x), Math.abs(hovered.z)) <= 29 &&
      g.owner[tile(hovered.x, hovered.z)] >= 0
    const ghost = camera.grid && !barrierOccupied && appearance(hovered.k, hovered.x, hovered.z)
    if (models) {
      models.begin(camera)
      land.collect(models, scale, saving, daylight, sunAngle)
      if (ghost) camera.preview = buildings.preview(models, hovered, ghost)
    }
    for (const row of map.decor) {
      if (models && land.modeled(row)) continue
      const [k, x, z, w, h, off, p] = row
      if (p !== undefined && g.terrain[p] === 0) continue
      const a = width / 2 + (east(x, z) - u) * scale,
        dep = depth(x, z)
      const y = height / 2 + ((dep - v) * pitch - h * off) * scale
      gpu.draw(k, a, y, w * scale, h * scale, dep, k < 9 || k === 26 ? 1 : 0.92)
    }
    for (let p = 0; p < g.supplies.length; p++) {
      const loot = g.supplies[p]
      if (!loot || (s[R.fog] && !g.vision[p])) continue
      const x = (p % 59) - 29,
        z = Math.floor(p / 59) - 29,
        [a, b] = project(x, z)
      if (
        models
          ? !models.visible(x, z, 3)
          : a < -2 * scale || a > width + 2 * scale || b < -scale || b > height + 3 * scale
      )
        continue
      const ruin = loot === 4 || s[R.region] === 3,
        k = ruin ? (p % 2 ? 51 : 52) : supplyArt[loot]
      const h = scale * (ruin ? 2 : 0.93)
      gpu.draw(shadow, a, b, h * 1.22, h * 0.53, depth(x, z) - 0.1)
      if (models) {
        if (ruin) models.add(p % 2 ? 'ruin' : 'block', x, 0, z, p * 0.419, 0.897)
        if (loot !== 4)
          models.add(
            'cache' + loot,
            x + (ruin ? 0.59 : 0),
            0,
            z + (ruin ? 0.52 : 0),
            p * 0.632,
            1,
            0,
            1,
            1.17,
          )
      } else gpu.draw(k, a, b - h * 0.3, h * 1.15, h, depth(x, z), 1.04)
      if (!models && ruin && loot !== 4)
        gpu.draw(
          supplyArt[loot],
          a + scale * 0.4,
          b + scale * 0.07,
          scale * 0.98,
          scale * 0.91,
          depth(x, z) + 0.09,
          1.34,
        )
      if (cinema) continue
      const y = b - h * 0.87 - 8 + 2 * Math.sin(3 * t + p)
      flash(a, y, 14, '#ffa93c96')
      c.save()
      c.translate(a, y)
      c.rotate(Math.PI / 4)
      c.fillStyle = '#2b1e12'
      c.fillRect(-5, -5, 10, 10)
      c.strokeStyle = '#ffeeab'
      c.lineWidth = 1.2
      c.strokeRect(-5, -5, 10, 10)
      c.fillStyle = '#ffb553'
      c.fillRect(-2.3, -2.3, 4.6, 4.6)
      c.restore()
    }
    const tick = s[15] + alpha
    workers.draw(gpu, scale, tick)
    hits = []
    for (let i = 0; i < s[17] * 7; i += 7) {
      if (b[i + 3] <= 0) continue
      const k = b[i],
        x = bf[i + 1],
        z = bf[i + 2],
        [a, foot] = project(x, z)
      const tier = b[i + 5],
        art = appearance(k, x, z, tier)
      const w = art.width * scale,
        h = art.height * scale,
        y = foot - h * art.offset
      if (models ? !models.visible(x, z, 4.8) : a + w < 0 || a - w > width || y + h < 0 || y - h > height)
        continue
      const dep = depth(x, z)
      const model = buildings.site(models, k, tier, art)
      const baseWall = art.footing
      if (model) {
        if (baseWall) {
          models.add(baseWall.mesh, x, 0, z, baseWall.yaw)
          hits.push({ id: i / 7, model: models.meshes.get(baseWall.mesh), x, z, facing: baseWall.yaw })
        }
        const facing = buildings.facingFor(k, x, z, art)
        const door = buildings.draw(
          models,
          model,
          facing,
          i,
          x,
          z,
          t,
          tick,
          scale,
          daylight,
          workers.traffic[i / 7],
        )
        hits.push({ id: i / 7, model, x, z, facing })
        if (door) hits.push({ id: i / 7, x, z, facing, ...door })
      } else {
        if (baseWall) {
          const size = baseWall.height * scale
          gpu.draw(baseWall.cell, a, foot - size * baseWall.offset, size * baseWall.side, size, dep - 0.02)
        }
        gpu.draw(art.cell, a, y, w * art.side, h, dep, 1.04 + 0.038 * (tier - 1))
        hits.push({ id: i / 7, a, y, w, h, dep, art })
      }
      buildingFX(k, a, y, w, h, t, i, building === i / 7, model)
      if (!cinema && g.priority[i / 7] === 5) {
        const m = y - h * 0.46
        c.fillStyle = '#121616df'
        c.fillRect(a - 8, m - 6, 16, 12)
        c.fillStyle = '#fdbe68'
        c.fillRect(a - 4, m - 4, 3, 8)
        c.fillRect(a + 1, m - 4, 3, 8)
      }
    }
    const marked = aim && aim.until > performance.now()
    for (let i = 0; i < s[18]; i++) {
      const j = i * 6,
        x = uf[j],
        z = uf[j + 1],
        [a, y] = project(x, z)
      const kind = g.roster[i * 5],
        chosen = !cinema && (selectionPreview ? selectionPreview.has(i) : g.roster[i * 5 + 2])
      const path = i * 128,
        goal = g.roster[i * 5 + 3]
      const step = g.paths[path + g.paths[path]] - 1
      const tx = step >= 0 && step + 1 !== goal ? (step % 59) - 29 : uf[j + 4]
      const tz = step >= 0 && step + 1 !== goal ? Math.floor(step / 59) - 29 : uf[j + 5]
      const duty = g.patrol[i * 3 + 2]
      const walking = duty !== 3 && goal && Math.hypot(tx - x, tz - z) > 0.045
      const fire = combat.aim.get(tile(x, z))
      const elapsed = fire ? tick - fire.time : 100
      const dx = fire ? fire.tx - x : walking ? tx - x : x
      const dz = fire ? fire.tz - z : walking ? tz - z : z
      const dir = east(dx, dz)
      const along = depth(dx, dz)
      const moving = walking && kind !== 36 && elapsed > 4
      const stance = Math.abs(dir) > Math.abs(along) * 0.87 ? 135 : along > 0 ? 136 : 137
      let car = null
      if (kind === 36) {
        if (fire && elapsed < 5) vehicleDirections[i] = heading(dx, dz)
        else if (walking) vehicleDirections[i] = heading(tx - x, tz - z)
        else if (vehicleDirections[i] < 0) vehicleDirections[i] = heading(x, z)
        car = vehicles[vehicleDirections[i]]
      } else {
        vehicleDirections[i] = -1
        motors.forget(i)
      }
      const gait = moving
        ? march(kind, spinX * (tx - x) - spinZ * (tz - z), spinZ * (tx - x) + spinX * (tz - z), tick, i)
        : 0
      const cell = car?.cell ?? (moving ? Math.abs(gait) : kind === 7 ? stance : types[kind])
      const heightAtPose = car?.height ?? heights[kind]
      const sw = car?.width ?? (moving || kind === 7 ? heightAtPose * aspects[cell] : widths[kind])
      const facing = car ? 1 : moving ? Math.sign(gait) : dir >= 0 ? 1 : -1
      const recoil = elapsed < 3 ? scale * 0.05 * (1 - elapsed / 3) : 0
      const bob = walking ? (car ? 0.006 : 0.021) * Math.sin(tick * 0.79 + i) : 0
      gpu.draw(
        shadow,
        a + scale * 0.06,
        y,
        scale * (car ? 1.96 : 0.75),
        scale * (car ? 0.85 : 0.33),
        depth(x, z) - 0.08,
      )
      if (car && models) motors.draw(models, i, x, z, tick, walking, tx, tz, fire, chosen, daylight)
      else
        gpu.draw(
          cell,
          a - (car?.u ?? facing) * recoil,
          y - scale * (heightAtPose * (car?.offset ?? offsets[kind]) + bob) - (car?.v ?? 0) * recoil * pitch,
          scale * sw * facing,
          scale * heightAtPose,
          depth(x, z) + 0.1,
          (chosen ? 1.48 : 1.34) + (1 - daylight) * 0.34 + recoil * 0.09,
          1,
          chosen,
        )
      if (car && !models) combat.runningLights(a, y, car, daylight)
      if (cinema) continue
      if ((chosen || marked) && goal) {
        if (duty === 1) {
          const [ax, ay] = project(g.patrolf[i * 3], g.patrolf[i * 3 + 1])
          ellipse(c, ax, ay, Math.max(5, scale * 0.21), '#ffd080', true)
          c.fillStyle = '#ffd080'
          c.fillRect(ax - 1.4, ay - 1.4, 2.8, 2.8)
        }
        // Preview actual waypoints so a route across a bridge is clear.
        c.save()
        c.strokeStyle = duty >= 2 ? '#ffb666cb' : chosen ? '#97f7e4b0' : '#97f7e46e'
        c.lineWidth = 1.45
        c.setLineDash([4, 6])
        c.lineDashOffset = duty === 3 ? 0 : -tick * 1.4
        c.beginPath()
        c.moveTo(a, y)
        for (let n = g.paths[path]; n < 127; n++) {
          const next = g.paths[path + n] - 1
          if (next < 0 || next + 1 === goal) break
          c.lineTo(...project((next % 59) - 29, Math.floor(next / 59) - 29))
        }
        c.lineTo(...project(uf[j + 4], uf[j + 5]))
        c.stroke()
        c.restore()
        ellipse(
          c,
          ...project(uf[j + 4], uf[j + 5]),
          Math.max(3, scale * 0.13),
          duty >= 2 ? '#ffb666ef' : '#abf6e5b0',
          true,
        )
      }
      if (a < -scale || a > width + scale || y < -scale || y > height + scale * 2) continue
      const radius = (kind === 36 ? 0.69 : 0.315) * scale
      if (chosen) ellipse(c, a, y, radius, '#37c9ca39')
      ellipse(c, a, y, radius, chosen ? '#bbfff9' : '#88d0c37d', true)
      const top = y - heights[kind] * scale - 4
      const team = g.roster[i * 5 + 1],
        mute = g.roster[i * 5 + 4]
      const damage = g.u[j + 2] < g.spec[kind][5]
      if (chosen || damage) {
        c.fillStyle = '#071516'
        c.fillRect(a - 13, top - 1, 26, 5)
        c.fillStyle = damage ? '#ffd080' : '#8ee4cf'
        c.fillRect(a - 12, top, (24 * g.u[j + 2]) / g.spec[kind][5], 3)
      }
      // A pennant stays visible when a shelter obscures a soldier.
      const m = chosen || damage ? top - 6 : top + 3
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(a - 4.5, m - 4)
      c.lineTo(a, m - 2)
      c.lineTo(a + 4.5, m - 4)
      c.lineTo(a, m + 1)
      c.closePath()
      c.lineWidth = 2.5
      c.strokeStyle = '#091b22da'
      c.stroke()
      c.fillStyle = duty === 3 ? '#ff774e' : mute ? '#ffbd64' : chosen ? '#dcfff5' : '#75e5d9'
      c.fill()
      if (chosen && team) {
        c.font = 'bold 12px Barlow'
        c.strokeText(team, a - 3.5, m - 6)
        c.fillText(team, a - 3.5, m - 6)
      }
    }
    // Avoid overdrawing dozens of almost exactly coincident bodies in large swarms.
    const packed = s[16] > 3500
    if (packed) occupied.fill(0)
    for (let i = 0; i < s[16]; i++) {
      const j = i * 7,
        x = ef[j] + alpha * ef[j + 4],
        z = ef[j + 1] + alpha * ef[j + 5],
        dep = depth(x, z)
      const a = width / 2 + (east(x, z) - u) * scale,
        y = height / 2 + (dep - v) * scale * pitch
      if (a < -scale || a > width + scale || y < -scale || y > height + scale * 2) continue
      if (s[R.fog] && g.vision[tile(ef[j], ef[j + 1])] !== 2) continue
      if (packed) {
        const slot = (Math.floor((x + 32) * 7) << 9) + Math.floor((z + 32) * 7)
        if (occupied[slot]) continue
        occupied[slot] = 1
      }
      const active = e[j + 6],
        phase = e[j + 3],
        variant = Math.floor(phase / 1000),
        size =
          scale *
          (variant === 1
            ? 1.46
            : variant === 3
              ? 0.92
              : variant === 2
                ? 0.75
                : e[j + 2] > 1
                  ? 0.91
                  : 0.64 + (phase % 7) * 0.018)
      const dx = ef[j + 4],
        dz = ef[j + 5]
      const moving = active && dx * dx + dz * dz > 0.00004
      const gait = moving
        ? infectedStride(variant, spinX * dx - spinZ * dz, spinZ * dx + spinX * dz, tick, phase)
        : 0
      const direction = east(x, z)
      const face = moving
        ? Math.abs(gait)
        : variant
          ? 63 + (variant - 1) * 3 + (dep > 0 ? 1 : Math.abs(direction) < 1.41421 ? 2 : 0)
          : (dep < 0 ? 18 : 21) + (Math.abs(direction) < 1.41421 ? 2 : direction > 0 ? 0 : 1)
      if (s[16] < 6000) gpu.draw(shadow, a + size * 0.1, y, size * 0.9, size * 0.39, dep - 0.1)
      const side = (moving ? gait < 0 : variant && direction > 0) ? -1 : 1
      // The front ranks lean in on the same 16-tick beat as their hit in Blood.
      const attack = !moving && active ? Math.max(0, 1 - Math.abs(((tick + phase + 8) % 16) - 8) / 3) : 0
      const bob = (moving ? 0.017 : active ? 0.027 : 0.012) * Math.sin(tick * (active ? 0.45 : 0.1) + phase)
      const advance = attack * size * (variant === 1 ? 0.16 : 0.12)
      gpu.draw(
        face,
        a + (direction < 0 ? advance : -advance),
        y - size * ((moving ? 0.478 : 0.43) + bob) + (dep < 0 ? 0.45 : -0.45) * advance,
        size * (moving ? aspects[face] : variant ? 0.96 : 0.81) * side,
        size,
        dep + 0.03,
        1.01 + (phase % 13) * 0.036 + (variant ? 0.12 : 0),
      )
      if (s[16] < 1700 && dep < 0 && !variant && !moving) {
        c.fillStyle = '#ff4d30cf'
        c.fillRect(a + (face === 18 ? -0.08 : face === 19 ? 0.12 : 0) * size - 1, y - size * 0.78, 2, 1.35)
      }
    }
    if (s[R.fog]) {
      const [cx, cy] = project(0, 0)
      c.save()
      c.transform(scale * right, scale * forward * pitch, -scale * forward, scale * right * pitch, cx, cy)
      shadeMap(c)
      c.restore()
    }
    drawRescue(g, gpu, c, scale, project, ellipse, flash, tick, prefs.gentle, cinema)
    if (models) projectiles(models, g, alpha)
    try {
      gpu.end(daylight, g.s[R.region], combat.lighting, scale, u, camera, models)
    } catch (error) {
      if (!models) throw error
      modelError = error
      console.warn('3D frame unavailable, using illustrations.', error)
      gpu.recover()
      scene = models = land = null
      zoom = Math.min(zoom, 2.8)
      rotate(0)
      resize()
      return
    }
    drawWeather(t, daylight, width, height)
    combat.draw(dt, alpha, !!models, cinema)
    if (cinema) return
    coverage.draw(c)
    plotSites(g, c, project, cell, scale)
    surveyWork(t)
    highlight(!camera.preview && ghost)
    if (marked) {
      const f = (aim.until - performance.now()) / 1300
      c.globalAlpha = clamp(3 * f, 0, 1)
      ellipse(c, ...project(aim.x, aim.z), (0.45 + 0.6 * f * f) * scale, '#9affdc', true)
      c.globalAlpha = 1
    }
  }
  reset()
  return {
    pictures,
    shadeMap,
    coverage,
    portrait,
    sprite,
    renew() {
      gpu = renderer(canvas, images.slice(0, atlases.length))
      loadScene()
      if (scene && !land) land = landscape(g, map, cast)
      dirty = true
    },
    async style() {
      if (prefs.hybrid && gpu.models && !data && !modelError) {
        data = await requestModels()
        if (!scene) loadScene()
        if (scene && !land) land = landscape(g, map, cast)
      }
      models = prefs.hybrid ? scene : null
      if (!models) zoom = Math.min(zoom, 2.8)
      rotate(0)
      resize()
    },
    rotate,
    standardView() {
      rotate(-turn, elevation - pitch)
      zoom = 1
      resize()
    },
    point,
    project,
    render,
    resize,
    tune(fps, still) {
      // Hysteresis prevents alternating resolutions during a wave. Restore
      // full clarity for tactical pause and between hordes in automatic mode.
      const n = g.s[16]
      const adaptive = prefs.quality === 'auto' && !still && (saving ? n > 950 : n > 2200 && fps < 46)
      const want = prefs.quality === 'fast' || adaptive
      if (want !== saving) {
        saving = want
        resize()
      }
    },
    reset,
    move,
    hover(k, x, z, ok, id) {
      const prior = plan
      if (k !== hovered?.k) dirty = true
      hovered = { k, x, z, ok, id }
      plan = plannedJoin(g, hovered)
      if (prior?.x !== plan?.x || prior?.z !== plan?.z) dirty = true
    },
    cinematic(value) {
      cinema = value
      dirty = true
    },
    survey(value) {
      survey = value
    },
    refresh() {
      workers.rebuild()
      dirty = true
    },
    mark(x, z) {
      aim = { x, z, until: performance.now() + 1300 }
    },
    pan: (dx, dy) => move(dx / scale, dy / scale / pitch),
    focus(a = 0, b = 0) {
      const [x, z] = uv(a, b)
      move(east(x, z) - u, depth(x, z) - v)
    },
    zoomBy(f, px = width / 2, py = height / 2) {
      const prior = scale
      zoom = clamp(zoom * f, 0.32, models ? 6 : 2.8)
      resize()
      move((px - width / 2) * (1 / prior - 1 / scale), ((py - height / 2) * (1 / prior - 1 / scale)) / pitch)
    },
    get view() {
      return {
        u: spinX * u + spinZ * v,
        v: spinX * v - spinZ * u,
        span,
        scale,
        pitch,
        turn,
        saving,
        hybrid: !!models,
        available: !!gpu.models && !modelError,
        modelError,
        backend: gpu.backend + (models ? ' · Hybrid 3D' : gpu.models ? ' · Illustrated' : ''),
      }
    },
    hit(x, y) {
      if (models) return pick(hits, project, ...point(x, y))
      const found = hits.filter((h) => hitSprite(h, x, y)).sort((a, b) => b.dep - a.dep)
      return found[0]?.id ?? -1
    },
  }
}
