import { tile, stat as R } from './sim.js'
import { aspects, shadow } from './art.js'

// Keep civilian sprites on open lanes and friendly gates. Work parties and
// evacuees also use this check when choosing a position beside their target.
export function civilianTile(g, p) {
  const id = g.owner[p]
  return (g.terrain[p] === 0 || g.terrain[p] === 4) && (id < 0 || g.b[id * 7] === 17 || g.b[id * 7] === 40)
}

// Workers are an animation of the existing economy. Trace short footpaths
// between entrances so the carriers never cross a wall or an open river.
export function activity(g, project) {
  const routes = []
  const traffic = new Float32Array(g.b.length / 7)
  const walkable = (p) => civilianTile(g, p)
  function rebuild() {
    routes.length = 0
    const { b, bf } = g
    const entrances = []
    for (let id = 0; id < g.s[17]; id++) {
      const i = id * 7,
        k = b[i]
      if (b[i + 3] <= 0 || ![0, 1, 2, 3, 4, 9, 10, 11, 12, 14, 15, 26, 27, 39].includes(k)) continue
      const half = (g.spec[k][6] - 1) * 0.5
      let door = -1
      for (const [x, z] of [
        [bf[i + 1] + half + 1, bf[i + 2] + half],
        [bf[i + 1] + half, bf[i + 2] + half + 1],
        [bf[i + 1] - half - 1, bf[i + 2] - half],
        [bf[i + 1] - half, bf[i + 2] - half - 1],
      ]) {
        if (Math.abs(x) > 29 || Math.abs(z) > 29) continue
        const p = tile(x, z)
        if (walkable(p)) {
          door = p
          break
        }
      }
      if (door >= 0 && !entrances.includes(door)) entrances.push(door)
      if (entrances.length >= 28) break
    }
    const prev = new Int32Array(3481),
      queue = []
    for (let i = 1; i < entrances.length && routes.length < 13; i++) {
      const start = entrances[i]
      prev.fill(-1)
      prev[start] = start
      queue.length = 0
      queue.push(start)
      let end = -1
      for (let j = 0; j < queue.length && j < 180; j++) {
        const p = queue[j]
        if (j && entrances.indexOf(p) >= 0 && entrances.indexOf(p) < i) {
          end = p
          break
        }
        for (const n of [p - 1, p + 1, p - 59, p + 59]) {
          if (n < 0 || n >= 3481 || Math.abs((n % 59) - (p % 59)) > 1 || prev[n] !== -1 || !walkable(n))
            continue
          prev[n] = p
          queue.push(n)
        }
      }
      if (end < 0) continue
      const path = []
      while (end !== start && path.length < 17) {
        path.push(end)
        end = prev[end]
      }
      if (end === start && path.length >= 2) {
        path.push(start)
        routes.push(path)
      }
    }
  }
  function draw(gpu, scale, tick) {
    traffic.fill(0)
    if (!g.s[9] || g.s[11] > 12 || g.s[4] < 0 || scale < 15) return
    for (let i = 0; i < routes.length; i++) {
      const path = routes[i],
        length = path.length - 1
      const progress = ((tick * (0.049 + (i % 3) * 0.005) + i * 1.73) % (length * 2 + 6)) - 1.5
      if (progress < 0 || progress > length * 2 + 3 || (progress > length && progress < length + 3)) continue
      const back = progress > length
      const f = back ? length * 2 + 3 - progress : progress
      const j = Math.max(0, Math.min(length - 1, Math.floor(f))),
        p = path[j],
        q = path[j + 1]
      if (!walkable(p) || !walkable(q)) continue
      const from = g.owner[p],
        to = g.owner[q]
      if (from >= 0) traffic[from] = Math.max(traffic[from], 1.6 - (f - j))
      if (to >= 0) traffic[to] = Math.max(traffic[to], 0.6 + f - j)
      const dx = (q % 59) - (p % 59),
        dz = Math.floor(q / 59) - Math.floor(p / 59)
      const x = (p % 59) - 29 + dx * (f - j),
        z = Math.floor(p / 59) - 29 + dz * (f - j)
      const [a, y] = project(x, z)
      const depth = project.depth(x, z)
      const facing = (Math.sign(project.east(dx, dz)) || 1) * (back ? -1 : 1)
      const phase = tick * 0.38 + i
      const cell = 138 + [0, 1, 2, 1][Math.floor(phase) & 3]
      const h = scale * 0.79
      gpu.draw(shadow, a, y, 0.57 * scale, 0.25 * scale, depth - 0.04)
      gpu.draw(
        cell,
        a,
        y - h * (0.48 + 0.022 * Math.sin(phase * Math.PI)),
        h * aspects[cell] * facing,
        h,
        depth + 0.06,
        1.22,
      )
    }
    for (const slot of [R.jobs, R.jobs + 2]) {
      const p = g.s[slot] - 1
      if (p < 0) continue
      const x = (p % 59) - 29,
        z = Math.floor(p / 59) - 29
      // Stand on the nearest accessible edge, facing the clearing.
      let edge,
        best = Infinity
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = x + dx,
          b = z + dz
        if (Math.abs(a) > 29 || Math.abs(b) > 29 || !walkable(tile(a, b))) continue
        const d = a * a + b * b
        if (d < best) {
          edge = [dx, dz]
          best = d
        }
      }
      if (!edge) continue
      const [dx, dz] = edge
      const id = g.owner[tile(x + dx, z + dz)]
      if (id >= 0) traffic[id] = 1
      for (let i = 0; i < 3; i++) {
        const dir = Math.sign(project.east(-dx, -dz)) || 1
        const reach = i === 1 ? 1.08 : 0.72
        const wx = x + dx * reach + dz * (i - 1) * 0.32,
          wz = z + dz * reach - dx * (i - 1) * 0.32
        const [a, y] = project(wx, wz)
        const depth = project.depth(wx, wz)
        const phase = Math.floor((tick + 7 * i) % 19)
        const cell = phase < 3 ? 141 : phase < 8 ? 142 : phase < 15 ? 143 : 141
        const h = scale * (cell === 143 ? 0.72 : 0.88)
        gpu.draw(shadow, a, y, scale * 0.6, scale * 0.29, depth)
        gpu.draw(cell, a, y - 0.48 * h, h * aspects[cell] * dir, h, depth + 0.23, 1.23)
      }
    }
  }
  return { rebuild, draw, traffic }
}
