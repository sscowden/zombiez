import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { restore, serialize } from '../src/saves.js'
import { createGame, stat as R, order, tile, troop } from '../src/sim.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function scenario() {
  const g = await createGame(bytes, 42, { mode: 1 })
  g.s[16] = g.s[18] = g.s[19] = 0
  g.terrain.fill(0)
  g.supplies.fill(0)
  g.s[0] = 5000
  g.s[1] = 500
  g.s[2] = 500
  g.s[R.steel] = 220
  g.s[R.fuel] = 150
  g.tech.fill(1)
  g.call(18)
  return g
}
function place(g, k, x, z) {
  assert.equal(g.call(order(k), x, z), 0, 'build ' + k + ' at ' + x + ',' + z)
  return g.owner[tile(x, z)]
}
function walker(g, x, z, hp = 1) {
  const i = g.s[16]
  g.call(14, Math.round(x * 100), Math.round(z * 100))
  assert.equal(g.s[16], i + 1)
  g.e[i * 7 + 2] = hp
  return i * 7
}
function countEvent(g, kind) {
  let n = 0
  for (let i = 0; i < g.s[19]; i++) if (g.fx[i * 5 + 4] === kind) n++
  return n
}
test('every catalog entry can be acquired with its stated prerequisites and prices', async () => {
  for (let k = 1; k < 45; k++) {
    const g = await scenario()
    const spec = g.spec[k]
    if (spec[9]) {
      g.tech[spec[9]] = 0
      assert.equal(g.call(29, k), 16)
      g.tech[spec[9]] = 1
    }
    if (spec[10]) {
      assert.equal(g.call(29, k), 17)
      place(g, spec[10], -2, -4)
    }
    const id = place(g, k, 6, 1)
    assert.equal(troop(k) ? g.roster[(g.s[18] - 1) * 5] : g.b[id * 7], k)
  }
})
test('specialists and automated defenses each generate their own combat event', async () => {
  for (const [k, kind] of [
    [21, 9],
    [22, 10],
    [23, 11],
    [24, 19],
    [25, 12],
    [28, 13],
    [30, 14],
    [31, 15],
    [32, 12],
    [33, 16],
    [34, 17],
    [35, 4],
    [36, 18],
    [41, 31],
    [44, 15],
  ]) {
    const g = await scenario()
    if (g.spec[k][10]) place(g, g.spec[k][10], -2, -4)
    place(g, k, 6, 0)
    const e = walker(g, 8, 0, 25)
    g.call(15, 1)
    assert.equal(countEvent(g, kind), 1, 'kind ' + k)
    if ([23, 33].includes(k)) {
      assert.equal(g.e[e + 2], 25)
      g.call(15, g.weapon(k).flight)
      assert.equal(countEvent(g, 26), 1)
    }
    if (k !== 24) assert.ok(g.e[e + 2] < 25)
  }
})
test('empty magazines double a ranger reload while a quiet scout does not wake the next pack', async () => {
  const g = await scenario()
  place(g, 7, 6, 0)
  walker(g, 8, 0, 20)
  g.call(15, 1)
  const loaded = g.u[3] + 1
  g.u[3] = 0
  g.s[R.ammo] = 0
  g.call(15, 1)
  assert.equal(g.u[3] + 1, loaded * 2)
  g.s[18] = g.s[16] = 0
  place(g, 34, 6, 0)
  walker(g, 8, 0, 20)
  walker(g, 9, 0, 20)
  g.call(15, 1)
  assert.equal(g.e[6], 1)
  assert.equal(g.e[13], 0)
})
test('mine detonates once and kills clustered attackers, wire is reusable', async () => {
  for (const k of [19, 20]) {
    const g = await scenario()
    if (k === 20) place(g, 10, -2, -4)
    const j = place(g, k, 6, 0)
    for (let i = 0; i < 4; i++) {
      const e = walker(g, 6, 0)
      g.e[e + 6] = 1
    }
    g.call(15, 6)
    assert.equal(g.s[16], 0)
    assert.equal(g.b[j * 7 + 3] > 0, k === 19)
    assert.equal(countEvent(g, 6), k === 20 ? 1 : 0)
  }
})
test('grenades have throw range and consume a single charge', async () => {
  const g = await scenario()
  assert.equal(g.call(50, 2, 2), 32)
  place(g, 34, 6, 0)
  walker(g, 9, 0)
  assert.equal(g.call(50, 9, 0), 0)
  assert.equal(g.s[16], 0)
  assert.equal(g.s[R.shells], 1)
  assert.equal(g.call(50, 9, 0), 27)
})
test('air operations have separate costs, pulse timing, damage footprints and persistent fire', async () => {
  for (let id = 1; id <= 3; id++) {
    const g = await scenario()
    const spec = g.support[id]
    g.tech[spec.tech] = 0
    assert.equal(g.call(55, id), 16)
    g.tech[spec.tech] = 1
    if (id >= 2) {
      assert.equal(g.call(55, id), 26)
      place(g, 16, 6, 1)
    }
    const ammo = g.s[R.ammo],
      fuel = g.s[R.fuel]
    walker(g, 14, -14, 35)
    assert.equal(g.call(50 + id, 14, -14), 0)
    assert.equal(g.s[R.ammo], ammo - spec.ammo)
    assert.equal(g.s[R.fuel], fuel - spec.fuel)
    g.call(15, spec.delay - 1)
    assert.equal(g.s[16], 1)
    g.call(15, id === 3 ? 1 : 1 + spec.interval * (spec.pattern.length - 1))
    assert.equal(g.s[16], 0)
    assert.equal(countEvent(g, id === 3 ? 2 : 6), id === 3 ? 1 : spec.pattern.length)
    if (id === 3) {
      walker(g, 14, -14, 9)
      g.call(15, 30)
      assert.equal(g.s[16], 0)
    }
  }
})
test('difficulty changes swarm size and endless keeps going after the last scripted wave', async () => {
  const g = await scenario()
  for (const difficulty of [0, 1, 2]) {
    g.reset(42, { mode: 2, difficulty })
    g.s[8] = 10
    g.call(18)
    assert.equal(g.s[R.wave], [12000, 20000, 24000][difficulty])
    g.s[9] = 0
    g.s[16] = 0
    g.call(15, 1)
    assert.equal(g.s[8], 11)
    assert.equal(g.s[13], 0)
  }
})

