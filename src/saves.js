import { layout, stat as R, troop, tile } from './sim.js'

const key = 'lastlight:outpost:v2',
  original = 'lastlight:outpost:v1'
export function readSave() {
  try {
    return localStorage.getItem(key) ?? localStorage.getItem(original)
  } catch {
    return null
  }
}
export function writeSave(json) {
  localStorage.setItem(key, json)
}
export function clearSave() {
  try {
    localStorage.removeItem(key)
    localStorage.removeItem(original)
  } catch {}
}

function lengths(s) {
  return {
    s: layout.s,
    terrain: layout.terrain,
    owner: layout.owner,
    b: s[17] * 7,
    u: s[18] * 6,
    e: s[16] * 7,
    roster: s[18] * 5,
    tech: layout.tech,
    queue: layout.queue,
    supplies: layout.supplies,
    noise: layout.noise,
    priority: s[17],
    patrol: s[18] * 3,
    rounds: s[R.airborne] * 7,
    rescue: layout.rescue,
    vision: s[R.fog] ? layout.vision : 0,
    ruins: s[R.ruins] ? layout.ruins : 0,
  }
}
export function serialize(g) {
  const data = { version: 2 }
  for (const [field, count] of Object.entries(lengths(g.s)))
    data[field] = Array.from(g[field].subarray(0, count))
  data.s[R.paused] = 0
  return JSON.stringify(data)
}

function requireValue(ok) {
  if (!ok) throw Error('Invalid colony file')
}
function migrate([stats, terrain, owner, b, u, e]) {
  requireValue(stats.length === 32 && stats[18] >= 0 && stats[18] <= 256)
  const s = new Array(layout.s).fill(0)
  stats.forEach((n, i) => (s[i] = n))
  s[R.difficulty] = 1
  s[R.nights] = 7
  s[R.ammo] = 240
  s[R.fuel] = 12
  s[R.steel] = 12
  s[R.shells] = 2
  const roster = Array.from({ length: stats[18] }, () => [7, 0, 0, stats[22], 0]).flat()
  return {
    version: 2,
    s,
    terrain,
    owner,
    b,
    u,
    e,
    roster,
    tech: Array(25).fill(0),
    queue: Array(12).fill(0),
    supplies: Array(3481).fill(0),
  }
}

