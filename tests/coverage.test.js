import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, tile, stat as R } from '../src/sim.js'
import { batteries } from '../src/fire-control.js'
import { serialize, restore } from '../src/saves.js'
const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
test('gun map counts overlapping reach at tile centers, suppresses silent guns and preserves game state', async () => {
  const g = await createGame(wasm)
  const before = serialize(g)
  assert.equal(g.call(80), 5)
  assert.equal(serialize(g), before)
  assert.ok(g.cover.some((n) => n < 0))
  for (let p = 0; p < 3481; p++) {
    let expected = 0
    if ([0, 4].includes(g.terrain[p])) {
      for (let i = 0; i < g.s[17] * 7; i += 7) {
        const r = g.weapon(g.b[i], g.b[i + 5])?.range ?? 0
        if (Math.hypot((p % 59) - 29 - g.bf[i + 1], Math.floor(p / 59) - 29 - g.bf[i + 2]) < r) expected++
      }
    }
    assert.equal(Math.max(0, g.cover[p]), expected)
  }
  assert.equal(g.call(62, 0, 5), 0)
  assert.equal(g.call(80), 4)
  assert.equal(g.cover[tile(0, 0)], 0)
  assert.equal(g.call(62, 0, 4), 0)
  assert.equal(g.call(80), 5)
  // No ammunition halves fire rate, not coverage.
  g.s[R.ammo] = 0
  assert.equal(g.call(80), 5)
})
test('fog, weather, loss of power and empty fuel tanks change live coverage', async () => {
  const g = await createGame(wasm, 123, { fog: true, region: 2, mode: 1 })
  g.terrain.fill(0)
  g.supplies.fill(0)
  g.tech.fill(1)
  g.s[16] = 0
  g.s[0] = 3000
  g.s[1] = 600
  g.s[2] = 600
  g.s[R.steel] = 500
  assert.equal(g.call(80), 5)
  const normal = g.cover.filter((n) => n > 0).length
  g.s[R.weather] = 1
  g.call(80)
  assert.ok(g.cover.filter((n) => n > 0).length < normal)
  g.s[R.weather] = 0
  assert.equal(g.call(121, -2, -4), 0)
  assert.equal(g.call(125, -1, -4), 0)
  assert.equal(g.call(80), 7)
  g.s[R.power] = -1
  assert.equal(g.call(80), 6)
  g.s[R.fuel] = 0
  assert.equal(g.call(80), 5)
  g.vision.fill(1)
  g.call(80)
  assert.ok(g.cover.every((n) => n === 0))
})

test('every group order changes only that weapon type, including offline sites, and survives a save', async () => {
  const g = await createGame(wasm)
  restore(g, readFileSync(new URL('../public/scenarios/last-stand.json', import.meta.url), 'utf8'))
  const groups = batteries(g)
  assert.deepEqual(
    groups.map(([k]) => k),
    [0, 6, 21, 22, 23, 24, 25, 28],
  )
  g.s[R.fuel] = 0
  g.call(18)
  assert.ok(g.weapon(25).offline)
  for (const [k, ids] of groups) {
    const previous = g.priority.slice()
    const mode = k === 24 ? 4 : 2
    assert.equal(g.call(86, k, mode), 0)
    for (let i = 0; i < g.s[17]; i++) assert.equal(g.priority[i], ids.includes(i) ? mode : previous[i])
  }
  const priorities = g.priority.slice(),
    state = serialize(g)
  g.reset(12)
  restore(g, state)
  assert.deepEqual(g.priority, priorities)
  const towers = groups.find(([k]) => k === 6)[1]
  assert.equal(g.call(62, towers[0], 5), 0)
  for (const i of towers.slice(1)) assert.equal(g.priority[i], 2)
  assert.equal(g.call(86, 6, 3), 0)
  for (const i of towers) assert.equal(g.priority[i], 3)
})
test('targeting by type rejects invalid or empty groups and does not affect later construction', async () => {
  const g = await createGame(wasm)
  const initial = serialize(g)
  for (const [kind, target] of [
    [-1, 2],
    [40, 0],
    [7, 2],
    [23, 2],
    [6, -1],
    [6, 6],
    [1, 3],
    [5, 2],
  ])
    assert.equal(g.call(86, kind, target), 1)
  assert.equal(serialize(g), initial)
  assert.equal(g.call(86, 6, 5), 0)
  assert.equal(g.call(80), 1)
  assert.equal(g.call(106, 6, 1), 0)
  const p = tile(6, 1),
    id = g.owner[p]
  assert.equal(g.priority[id], 0)
  assert.equal(g.call(80), 2)
  assert.equal(g.call(11, id), 0)
  assert.equal(g.call(86, 6, 2), 0)
  assert.equal(g.priority[id], 0)
})
