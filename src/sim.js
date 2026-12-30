export const tile = (x, z) => (Math.round(z) + 29) * 59 + Math.round(x) + 29
export const uv = (u, v) => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2]
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const stat = Object.freeze({
  steel: 26,
  fuel: 27,
  ammo: 28,
  power: 29,
  steelRate: 30,
  fuelRate: 31,
  ammoRate: 32,
  region: 33,
  difficulty: 34,
  mode: 35,
  nights: 36,
  wave: 37,
  weather: 38,
  recipe: 39,
  shells: 40,
  storage: 41,
  gridSize: 42,
  heating: 43,
  residents: 44,
  caches: 45,
  rescued: 46,
  chosen: 47,
  projects: 48,
  queued: 49,
  damage: 50,
  breaches: 51,
  losses: 52,
  stock: 53,
  fortified: 54,
  spent: 55,
  beacons: 56,
  deployed: 57,
  repairs: 58,
  beforeWave: 59,
  fuelDraw: 60,
  cold: 61,
  research: 62,
  siren: 63,
  jobs: 76,
  sites: 80,
  cleared: 128,
  volume: 129,
  roused: 130,
  geography: 131,
  airborne: 132,
  fog: 133,
  charted: 134,
  ruins: 135,
  funded: 136,
  paused: 139,
})
export const troop = (k) => k === 7 || k === 44 || (k >= 30 && k <= 36)
export const barrier = (k) => k === 5 || k === 40 || (k >= 17 && k <= 20)
export const order = (k) => 100 + k
export const regionNames = ['Blackpine', 'Frostline', 'Cinder Basin', 'Old Quarter']
export const modes = ['Patrol', 'Long watch', 'Endless', 'Eclipse']
export const difficulties = ['Scout', 'Keeper', 'Dire']
export const defaultDifficulty = 0
export const layout = {
  s: 144,
  terrain: 3481,
  owner: 3481,
  flow: 3481,
  b: 1024 * 7,
  u: 256 * 6,
  e: 24576 * 7,
  fx: 1024 * 5,
  walk: 3481,
  tech: 25,
  queue: 12,
  roster: 256 * 5,
  supplies: 3481,
  paths: 128 * 256,
  noise: 3481,
  priority: 1024,
  patrol: 3 * 256,
  rounds: 7 * 1280,
  rescue: 4,
  vision: 3481,
  cover: 3481,
  ruins: 3481,
  balance: 48,
}

