import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createGame, stat as R, tile } from '../src/sim.js'
import { serialize, restore } from '../src/saves.js'
const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
const game = async () => {
  const g = await createGame(wasm, 42, { mode: 1 })
  g.s[16] = 0
  g.terrain.fill(0)
  g.supplies.fill(0)
  for (const x of [7, 8, 10]) for (let z = -1; z <= 1; z++) g.terrain[tile(x, z)] = x === 8 ? 3 : 2
  return g
}
test('work parties reserve resources and resume in daylight across saves', async () => {
  const g = await game(),
    workers = g.s[4],
    cost = g.s[0]
  assert.equal(g.call(58, 7, 0), 0)
  assert.equal(g.s[0], cost)
  assert.equal(g.call(59, 7, 0), 0)
  assert.equal(g.s[4], workers - 3)
  assert.equal(g.s[0], cost - 35)
  assert.equal(g.call(59, 8, 0), 36)
  assert.equal(g.call(59, 10, 1), 0)
  assert.equal(g.s[4], workers - 6)
  assert.equal(g.call(60, 1), 0)
  assert.equal(g.s[4], workers - 3)
  assert.equal(g.s[0], cost - 35)
  assert.equal(g.call(59, 6, 0), 33)
  g.call(15, 120)
  const a = await createGame(wasm)
  restore(a, serialize(g))
  const stock = a.s[1],
    stone = a.s[2]
  for (const w of [g, a]) {
    assert.equal(w.s[R.jobs + 1], 40)
    w.call(15, 40)
    assert.equal(w.s[R.cleared], 6)
    assert.equal(w.s[1] - stock, 24)
    assert.equal(w.s[2] - stone, 18)
    assert.equal(w.s[4], workers)
    assert.equal(w.terrain[tile(7, 0)], 0)
    assert.equal(w.terrain[tile(8, 0)], 0)
    assert.equal(w.terrain[tile(10, 0)], 2)
    assert.equal(w.call(101, 7, 0), 0)
  }
})
test('work pauses during a raid, then continues after dawn', async () => {
  const g = await game()
  assert.equal(g.call(59, 7, 0), 0)
  g.call(12)
  g.call(15, 30)
  assert.equal(g.s[R.jobs + 1], 159)
  assert.equal(g.call(59, 10, 1), 34)
  g.s[16] = 0
  g.call(15, 2)
  assert.equal(g.s[R.jobs + 1], 158)
})
test('local noise accumulates, wakes sleepers and fades, with rain damping the signal', async () => {
  for (const rain of [false, true]) {
    const g = await game()
    g.s[8] = rain ? 3 : 1
    g.call(18)
    g.call(14, 1200, 0)
    const p = tile(12, 0)
    assert.equal(g.s[16], 1)
    assert.equal(g.call(59, 7, 0), 0)
    g.call(15, 20)
    const peak = g.noise[p]
    assert.ok(peak > 0 && peak < 70)
    assert.equal(g.s[11], 0)
    g.call(15, 20)
    assert.equal(g.s[R.roused], rain ? 0 : 1)
    g.call(15, 380)
    assert.equal(g.noise[p], 0)
  }
})
