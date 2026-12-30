import { widths } from '../catalog.js'
import { gradient } from '../terrain.js'
import { barrier, channel, random, stat as R, tile, uv } from '../sim.js'

const rubble = new Set([15, 16, 74, 76])
const urban = new Map([
  [6, 'hauler'],
  [7, 'wreck'],
  [26, 'stores'],
  [51, 'ruin'],
  [52, 'ruin'],
  [78, 'block'],
  [79, 'bus'],
])

function scenery(row, region) {
  const [k, x, z, w, h, , key] = row
  if (rubble.has(k)) {
    const type = region === 3 ? 5 : k === 76 ? 3 : k === 15 ? 0 : 1 + (key % 2)
    const size = Math.min(1.39, 0.42 + h * 0.539)
    const height = (k === 76 ? 1.58 : 0.89) + 0.235 * Math.cos(z * 52.77)
    const tone = (region === 1 ? 1.142 : k === 76 ? 0.92 : 0.837) * (0.935 + 0.165 * Math.sin(x * 73.4))
    return { name: 'stone' + type, x, z, lift: -0.038, size, yaw: x * 11.34, height, tone }
  }
  const name = urban.get(k)
  if (!name) return
  let size = Math.abs(h)
  if (name === 'stores') size *= 1.22
  else if (name === 'hauler' || name === 'bus') size *= 0.552
  else if (name === 'wreck') size *= 0.626
  else size *= 0.426
  return {
    name,
    x,
    z,
    lift: 0,
    size,
    yaw: key === undefined ? (w > 0 ? 0.03 : Math.PI * 0.69) : Math.round(x * 2) * 0.491,
    height: 1,
    tone: 0.844,
  }
}

// The old wreck sprites were painted over the road shoulder. Place the
// physical chassis entirely on free ground, away from ledges and the deck.
// These are incidental props, so construction always takes precedence.
function park(g, item, parked) {
  const { x, z, yaw, size } = item
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  for (let i = 0; i < 136; i++) {
    const step = i === 0 ? 0 : 0.247 * Math.sqrt(i)
    const a = x + step * Math.cos(i * 2.39996),
      b = z + step * Math.sin(i * 2.39996)
    if (parked.some((q) => Math.hypot(q.x - a, q.z - b) < (q.size + size) * 0.954)) continue
    const occupied = new Set()
    for (const u of [-0.51, 0, 0.51])
      for (const v of [-0.9, -0.45, 0, 0.45, 0.9]) {
        occupied.add(tile(a + (cos * u + sin * v) * size, b + (cos * v - sin * u) * size))
      }
    if ([...occupied].some((p) => g.owner[p] >= 0 || g.terrain[p] || g.supplies[p])) continue
    item.x = a
    item.z = b
    item.plot = [...occupied]
    parked.push(item)
    return true
  }
  return false
}

// Heightfield only rises on occupied terrain. Walkable tiles, building
// footprints and the final pixel-to-tile pick all stay on the simulation plane.
function ridges(terrain, seed, region) {
  const rng = random(seed ^ 137813)
  const subdiv = 4,
    n = 59 * subdiv + 1
  const heights = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const cx = i / subdiv - 0.5,
        cz = j / subdiv - 0.5
      let density = 0
      for (let z = Math.floor(cz); z <= Math.ceil(cz); z++) {
        for (let x = Math.floor(cx); x <= Math.ceil(cx); x++) {
          if (x < 0 || x >= 59 || z < 0 || z >= 59) continue
          const blocked = terrain[z * 59 + x]
          const gain = (1 - Math.abs(x - cx)) * (1 - Math.abs(z - cz))
          density += gain * (blocked === 3 ? 1 : blocked === 2 ? 0.64 : 0)
        }
      }
      const slope = Math.max(0, density - 0.34)
      heights[j * n + i] = slope * (0.34 + 0.24 * rng() + 0.14 * Math.sin(0.29 * i + 0.08 * j))
    }
  const points = [],
    indices = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const id = j * n + i
      const x = i / subdiv - 29.5,
        z = j / subdiv - 29.5
      const y = heights[id]
      points.push(x, y, z, 0, region === 2 ? 0.82 : 1)
      if (i < n - 1 && j < n - 1 && y + heights[id + 1] + heights[id + n] + heights[id + n + 1] > 0.001) {
        indices.push(id, id + n, id + 1, id + 1, id + n, id + n + 1)
      }
    }
  return { points, indices }
}

// The channel and its shadowed banks share the seed/legacy equation in sim.js.
// Coordinates 4 and 5 carry distance across and along the water.
function river(bank, seed, region) {
  const rng = random(seed ^ 849657)
  const banks = { points: [], indices: [] },
    water = { points: [], indices: [] },
    stones = []
  if (region === 2) return { banks, water, stones }
  const width = region === 1 ? 1.48 : 1.61
  const halfSpan = 28
  const stride = 0.18
  for (let j = 0; j < Math.floor((2 * halfSpan) / stride); j++) {
    const v = -halfSpan + j * stride
    const center = bank(v)
    const rip = 0.056 * Math.cos(v * 3.1) + rng() * 0.047
    for (const sign of [-1, 1]) {
      const edge = width + sign * rip
      const [x, z] = uv(center + sign * edge, v)
      water.points.push(x, -0.082, z, sign, v)
      const base = banks.points.length / 5
      for (const [offset, h] of [
        [-0.27, -0.125],
        [-0.07, -0.076],
        [0.12, 0.036 + rng() * 0.089],
        [0.29, 0.066],
        [0.55, 0],
      ]) {
        const [x, z] = uv(center + sign * (edge + offset), v)
        banks.points.push(x, h, z, offset, 0)
      }
      if (rng() < 0.48 && Math.abs(v) > 1.14) stones.push([x, z, rng() * 6, 0.32 + rng() * 0.694])
      if (j > 0) {
        for (let i = base; i < base + 4; i++) banks.indices.push(i - 10, i, i - 9, i - 9, i, i + 1)
      }
    }
    if (j > 0) water.indices.push(j * 2 - 2, j * 2, j * 2 - 1, j * 2 - 1, j * 2, j * 2 + 1)
  }
  return { banks, water, stones }
}