export async function createGame(bytes, seed = 42, options = {}) {
  const {
    instance: { exports: w },
  } = await WebAssembly.instantiate(bytes)
  w.__wasm_call_ctors()
  // Mirrors Game in sim/game.blood. No references or heap pointers inside the snapshot.
  const words = Object.values(layout).reduce((a, b) => a + b, 0)
  const ptr = w.blood_alloc(words * 4, 16)
  if (!ptr) throw Error('Blood allocation failed')
  const game = { seed }
  function bind() {
    const mem = w.memory.buffer
    game.raw = new Int32Array(mem, ptr, words)
    let offset = 0
    for (const [name, size] of Object.entries(layout)) {
      game[name] = game.raw.subarray(offset, offset + size)
      if (['b', 'u', 'e', 'fx', 'patrol', 'rounds'].includes(name))
        game[name + 'f'] = new Float32Array(mem, ptr + offset * 4, size)
      offset += size
    }
  }
  bind()
  const call = (game.call = (cmd, x = 0, z = 0) => {
    const code = w.ll_root(ptr, cmd, x, z)
    if (game.raw.buffer !== w.memory.buffer) bind()
    return code
  })
  game.industry = () => {
    call(85)
    return game.balance
  }
  game.capacity = (id) => (id === 0 ? 0 : call(35, id))
  game.spec = Array.from({ length: call(88) }, (_, k) => Array.from({ length: 12 }, (_, j) => call(16, k, j)))
  game.fixedKinds = new Set([...game.spec.keys()].filter((k) => call(87, k)))
  game.weapon = (kind, level = 1) => {
    const read = (field) => call(61, kind, level * 10 + field)
    const reach = read(0)
    if (!reach) return null
    return {
      range: reach / 100,
      splash: read(1) / 100,
      damage: read(2),
      delay: read(3),
      noise: read(4),
      ammo: read(5),
      offline: read(6),
      flight: read(7),
    }
  }
  game.fireRadius = call(78) / 100
  game.aim = (index, x, z) => {
    const packed = call(66 + index, x, z)
    if (packed < 0) return { error: -packed }
    return { total: packed & 32767, asleep: packed >>> 15 }
  }
  game.sight = (kind, level = 1) => call(65, kind, level) / 100
  game.contact = call(64, 0)
  game.extract = call(64, 1)
  game.flights = { 5: game.weapon(23).flight, 11: game.weapon(33).flight }
  game.projects = Array.from({ length: 25 }, (_, k) => Array.from({ length: 4 }, (_, j) => call(28, k, j)))
  game.market = Array.from({ length: 5 }, (_, k) => Array.from({ length: 3 }, (_, j) => call(33, k, j)))
  const [reload, flight, spacing, radius, step] = Array.from({ length: 5 }, (_, i) => call(20, i))
  game.mortar = { reload, flight, spacing, radius: radius / 100, step: step / 100 }
  game.support = Array.from({ length: 4 }, (_, id) => {
    const [reload, tech, fuel, ammo, radius, delay, interval, count] = Array.from({ length: 8 }, (_, j) =>
      call(54, id, j),
    )
    const pattern = Array.from({ length: count }, (_, j) => [call(56, id, j) / 100, call(57, id, j) / 100])
    return { reload, tech, fuel, ammo, radius: radius / 100, delay, interval, pattern, slot: 64 + id * 3 }
  })
  game.reset = (seed, { region = 0, difficulty = defaultDifficulty, mode = 0, fog = false } = {}) => {
    for (const [n, limit] of [
      [region, 4],
      [difficulty, 3],
      [mode, modes.length],
      [seed, 1000000000],
    ]) {
      if (!Number.isInteger(n) || n < 0 || n >= limit) throw Error('Invalid colony settings')
    }
    game.seed = seed
    game.raw.fill(0)
    call(0, seed, (fog ? 1000 : 0) + mode * 100 + region * 10 + difficulty)
    game.s[stat.geography] = 1
    layGround(game, seed, region)
    const rand = random(seed + 7091),
      t = game.terrain
    // Salvage outside the starting perimeter draws scouts into sleeper territory.
    const caches = region === 3 ? 48 : 18
    for (let i = 0, placed = 0; i < 1500 && placed < caches; i++) {
      const j = Math.floor(rand() * t.length),
        x = (j % 59) - 29,
        z = Math.floor(j / 59) - 29
      if (t[j] || game.supplies[j] || x * x + z * z < 100 || x * x + z * z > 735) continue
      if ([-1, 1, -59, 59, -58, 58, 60, -60].some((d) => game.supplies[j + d])) continue
      game.supplies[j] = 1 + (placed % 4)
      placed++
    }
    for (const [x, z, k] of [
      [-4, -4, 1],
      [-4, -1, 1],
      [-4, 2, 3],
      [2, -4, 2],
      [2, 2, 1],
      [-1, 3, 2],
    ])
      call(20 + k, x, z)
    for (let i = -5; i <= 5; i++)
      for (const [x, z] of [
        [i, -5],
        [i, 5],
        [-5, i],
        [5, i],
      ]) {
        if (game.owner[tile(x, z)] >= 0 || i === 0 || (i === 1 && x === 5)) continue
        call(Math.abs(x) === 5 && Math.abs(z) === 5 ? 26 : 25, x, z)
      }
    for (const [x, z] of [
      [4, -2],
      [6, -3],
      [6, -1],
      [1, 6],
      [-6, 0],
      [-1, -6],
    ])
      call(27, x, z)
    for (const [u, v, n] of [
      [12, 1, 29],
      [-9, -2, 13],
      [3, 9, 22],
      [-2, -10, 26],
      [16, -6, 45],
      [-18, 4, 40],
    ]) {
      for (let i = 0; i < n; i++) {
        const [x, z] = uv(u + (rand() - 0.5) * 3.8, v + (rand() - 0.5) * 3.7)
        call(14, Math.round(x * 100), Math.round(z * 100))
      }
    }
  }
  game.reset(seed, options)
  return game
}