test('repeated floodlight pulses at a barricade never compound into runaway motion', async () => {
  const g = await scenario()
  place(g, 24, 7, 1)
  const wall = place(g, 5, 6, 0)
  const j = walker(g, 6.09, 0, 18000)
  g.ef[j + 4] = 0.043
  g.e[j + 6] = 1
  for (let tick = 0; tick < 380; tick++) {
    if (tick === 310) assert.equal(g.call(11, wall), 0)
    g.call(15, 1)
    assert.ok(Math.hypot(g.ef[j + 4], g.ef[j + 5]) < 0.21)
    assert.ok(Math.max(Math.abs(g.ef[j]), Math.abs(g.ef[j + 1])) < 8)
  }
  assert.ok(g.ef[j] < 5.6)
})

test('regular fire has finite shrapnel, while a support strike can clear the whole cluster', async () => {
  const g = await scenario()
  for (let i = 0; i < 140; i++) walker(g, 8, -5)
  g.call(15, 1)
  assert.ok(g.s[12] > 0 && g.s[12] <= 10)
  assert.equal(g.call(8, 8, -5), 0)
  assert.equal(g.s[16], 0)
})

test('automated fire lands on the forecast tick, including across a save and demolition', async () => {
  for (const k of [23, 33]) {
    const g = await scenario()
    if (k === 33) place(g, 15, -2, -4)
    const gun = place(g, k, 6, 0)
    walker(g, 11, 0, 25)
    const { flight, damage } = g.weapon(k)
    assert.equal(flight, k === 23 ? 10 : 6)
    g.call(15, 1)
    if (k === 23) assert.equal(g.call(11, gun), 0)
    g.call(15, flight - 2)
    const loaded = await scenario()
    restore(loaded, serialize(g))
    for (const game of [g, loaded]) {
      assert.equal(game.s[R.airborne], 1)
      game.call(15, 1)
      assert.equal(game.e[2], 25)
      game.call(15, 1)
      assert.equal(game.s[R.airborne], 0)
      assert.equal(game.e[2], 25 - damage)
      assert.equal(countEvent(game, 26), 1)
    }
  }
})
test('a shell hits its landing site, never an enemy that moved clear', async () => {
  const g = await scenario()
  place(g, 23, 6, 0)
  walker(g, 11, 0, 25)
  g.call(15, 1)
  g.ef[0] = 21
  walker(g, 11.6, 0, 25)
  g.call(15, g.weapon(23).flight)
  assert.equal(g.e[2], 25)
  assert.equal(g.e[9], 25 - g.weapon(23).damage)
})