// Check lengths, integer tags, cross-references and float coordinates before
// copying anything into live WASM memory. Imported files cannot contain paths.
function validate(g, data) {
  requireValue(data.version === 2)
  const { s, b, owner, roster, tech, queue } = data
  for (const [name, n] of Object.entries(lengths(s))) {
    const a = data[name]
    requireValue(
      Array.isArray(a) &&
        a.length === n &&
        n <= layout[name] &&
        a.every((x) => Number.isInteger(x) && (x | 0) === x),
    )
  }
  requireValue(s[10] >= 0 && s[10] <= 4 && s[R.recipe] >= 0 && s[R.recipe] <= 2)
  requireValue([0, 1, 2, R.steel, R.fuel, R.ammo, R.shells, R.rescued, 11, 12, 15].every((i) => s[i] >= 0))
  requireValue(s[14] >= 0 && s[14] <= 700)
  for (const { slot, reload } of [{ slot: 23, reload: g.mortar.reload }, ...g.support]) {
    requireValue(
      s[slot] >= 0 && s[slot] <= reload && Math.abs(s[slot + 1]) <= 29 && Math.abs(s[slot + 2]) <= 29,
    )
  }
  requireValue([0, 1].includes(s[R.fog]) && data.vision.every((v) => v >= 0 && v <= 2))
  requireValue(data.noise.every((n) => n >= 0 && n <= 240))
  for (const slot of [R.jobs, R.jobs + 2]) {
    const p = s[slot] - 1,
      time = s[slot + 1]
    requireValue(
      (p === -1 && time === 0) ||
        (p >= 0 && p < 3481 && [2, 3].includes(data.terrain[p]) && time > 0 && time <= 160),
    )
  }
  requireValue(s[17] > 0 && s[21] >= 0 && s[21] < 1e9 && s[8] >= 1 && s[8] < 1e6 && s[9] >= 0 && s[9] <= 1800)
  requireValue(s[R.region] >= 0 && s[R.region] < 4 && s[R.difficulty] >= 0 && s[R.difficulty] <= 2)
  requireValue([7, 10, 0, 12][s[R.mode]] === s[R.nights] && (!s[R.nights] || s[8] <= s[R.nights]))
  requireValue(s[13] === 0 && s.every((n, i) => i === 21 || Math.abs(n) < 1e9))
  requireValue(data.terrain.every((k) => k >= 0 && k <= 4) && data.supplies.every((k) => k >= 0 && k <= 4))
  requireValue(tech.every((k) => k === 0 || k === 1))
  const reserved = new Set()
  for (let lane = 0; lane < 3; lane++) {
    const base = 4 * lane
    let empty = false
    for (const id of queue.slice(base, base + 3)) {
      if (!id) {
        empty = true
        continue
      }
      requireValue(!empty && Math.floor((id - 1) / 8) === lane && !tech[id] && !reserved.has(id))
      reserved.add(id)
    }
    const paid = s[R.funded + lane]
    requireValue(paid === 0 || (paid === 1 && queue[base] !== 0))
    const progress = queue[base + 3]
    requireValue(paid || !progress)
    requireValue(queue[base] ? progress >= 0 && progress < 20 * g.projects[queue[base]][0] : progress === 0)
  }
  const positions = (a, stride, slots) => {
    const f = new Float32Array(Int32Array.from(a).buffer)
    for (let i = 0; i < a.length; i += stride) for (const j of slots) requireValue(Math.abs(f[i + j]) < 29.5)
    return f
  }
  requireValue(data.priority.every((k) => k >= 0 && k <= 5))
  const [beacon, leader, held, saved] = data.rescue
  requireValue(
    beacon >= 0 &&
      beacon <= 3481 &&
      leader >= 0 &&
      leader <= s[18] &&
      saved >= 0 &&
      saved <= Math.floor(s[8] / 2),
  )
  requireValue(held >= 0 && held <= g.contact && leader > 0 === (held === g.contact))
  requireValue(beacon ? s[9] > 0 && [0, 4].includes(data.terrain[beacon - 1]) : !leader && !held)
  positions(data.rounds, 7, [0, 1, 2, 3])
  for (let j = 0; j < data.rounds.length; j += 7) {
    const weapon = data.rounds[j + 4],
      damage = data.rounds[j + 5],
      left = data.rounds[j + 6]
    requireValue(
      [5, 11].includes(weapon) && damage > 0 && damage <= 12 && left > 0 && left <= g.flights[weapon],
    )
  }
  positions(data.patrol, 3, [0, 1])
  for (let i = 0; i < s[18]; i++) {
    const mode = data.patrol[i * 3 + 2]
    requireValue(mode >= 0 && mode <= 3 && (!mode || roster[i * 5 + 3] > 0))
    if (mode >= 2) requireValue(!roster[i * 5 + 4])
  }
  const bf = positions(b, 7, [1, 2])
  positions(data.u, 6, [0, 1, 4, 5])
  const ef = positions(data.e, 7, [0, 1, 4, 5])
  // A mismatched footprint can make a wall impossible to hit or remove.
  // Derive every occupied tile from the same dimensions used by the builder.
  const expected = new Int32Array(layout.owner).fill(-1)
  requireValue(b[3] > 0 && bf[1] === 0 && bf[2] === 0)
  for (let i = 0; i < b.length; i += 7) {
    const k = b[i]
    requireValue(
      k >= 0 && k < g.spec.length && !troop(k) && (i === 0) === (k === 0) && b[i + 5] >= 1 && b[i + 5] <= 3,
    )
    requireValue(
      b[i + 4] === g.spec[k][5] * b[i + 5] &&
        b[i + 3] >= 0 &&
        b[i + 3] <= b[i + 4] &&
        b[i + 6] >= 0 &&
        b[i + 6] <= 1000,
    )
    if (b[i + 3] === 0) continue
    const size = g.spec[k][6],
      x = bf[i + 1] - (size - 1) / 2,
      z = bf[i + 2] - (size - 1) / 2
    requireValue(
      Number.isInteger(x) && Number.isInteger(z) && x >= -29 && z >= -29 && x + size <= 30 && z + size <= 30,
    )
    for (let dz = 0; dz < size; dz++)
      for (let dx = 0; dx < size; dx++) {
        const p = tile(x + dx, z + dz)
        requireValue(expected[p] === -1 && data.terrain[p] === 0)
        expected[p] = i / 7
      }
  }
  requireValue(owner.every((id, p) => id === expected[p]))
  let plans = 0
  for (let p = 0; p < data.ruins.length; p++) {
    const plan = data.ruins[p]
    if (!plan) continue
    const k = plan & 63,
      level = (plan >> 6) & 3,
      priority = plan >> 8
    requireValue(
      k > 0 &&
        k < g.spec.length &&
        !troop(k) &&
        k !== 19 &&
        k !== 20 &&
        level >= 1 &&
        priority >= 0 &&
        priority <= 5,
    )
    requireValue(priority === 0 || g.fixedKinds.has(k))
    const n = g.spec[k][6]
    requireValue((p % 59) + n <= 59 && Math.floor(p / 59) + n <= 59)
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        const j = p + a + b * 59
        requireValue(expected[j] === -1 && data.terrain[j] === 0)
        expected[j] = -2
      }
    plans++
  }
  requireValue(plans === s[R.ruins])
  for (let i = 0; i < roster.length; i += 5) {
    const k = roster[i],
      j = (i / 5) * 6
    requireValue(
      troop(k) &&
        roster[i + 1] >= 0 &&
        roster[i + 1] <= 4 &&
        [0, 1].includes(roster[i + 2]) &&
        roster[i + 3] >= 0 &&
        roster[i + 3] <= 3481 &&
        [0, 1].includes(roster[i + 4]) &&
        data.u[j + 2] > 0 &&
        data.u[j + 2] <= g.spec[k][5] &&
        data.u[j + 3] >= 0 &&
        data.u[j + 3] <= 1000,
    )
  }
  for (let i = 0; i < data.e.length; i += 7) {
    requireValue(
      data.e[i + 2] > 0 &&
        data.e[i + 2] <= 1000 &&
        data.e[i + 3] >= 0 &&
        data.e[i + 3] < 4000 &&
        [0, 1].includes(data.e[i + 6]),
    )
    requireValue(Math.abs(ef[i + 4]) <= 1 && Math.abs(ef[i + 5]) <= 1)
  }
}
export function restore(g, json) {
  const parsed = JSON.parse(json)
  const data = Array.isArray(parsed) ? migrate(parsed) : parsed
  // Older campaigns used nearest targeting and one-way orders. Bound counts
  // before allocating the new fields even if the imported header is malformed.
  if (data.version === 2) {
    if (Array.isArray(data.s) && data.s.length === 128) {
      // Legacy v2 stored eight counters directly after site 39 and paid
      // every queued project upfront. Return the waiting deposits once.
      const s = data.s
      s.splice(120, 0, ...Array(8).fill(0))
      s.push(...Array(layout.s - s.length).fill(0))
      requireValue(Array.isArray(data.queue) && data.queue.length === layout.queue)
      for (let lane = 0; lane < 3; lane++) {
        const [head, ...waiting] = data.queue.slice(4 * lane, 4 * lane + 3)
        s[R.funded + lane] = head ? 1 : 0
        for (const id of waiting) {
          if (!id) continue
          requireValue(Number.isInteger(id) && id >= 1 && id < g.projects.length)
          s[0] += g.projects[id][1]
          s[R.steel] += g.projects[id][2]
        }
      }
    }
    const [sites, units] = [data.s?.[17], data.s?.[18]]
    requireValue(
      Number.isInteger(sites) &&
        sites > 0 &&
        sites <= 1024 &&
        Number.isInteger(units) &&
        units >= 0 &&
        units <= 256,
    )
    if (data.ruins === undefined && !data.s[R.ruins]) data.ruins = []
    if (data.vision === undefined && !data.s[R.fog]) data.vision = []
    if (data.rescue === undefined) data.rescue = Array(4).fill(0)
    if (data.rounds === undefined) data.rounds = []
    if (data.noise === undefined) data.noise = Array(layout.noise).fill(0)
    if (data.priority === undefined) data.priority = Array(sites).fill(0)
    if (data.patrol === undefined) data.patrol = Array(units * 3).fill(0)
  }
  validate(g, data)
  const s = data.s
  g.reset(s[21], { mode: s[R.mode], region: s[R.region], difficulty: s[R.difficulty] })
  for (const field of Object.keys(lengths(s))) g[field].set(data[field])
  g.s[R.paused] = 0
  g.s[19] = 0
  g.s[20] = 1
  g.call(18)
}