// Coordinates are along the isometric camera axes. The central crossing
// remains open, with the upper and lower meanders derived from the seed.
export function channel(seed, legacy = false) {
  if (legacy) return (v) => -12.5 - 1.8 * Math.sin(v * 0.33)
  const r = random(Math.imul(seed, 71411) ^ 0x273cb105)
  const center = 12.52 + r() * 1.44,
    amp = 1.02 + 1.47 * r(),
    bend = 0.25 + 0.13 * r(),
    drift = r() * 6
  return (v) => -center - amp * Math.sin(v * bend) - 0.56 * Math.sin(v * 0.57 + drift)
}
function layGround(game, seed, region) {
  const rand = random(seed + region * 1973),
    bank = channel(seed),
    t = game.terrain
  for (let i = 0; i < t.length; i++) {
    const x = (i % 59) - 29,
      z = Math.floor(i / 59) - 29
    const u = (x - z) * Math.SQRT1_2,
      v = (x + z) * Math.SQRT1_2
    if (Math.abs(u - bank(v)) < 1.65 && Math.abs(v) > 1.25 && region !== 2) t[i] = region === 1 ? 4 : 1
    if (region === 1 && ((u - 16) ** 2 + (v + 6) ** 2 * 0.64 < 23 || (u - 3) ** 2 * 0.6 + (v - 15) ** 2 < 17))
      t[i] = 4
  }
  const groves = [
    [-8, -5, 3.1],
    [8, 5.8, 3.1],
    [-5.7, 7.6, 2.8],
    [5, -8.8, 3.4],
    [10.7, -4, 2.1],
    [-8.5, 3, 1.7],
  ]
  const radius = [3.1, 2.85, 2.52, 2.2][region]
  const roadWidth = 1.65 + rand() * 0.65
  const jitter = random(Math.imul(seed, 13931) + 2563)
  for (const grove of groves) {
    grove[0] += (jitter() - 0.5) * 3
    grove[1] += (jitter() - 0.5) * 3
    grove[2] *= 0.75 + jitter() * 0.38
  }
  for (let j = 0; j < [112, 95, 92, 48][region]; j++) {
    const [u, v, r] = groves[j] || [rand() * 55 - 27.5, rand() * 55 - 27.5, rand() * radius + 1.17]
    if (j >= 6 && u * u + v * v < 168) continue
    for (let i = 0; i < t.length; i++) {
      const x = (i % 59) - 29,
        z = Math.floor(i / 59) - 29
      const a = (x - z) * Math.SQRT1_2,
        b = (x + z) * Math.SQRT1_2
      if (
        Math.max(Math.abs(x), Math.abs(z)) < 6.5 ||
        Math.abs(a) < roadWidth ||
        Math.abs(b) < roadWidth ||
        t[i]
      )
        continue
      if ((a - u) ** 2 + (b - v) ** 2 < r * r * (0.6 + rand() * 0.7))
        t[i] = j % 6 >= (region === 2 ? 2 : 4) ? 3 : 2
    }
  }
  if (region === 3) {
    // Keep arterial streets clear and populate the lots in between.
    for (let z = -29; z <= 29; z++)
      for (let x = -29; x <= 29; x++) {
        const i = tile(x, z)
        if (t[i] === 1 || Math.max(Math.abs(x), Math.abs(z)) < 7) continue
        const dx = Math.abs(x - Math.round(x / 10) * 10),
          dz = Math.abs(z - Math.round(z / 10) * 10)
        if (dx < 2 || dz < 2) t[i] = 0
        else if (
          !t[i] &&
          Math.min(Math.abs(x - z), Math.abs(x + z)) > 3 &&
          dx <= 4 &&
          dz <= 4 &&
          jitter() < 0.53
        )
          t[i] = 3
      }
  }
  // Connected terrain only. Pockets unable to reach the outpost become rock.
  const open = new Uint8Array(t.length),
    frontier = [tile(0, 0)]
  open[frontier[0]] = 1
  for (let i = 0; i < frontier.length; i++) {
    const j = frontier[i]
    for (const k of [j - 1, j + 1, j - 59, j + 59]) {
      if (k < 0 || k >= t.length || open[k] || Math.abs((j % 59) - (k % 59)) > 1 || (t[k] && t[k] !== 4))
        continue
      open[k] = 1
      frontier.push(k)
    }
  }
  for (let i = 0; i < t.length; i++) if (!open[i] && (t[i] === 0 || t[i] === 4)) t[i] = 3
}
