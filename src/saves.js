import { layout, stat as R, troop } from './sim.js'

const key = 'lastlight:outpost:v2',
  original = 'lastlight:outpost:v1'
export function readSave() {
  try {
    return localStorage.getItem(key) ?? localStorage.getItem(original)
  } catch {
    return null
  }
}
export function writeSave(g) {
  localStorage.setItem(key, serialize(g))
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
  }
}
export function serialize(g) {
  const data = { version: 2 }
  for (const [field, count] of Object.entries(lengths(g.s)))
    data[field] = Array.from(g[field].subarray(0, count))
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
  requireValue([7, 10, 0][s[R.mode]] === s[R.nights] && (!s[R.nights] || s[8] <= s[R.nights]))
  requireValue(s[13] === 0 && s.every((n, i) => i === 21 || Math.abs(n) < 1e9))
  requireValue(data.terrain.every((k) => k >= 0 && k <= 4) && data.supplies.every((k) => k >= 0 && k <= 4))
  requireValue(
    tech.every((k) => k === 0 || k === 1) &&
      queue.every((id, i) =>
        i % 4 === 3 ? id >= 0 && id < 2000 : id === 0 || Math.floor((id - 1) / 8) === Math.floor(i / 4),
      ),
  )
  const positions = (a, stride, slots) => {
    const f = new Float32Array(Int32Array.from(a).buffer)
    for (let i = 0; i < a.length; i += stride) for (const j of slots) requireValue(Math.abs(f[i + j]) <= 31)
  }
  positions(b, 7, [1, 2])
  positions(data.u, 6, [0, 1, 4, 5])
  positions(data.e, 7, [0, 1, 4, 5])
  for (let i = 0; i < b.length; i += 7) {
    const k = b[i]
    requireValue(
      k >= 0 && k < g.spec.length && !troop(k) && (i === 0) === (k === 0) && b[i + 5] >= 1 && b[i + 5] <= 3,
    )
    requireValue(b[i + 4] === g.spec[k][5] * b[i + 5] && b[i + 3] <= b[i + 4])
  }
  requireValue(owner.every((id) => id === -1 || (id >= 0 && id < s[17] && b[id * 7 + 3] > 0)))
  for (let i = 0; i < roster.length; i += 5) {
    requireValue(
      troop(roster[i]) &&
        roster[i + 1] >= 0 &&
        roster[i + 1] <= 4 &&
        roster[i + 3] >= 0 &&
        roster[i + 3] <= 3481,
    )
  }
  for (let i = 0; i < data.e.length; i += 7) requireValue(data.e[i + 3] >= 0 && data.e[i + 3] < 4000)
}
export function restore(g, json) {
  const parsed = JSON.parse(json)
  const data = Array.isArray(parsed) ? migrate(parsed) : parsed
  // Saves from the original regional build predate persistent noise.
  if (data.version === 2 && data.noise === undefined) data.noise = Array(layout.noise).fill(0)
  validate(g, data)
  const s = data.s
  g.reset(s[21], { mode: s[R.mode], region: s[R.region], difficulty: s[R.difficulty] })
  for (const field of Object.keys(lengths(s))) g[field].set(data[field])
  g.s[19] = 0
  g.s[20] = 1
  g.call(18)
}