test('the six support previews count the union of impact areas, without spending resources', async () => {
  const g = await scenario()
  place(g, 16, 6, 1)
  place(g, 34, 6, 0)
  const shapes = [
    {
      pattern: [
        [0, 0],
        [-g.mortar.step, 0],
        [-2 * g.mortar.step, 0],
      ],
      radius: g.mortar.radius,
    },
    { pattern: [[0, 0]], radius: g.fireRadius },
    ...g.support,
  ]
  for (let x = -7; x <= 7; x++)
    for (let z = -7; z <= 7; z++) {
      const j = walker(g, x + 10, z)
      g.e[j + 6] = +(x >= 0)
    }
  const before = serialize(g)
  for (const [id, { pattern, radius }] of shapes.entries()) {
    let total = 0,
      asleep = 0
    for (let dx = -7; dx <= 7; dx++)
      for (let dz = -7; dz <= 7; dz++) {
        if (!pattern.some(([x, z]) => Math.hypot(x - dx, z - dz) <= radius)) continue
        total++
        if (dx < 0) asleep++
      }
    assert.deepEqual(g.aim(id, 10, 0), { total, asleep }, 'support ' + id)
    assert.equal(g.call(72 + id, 10, 0), 0)
    assert.equal(serialize(g), before)
  }
  assert.deepEqual(g.aim(2, 13, 0), { error: 32 })
  assert.equal(g.call(50, 13, 0), 32)
  const hits = g.aim(1, 10, 0).total
  assert.equal(g.call(8, 10, 0), 0)
  assert.equal(g.s[12], hits)
  assert.deepEqual(g.aim(1, 10, 0), { error: 9 })
})
test('support preview does not reveal infected in fog, even when a shell can hit them', async () => {
  const g = await scenario()
  g.s[R.fog] = 1
  walker(g, 10, 0)
  walker(g, 11, 0)
  walker(g, 12, 0)
  g.vision[tile(10, 0)] = 2
  g.vision[tile(11, 0)] = 1
  g.vision[tile(12, 0)] = 0
  assert.deepEqual(g.aim(1, 10, 0), { total: 1, asleep: 1 })
  assert.deepEqual(g.aim(1, 11, 0), { total: 1, asleep: 1 })
  assert.deepEqual(g.aim(1, 12, 0), { error: 41 })
  assert.equal(g.call(8, 11, 0), 0)
  assert.equal(g.s[16], 0)
})

test('a Lancer volley pierces one file of six without hitting the neighboring lane', async () => {
  const g = await scenario()
  place(g, 41, 6, 0)
  for (let i = 0; i < g.s[17]; i++) if (g.b[i * 7] !== 41) g.call(62, i, 5)
  const line = Array.from({ length: 7 }, (_, n) => walker(g, 7 + n, 0, 30))
  const outside = walker(g, 9, 0.5, 30)
  const ammo = g.s[R.ammo]
  g.call(15, 1)
  const damage = g.weapon(41).damage
  assert.deepEqual(
    line.map((i) => 30 - g.e[i + 2]),
    [damage, damage, damage, damage, damage, damage, 0],
  )
  assert.equal(g.e[outside + 2], 30)
  assert.equal(g.s[R.ammo], ammo - 2)
  assert.equal(countEvent(g, 31), 1)
})

