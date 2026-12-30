// A scripted playthrough of a standard colony, via the same public command
// boundary as the mouse. No free construction, seeded overrides or fast-forward
// of dusk. Use it to check longer economic, pathing and combat interactions.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createGame, order, tile, stat as R } from '../src/sim.js'
import { names, errors } from '../src/catalog.js'
import { serialize } from '../src/saves.js'
const binary = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
const directions = [
  [5, -5],
  [5, 5],
  [-5, 5],
  [-5, -5],
]
const basic = [
  [9, 1],
  [4, 1],
  [1, 5],
  [2, 3],
  [3, 2],
  [10, 1],
  [1, 7],
  [11, 1],
  [8, 1],
  [6, 8],
  [1, 9],
  [4, 2],
  [15, 1],
  [9, 2],
  [3, 3],
  [8, 2],
]
const expansion = [
  [2, 5],
  [39, 2],
  [23, 4],
  [12, 1],
  [13, 1],
  [8, 3],
  [26, 1],
  [38, 1],
  [27, 1],
  [10, 2],
  [23, 8],
  [6, 12],
  [16, 1],
  [22, 4],
  [14, 1],
  [2, 6],
  [39, 3],
  [23, 12],
  [24, 2],
  [21, 2],
  [25, 2],
  [28, 3],
  [26, 2],
  [10, 3],
  [13, 2],
  [23, 18],
  [22, 9],
  [2, 8],
  [39, 4],
  [14, 2],
  [23, 24],
  [22, 12],
  [21, 6],
  [28, 6],
  [23, 30],
]
const researchOrder = [
  [1, 2, 3, 5, 6, 7, 8, 4],
  [9, 12, 15, 10, 11, 13, 16, 14],
  [18, 20, 17, 21, 23, 24, 22, 19],
]
export async function trial({
  seed = 42,
  region = 0,
  mode = 1,
  difficulty = 1,
  fog = false,
  defense = true,
  support = true,
  targeting = region === 1 ? { 6: 2, 23: 1 } : difficulty === 2 && region >= 2 ? { 6: 2, 23: 2 } : {},
  reserves = 12,
  log = false,
  out = '',
  days = mode === 3 ? 12 : 10,
  onSnapshot,
} = {}) {
  const g = await createGame(binary, seed, { region, mode, difficulty, fog })
  const { s, call, b, bf } = g
  const summary = []
  const logIf = (...data) => {
    if (log) console.log(...data)
  }
  const levels = (k) => s[R.sites + k]
  const total = (k) =>
    Array.from({ length: s[17] }, (_, i) => i).filter((i) => b[7 * i] === k && b[7 * i + 3] > 0)
  function construct(k) {
    const sites = total(k)
    if (![6, 22, 23, 21, 24, 25, 28].includes(k) || sites.length >= (k === 23 ? 4 : 2)) {
      const ready = sites.filter((i) => b[i * 7 + 5] < 3)
      const [x, z] = directions[s[10] % 4]
      const score = (i) => b[i * 7 + 5] * 300 + Math.hypot(x - bf[i * 7 + 1], z - bf[i * 7 + 2])
      ready.sort((i, j) => score(i) - score(j))
      if (ready.length) {
        return call(9, ready[0])
      }
    }
    const code = call(29, k)
    if (code) return code
    if (k === 23 || k === 22 || k === 24 || k === 21 || k === 25 || k === 28) {
      const ring =
        k === 23
          ? [
              [4, 4],
              [-4, 4],
              [4, -4],
              [-4, -4],
              [3, -4],
              [-4, -3],
              [4, 3],
              [-3, 4],
            ]
          : [
              [0, 5],
              [0, -5],
              [5, 0],
              [-5, 0],
              [5, 1],
            ]
      const options = ring.concat([
        [4, 1],
        [-1, -4],
        [4, -1],
        [-1, 4],
        [1, -4],
        [1, 4],
        [-3, 4],
        [4, 0],
      ])
      if (k === 23) {
        const dir = (sites.length + 1) % 4
        const [u, v] = directions[dir]
        options.sort(([x, z], [a, c]) => Math.hypot(x - u, z - v) - Math.hypot(a - u, c - v))
      }
      for (const [x, z] of options) if (!call(-k, x, z)) return call(order(k), x, z)
    }
    for (const [x, z] of locations[g.spec[k][6]]) if (!call(-k, x, z)) return call(order(k), x, z)
    return 1
  }
  const locations = [[], [], [], []]
  for (let x = -12; x <= 12; x++)
    for (let z = -12; z <= 12; z++) for (let n = 1; n <= 3; n++) locations[n].push([x, z])
  for (const [n, positions] of locations.entries()) {
    const score = ([x, z]) =>
      Math.hypot(x + (n - 1) / 2, z + (n - 1) / 2) + (n === 2 && (x % 2 || z % 2) ? 3 : 0)
    positions.sort((a, b) => score(a) - score(b))
  }
  const goals = [...basic, ...expansion]
  if (region === 1) goals.splice(5, 0, [29, 1])
  if (region === 1) goals.splice(17, 0, [29, 2])
  if (mode === 3) goals.push([42, 1], [43, 1], [41, 6], [40, 2])
  const strikes = [0, 0, 0, 0, 0]
  function aim() {
    if (!support) return
    let count = 0
    const cells = new Map()
    for (let i = 0; i < s[16]; i++) {
      const j = i * 7
      if (!g.e[j + 6]) continue
      const x = g.ef[j],
        z = g.ef[j + 1]
      if (Math.hypot(x, z) > 13 || (fog && g.vision[tile(x, z)] !== 2)) continue
      count++
      const a = Math.round(x / 3) * 3,
        r = Math.round(z / 3) * 3,
        key = (a + 30) * 61 + r + 30
      cells.set(key, (cells.get(key) ?? 0) + 1)
    }
    if (count < 18) return
    const ranked = [...cells.entries()].sort((a, b) => b[1] - a[1])
    for (let i = 0; i < 5 && ranked.length; i++) {
      const [p, n] = ranked[0]
      const x = Math.floor(p / 61) - 30,
        z = (p % 61) - 30
      if (n < (i < 2 ? 8 : 35)) break
      const cmd = [19, 8, 51, 52, 53][i]
      if (!call(cmd, x, z)) {
        strikes[i]++
        ranked.shift()
      }
    }
  }
  function day() {
    call(34, 1)
    const target = s[8]
    for (let attempt = 0; attempt < 8; attempt++) {
      const entry = goals.find(([k, n]) => levels(k) < n && (!g.spec[k][9] || g.tech[g.spec[k][9]]))
      if (!entry) break
      const [k] = entry
      const code = construct(k)
      if (code === 7 && construct(2) === 0) continue
      if (code === 8 && construct(1) === 0) continue
      if (code === 15 && construct(8) === 0) continue
      if (code) break
    }
    // A final garrison is more useful than leaving the treasury full.
    // Only spend late surplus, after paying for repairs and construction.
    if (target >= s[R.nights] && s[R.nights] && mode !== 0) {
      const roles = mode === 3 && levels(43) ? [44, 36, 30, 33, 35, 44] : [31, 31, 30, 33, 35, 33]
      for (let n = 0; n < 3 && s[0] >= 320 && s[18] < reserves + 6; n++) {
        const code = construct(roles[s[18] % roles.length])
        if (code) break
      }
    }
    // Frostline's mortars pick off armored enemies on ice while watchtowers
    // thin the largest crowds. Also focus on crowds in the south on Dire. Use the
    // same order as the Fire control panel so newly built guns join in.
    for (const [kind, priority] of Object.entries(targeting)) call(86, +kind, priority)
    for (const [lane, ids] of researchOrder.entries()) {
      if (g.queue[lane * 4]) continue
      const id = ids.find((k) => !g.tech[k])
      // Keep construction ahead of unfunded jobs in the scripted strategy.
      if (id && s[0] >= g.projects[id][1] && s[R.steel] >= g.projects[id][2] && s[R.power] >= 0) call(30, id)
    }
    if (target > 1)
      for (const [x, z] of [
        [0, 5],
        [0, -5],
        [5, 0],
        [-5, 0],
        [5, 1],
      ])
        call(117, x, z)
  }
  if (out) mkdirSync(out, { recursive: true })
  const snapshot = (tag) => {
    onSnapshot?.(tag, g)
    if (out) writeFileSync(out + '/' + tag + '.json', serialize(g))
  }
  let nightTime = 0,
    prior = 0
  for (let i = 0; i < 2900 && !s[13] && s[8] <= days; i++) {
    const d = s[8]
    if (defense && s[9] > 0) day()
    if (defense && s[9] === 0 && nightTime % 60 === 0) aim()
    if (s[9] === 0) nightTime += 20
    if (s[9] === 0 && nightTime === 240) snapshot('siege' + d)
    if (s[9] > 0 && s[9] <= 20) {
      const stats = {
        day: d,
        units: s[18],
        gold: s[0],
        timber: s[1],
        stone: s[2],
        steel: s[26],
        power: s[29],
        food: s[3],
        crew: s[4],
        ammo: s[28],
        research: s[62],
        towers: levels(6),
        mortars: levels(23),
        rotary: levels(22),
        lost: s[51],
      }
      summary.push(stats)
      logIf(Object.values(stats).join(' '))
      snapshot('dusk' + d)
    }
    call(15, 20)
    s[19] = 0
    if (d !== s[8] || s[13]) {
      const row = summary.at(-1)
      if (row) Object.assign(row, { attackSeconds: nightTime / 20, killed: s[12] - prior })
      prior = s[12]
      nightTime = 0
      if (!s[13]) snapshot('dawn' + s[8])
    }
    if (nightTime > 6000) {
      snapshot('stalled')
      break
    }
  }
  if (log) {
    const first = goals.find(([k, n]) => levels(k) < n)
    if (first) logIf('First outstanding goal', names[first[0]], first[1], errors[call(29, first[0])])
    logIf('Support used', strikes)
  }
  return {
    seed,
    region,
    mode,
    difficulty,
    fog,
    won: s[13],
    kills: s[12],
    n: s[16],
    day: s[8],
    hp: b[3],
    breaches: s[51],
    victims: s[52],
    research: s[62],
    damage: s[50],
    summary,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { summary, ...result } = await trial({ log: true, ...JSON.parse(process.argv[2] || '{}') })
  console.log(result)
}
