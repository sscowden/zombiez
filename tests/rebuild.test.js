import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { restore, serialize } from '../src/saves.js'
import { createGame, order, stat as R, tile } from '../src/sim.js'
import { wallShape } from '../src/walls.js'
const bytes = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function game() {
  const g = await createGame(bytes, 42, { mode: 1 })
  g.s[16] = g.s[18] = g.s[19] = 0
  g.terrain.fill(0)
  g.supplies.fill(0)
  g.s[0] = 5000
  g.s[1] = g.s[2] = 500
  g.s[R.steel] = 240
  g.s[R.fuel] = 120
  g.tech.fill(1)
  g.call(18)
  return g
}
function build(g, k, x, z, level = 1) {
  assert.equal(g.call(order(k), x, z), 0, 'build ' + k + ' at ' + x + ',' + z)
  const i = g.owner[tile(x, z)]
  for (let j = 1; j < level; j++) assert.equal(g.call(9, i), 0)
  return i
}
function breach(g, x, z) {
  const p = tile(x, z)
  const i = g.owner[p]
  assert.ok(i > 0)
  g.b[i * 7 + 3] = 1
  g.call(14, x * 100, z * 100)
  g.e[2] = 500
  g.e[3] = 15 - (g.s[15] % 16)
  g.e[6] = 1
  g.call(15, 1)
  assert.equal(g.owner[p], -1)
  g.s[16] = 0
  g.call(18)
  return p
}
test('a breached gun keeps its level and priority after reusing its slot and reloading', async () => {
  const g = await game()
  const tower = build(g, 6, 6, 1, 3)
  assert.equal(g.call(62, tower, 5), 0)
  const p = breach(g, 6, 1)
  assert.equal(g.s[R.ruins], 1)
  assert.equal(build(g, 5, 6, 2), tower)
  const state = serialize(g)
  g.reset(813)
  restore(g, state)
  const original = serialize(g)
  assert.equal(g.call(81, p, 3), 0)
  assert.equal(g.call(82, p, 2), 1)
  assert.equal(serialize(g), original)
  const funds = g.s.slice(0, 5)
  assert.equal(g.call(82, p, 3), 0)
  const i = g.owner[p]
  assert.ok(i > 0 && i !== tower)
  assert.equal(g.priority[i], 5)
  assert.equal(g.priority[tower], 0)
  assert.deepEqual(Array.from(g.b.slice(7 * i + 3, 7 * i + 6)), [1320, 1320, 3])
  for (const j of [0, 1, 2]) assert.equal(g.s[j], funds[j] - g.spec[6][j] * 3)
  assert.equal(g.s[4], funds[4] - 2)
  assert.equal(g.s[R.ruins], 0)
  assert.equal(g.call(82, p, 3), 1)
  assert.equal(g.call(11, i), 0)
  assert.equal(g.s[R.ruins], 0)
})
test('a full rebuild charges for each upgrade and a base rebuild is still possible', async () => {
  const g = await game()
  build(g, 22, 6, 1, 3)
  const p = breach(g, 6, 1)
  g.s[R.steel] = 20
  const state = serialize(g)
  assert.equal(g.call(81, p, 3), 13)
  assert.equal(g.call(82, p, 3), 13)
  assert.equal(serialize(g), state)
  assert.equal(g.call(82, p, 1), 0)
  assert.equal(g.s[R.steel], 0)
  assert.equal(g.b[g.owner[p] * 7 + 5], 1)
})
test('reconstruction observes daylight, fog, enemies, supply and housing food', async () => {
  const g = await game()
  build(g, 1, 6, 1, 2)
  const p = breach(g, 6, 1)
  g.s[9] = 0
  assert.equal(g.call(82, p, 1), 30)
  g.s[9] = 900
  g.s[R.fog] = 1
  g.vision.fill(2)
  g.vision[p + 60] = 1
  assert.equal(g.call(82, p, 1), 40)
  g.vision[p + 60] = 2
  g.call(14, 600, 100)
  assert.equal(g.call(82, p, 1), 3)
  g.s[16] = 0
  g.s[3] = 7
  assert.equal(g.call(82, p, 2), 7)
  assert.equal(g.call(82, p, 1), 0)
})
test('a partial overlap clears a lost footprint and dismissal does not pay a refund', async () => {
  const g = await game()
  build(g, 2, 6, 1)
  const p = breach(g, 6, 1)
  build(g, 5, 8, 2)
  assert.equal(g.s[R.ruins], 1)
  build(g, 5, 7, 2)
  assert.equal(g.s[R.ruins], 0)
  assert.equal(g.ruins[p], 0)
  const q = breach(g, 8, 2)
  const funds = g.s.slice(0, 5)
  assert.equal(g.call(83, q), 0)
  assert.equal(g.call(83, q), 1)
  assert.equal(g.s[R.ruins], 0)
  assert.deepEqual(g.s.slice(0, 5), funds)
})
test('repairing a line is all-or-nothing across different walls, gates and levels', async () => {
  const g = await game()
  for (const [k, z, level] of [
    [5, 1, 3],
    [17, 2, 2],
    [18, 3, 1],
    [6, 0, 1],
  ]) {
    build(g, k, 6, z, level)
    breach(g, 6, z)
  }
  g.s[1] = 21
  const original = serialize(g)
  assert.equal(g.call(84), 5)
  assert.equal(g.call(84, 1), 5)
  assert.equal(serialize(g), original)
  g.s[1] = 22
  const funds = g.s.slice(),
    unchanged = serialize(g)
  assert.equal(g.call(84), 0)
  assert.equal(serialize(g), unchanged)
  assert.equal(g.call(84, 1), 0)
  assert.equal(g.s[0], funds[0] - 44)
  assert.equal(g.s[1], 0)
  assert.equal(g.s[2], funds[2] - 10)
  assert.equal(g.s[R.steel], funds[R.steel] - 3)
  assert.equal(g.s[R.ruins], 1)
  assert.equal(g.owner[tile(6, 0)], -1)
  assert.equal(g.b[g.owner[tile(6, 1)] * 7 + 5], 3)
  assert.equal(g.b[g.owner[tile(6, 2)] * 7 + 5], 2)
})
test('wall joins follow live WASM ownership through salvage, breach, reload and rebuilding', async () => {
  const g = await game()
  const center = build(g, 5, 6, 1, 2)
  const here = () => wallShape(g, 5, 6, 1, g.b[center * 7 + 5])
  build(g, 17, 7, 1)
  build(g, 18, 6, 2)
  const corner = here()
  assert.equal(corner.mesh, 'b5t2Bend')
  assert.equal(corner.mask, 9)
  const branch = build(g, 5, 6, 0)
  assert.equal(here().mesh, 'b5t2Tee')
  assert.equal(g.call(11, branch), 0)
  assert.equal(here(), corner)
  const lost = breach(g, 7, 1)
  assert.equal(here().mask, 10)
  const save = serialize(g)
  g.reset(13)
  restore(g, save)
  assert.equal(here().mask, 10)
  assert.equal(g.call(82, lost, 1), 0)
  assert.equal(here(), corner)
})
test('save import accepts older saves and rejects invented, overlapping or malformed plans', async () => {
  const g = await game()
  const old = JSON.parse(serialize(g))
  delete old.ruins
  build(g, 2, 6, 1)
  const p = breach(g, 6, 1)
  const original = serialize(g)
  for (const [key, plan] of [
    [p, 7 + 64],
    [p, 2],
    [p, 5 + 64 + 256],
    [p, -1],
    [p, 70 + 1536],
    [p, 19 + 64],
    [p, 64],
    [p, 63 + 64],
    [tile(29, 29), 2 + 64],
    [tile(0, 0), 5 + 64],
    [p + 60, 5 + 64],
  ]) {
    const draft = JSON.parse(original)
    draft.ruins[key] = plan
    if (key !== p) draft.s[R.ruins]++
    assert.throws(() => restore(g, JSON.stringify(draft)))
    assert.equal(serialize(g), original)
  }
  restore(g, JSON.stringify(old))
  assert.equal(g.s[R.ruins], 0)
  assert.equal(g.ruins[p], 0)
})