export function landscape(g, map, cast) {
  const region = g.s[R.region],
    seed = g.seed
  const bank = channel(seed, !g.s[R.geography])
  const { banks, water, stones } = river(bank, seed, region)
  const props = new Map(),
    parked = []
  for (const row of map.decor) {
    const item = scenery(row, region)
    if (!item) continue
    if (row[6] === undefined && item.name !== 'stores' && !park(g, item, parked)) continue
    props.set(row, item)
  }
  const mask = g.terrain.slice()
  // Bake contact shade in world coordinates, not in the camera viewport.
  // Updating the cache at dusk keeps the treeline shadow moving with the sun.
  const markings = document.createElement('canvas')
  markings.width = markings.height = 1280
  const ink = markings.getContext('2d')
  const surface = {
    banks,
    water,
    hills: ridges(mask, seed, region),
    paper: map.paper,
    bridge: map.crossing,
    markings,
    revision: 0,
  }
  const lots = g.owner.slice()
  let sun
  function paint(angle) {
    const stamp = Math.round(angle * 4) / 4
    let dirty = stamp !== sun
    if (!dirty)
      for (let i = 0; i < lots.length; i++) {
        if (lots[i] !== g.owner[i]) {
          dirty = true
          break
        }
      }
    if (!dirty) return
    lots.set(g.owner)
    sun = stamp
    surface.revision++
    ink.save()
    ink.clearRect(0, 0, 1280, 1280)
    ink.translate(640, 640)
    ink.scale(20, 20)
    ink.save()
    ink.rotate(-Math.PI / 4)
    for (const row of map.decor) {
      const [k, x, z, w, h, off, key] = row
      if (props.has(row) || (key !== undefined && !g.terrain[key])) continue
      cast(ink, k, (x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2, w, h, off, 1, stamp, region === 1)
    }
    ink.restore()
    for (let j = 0; j < g.s[17] * 7; j += 7) {
      if (g.b[j + 3] <= 0) continue
      const k = g.b[j],
        x = g.bf[j + 1],
        z = g.bf[j + 2]
      gradient(ink, x, z, widths[k] * 0.59, region === 1 ? '#112032b2' : '#03080cb5')
      gradient(ink, x, z, widths[k] * 0.42, '#030709b9')
      if (!barrier(k)) {
        gradient(ink, x + 0.2, z + 0.48, k === 0 ? 2.3 : 1.4, '#ff8c263e')
        if (!k) gradient(ink, x, z, 4.6, '#ff91341f')
      }
    }
    ink.restore()
  }
  function update() {
    // Clearing land changes the geometry and its shadows, even when paused.
    for (let i = 0; i < mask.length; i++)
      if (mask[i] !== g.terrain[i]) {
        mask.set(g.terrain)
        sun = undefined
        surface.hills = ridges(mask, seed, region)
        break
      }
  }
  function collect(scene, scale, fast, day, angle) {
    update()
    paint(angle)
    const visible = scene.visible
    const small = fast || scale < 28
    for (const [row, p] of props) {
      if (row[6] !== undefined && !g.terrain[row[6]]) continue
      if (!visible(p.x, p.z, 3.7)) continue
      if (p.plot?.some((i) => g.owner[i] >= 0)) continue
      if (p.name === 'stores' && g.owner[tile(p.x, p.z)] >= 0) continue
      const low = small && p.name.startsWith('stone') && p.name !== 'stone3'
      scene.add(
        low ? 'scree' : p.name,
        p.x,
        p.lift,
        p.z,
        p.yaw,
        p.size,
        0,
        low ? p.height * 1.26 : p.height,
        p.tone,
      )
      if (p.name === 'stores')
        scene.lights.bulb(p.x, p.size * 0.69, p.z, 0.37, 1, 0.51, 0.18, 0.49 * (1 - 0.54 * day))
    }
    if (map.crossing) {
      const [x, z] = map.crossing
      if (visible(x, z, 5)) {
        scene.add('bridge', x, 0, z, Math.PI / 4)
        for (const a of [-2.46, 2.46])
          for (const b of [-0.919, 0.919]) {
            const [i, j] = uv(a, b)
            scene.lights.bulb(x + i, 1.39, z + j, 0.712, 1, 0.53, 0.19, 0.747 - 0.45 * day)
          }
      }
      if (!small)
        for (const [a, b, yaw, size] of stones) {
          if (visible(a, b, 1.1)) scene.add('shore', a, 0.031, b, yaw, size, 0, 0.87, 0.88)
        }
    }
  }
  return { surface, collect, modeled: (row) => props.has(row) }
}