test('lookout vision and spotting bonus track operational sites without stacking', async () => {
  const g = await scenario()
  const range = g.weapon(6).range
  g.s[R.fog] = 1
  g.call(18)
  assert.notEqual(g.vision[tile(22, 0)], 2)
  const first = place(g, 42, 6, 0)
  assert.equal(g.vision[tile(22, 0)], 2)
  assert.equal(g.weapon(6).range, range + 0.5)
  assert.equal(g.weapon(7).range, 4)
  const second = place(g, 42, -6, 0)
  assert.equal(g.weapon(6).range, range + 0.5)
  assert.equal(g.call(11, first), 0)
  assert.equal(g.vision[tile(22, 0)], 1)
  assert.equal(g.call(11, second), 0)
  assert.equal(g.weapon(6).range, range)
})

test('powered motor pools service both armored roles, leaving ordinary infantry untouched', async () => {
  const g = await scenario()
  const pool = place(g, 43, -2, -4)
  place(g, 44, 6, 0)
  place(g, 36, 6, 1)
  place(g, 7, 6, 2)
  const hp = () => [g.u[2], g.u[8], g.u[14]]
  g.u[2] = g.u[8] = g.u[14] = 10
  g.call(15, 100)
  assert.deepEqual(hp(), [38, 38, 10])
  assert.equal(g.call(11, pool), 0)
  g.call(15, 100)
  assert.deepEqual(hp(), [38, 38, 10])
})
test('steel gate plating and the Bulwark suit reduce incoming bites', async () => {
  for (const [k, harm] of [
    [17, 7],
    [40, 5],
    [7, 4],
    [44, 2],
  ]) {
    const g = await scenario()
    if (k === 44) place(g, 43, -2, -4)
    const id = place(g, k, 6, 0)
    const hp = () => (troop(k) ? g.u[2] : g.b[7 * id + 3])
    const before = hp()
    const i = walker(g, 6, 0, 100)
    g.e[i + 3] = 15
    g.e[i + 6] = 1
    g.call(15, 1)
    assert.equal(before - hp(), harm, 'kind ' + k)
  }
})

test('tactical pause locks all six support orders at the WASM boundary and freezes pending fire', async () => {
  const g = await scenario()
  place(g, 34, 6, 0)
  place(g, 16, 6, 1)
  walker(g, 9, 0)
  const orders = [19, 8, 50, 51, 52, 53]
  for (let i = 0; i < orders.length; i++) assert.equal(g.call(72 + i, 9, 0), 0)
  const saved = serialize(g)
  g.call(89, 1)
  assert.equal(g.s[R.paused], 1)
  const before = g.raw.slice()
  for (const [i, cmd] of orders.entries()) {
    assert.equal(g.call(72 + i, 9, 0), 43)
    assert.equal(g.call(cmd, 9, 0), 43)
  }
  g.call(15, 60)
  assert.deepEqual(g.raw, before)
  assert.equal(serialize(g), saved, 'the input lock stays local')
  place(g, 5, 5, 0)
  assert.equal(g.call(17, 8, 0), 0)
  g.call(89, 0)
  assert.equal(g.call(19, 9, 0), 0)
  g.call(15, 6)
  assert.equal(g.s[23], 394)
  g.call(89, 1)
  const inFlight = g.raw.slice()
  g.call(15, 40)
  assert.deepEqual(g.raw, inFlight)
  g.call(89, 0)
  g.call(15, 40)
  assert.equal(g.s[23], 354)
  assert.ok(countEvent(g, 6) >= 3)
})
