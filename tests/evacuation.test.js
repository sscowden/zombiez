import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, tile, stat as R } from '../src/sim.js'
import { restore, serialize } from '../src/saves.js'
const binary = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function dawn(region = 0) {
  const g = await createGame(binary, 42, { region, mode: 1 })
  g.s[9] = 0
  g.s[16] = 0
  g.call(15, 1)
  assert.equal(g.s[8], 2)
  return g
}
const site = (g) => [((g.rescue[0] - 1) % 59) - 29, Math.floor((g.rescue[0] - 1) / 59) - 29]
test('each region offers an accessible rally point on day two and recovers a real moving squad', async () => {
  for (let r = 0; r < 4; r++) {
    const g = await dawn(r)
    const [x, z] = site(g)
    const p = tile(x, z)
    assert.ok(Math.hypot(x, z) > 12 && Math.hypot(x, z) <= 19)
    assert.equal(g.terrain[p], 0)
    assert.equal(g.owner[p], -1)
    assert.equal(g.supplies[p], 0)
    assert.equal(g.call(-5, x, z), 1)
    assert.equal(g.call(40, -1), 0)
    assert.equal(g.call(17, x, z), 0)
    for (let t = 0; t < 780 && !g.rescue[1]; t++) g.call(15, 1)
    assert.ok(g.rescue[1] > 0)
    assert.equal(g.rescue[2], g.contact)
    const loaded = await dawn(r)
    restore(loaded, serialize(g))
    for (const game of [g, loaded]) {
      const hands = game.s[4],
        rate = game.s[5],
        residents = game.s[R.residents]
      assert.equal(game.call(17, 0, 0), 0)
      game.call(15, 600)
      assert.deepEqual([...game.rescue], [0, 0, 0, 1])
      assert.equal(game.s[4], hands + 2)
      assert.equal(game.s[5], rate + 2)
      assert.equal(game.s[R.residents], residents + 2)
    }
  }
})
test('escort timers are consecutive, a casualty drops the beacon, and dusk ends a missed call', async () => {
  const g = await dawn()
  g.s[16] = 0
  const [x, z] = site(g)
  const warp = (id, x, z) => {
    g.uf[id * 6] = x
    g.uf[id * 6 + 1] = z
  }
  warp(2, x, z)
  g.call(15, g.contact - 1)
  assert.equal(g.rescue[2], g.contact - 1)
  assert.equal(g.rescue[1], 0)
  warp(2, 0, 0)
  g.call(15, 1)
  assert.equal(g.rescue[2], 0)
  warp(2, x, z)
  g.call(15, g.contact)
  assert.equal(g.rescue[1], 3)
  g.u[2] = 0
  g.call(15, 1)
  assert.equal(g.rescue[1], 2)
  g.u[8] = 0
  g.call(15, 1)
  assert.equal(g.rescue[1], 0)
  assert.deepEqual(site(g), [x, z])
  warp(2, x, z)
  g.call(15, g.contact)
  assert.equal(g.rescue[1], 3)
  g.call(12)
  g.call(15, 1)
  assert.deepEqual([...g.rescue], [0, 0, 0, 0])
})
test('a missing or corrupt rescue cannot replace a live game', async () => {
  const g = await dawn()
  const original = serialize(g)
  for (const bad of [
    [0, 1, 80, 0],
    [9999, 0, 0, 0],
    [12, 70, 80, 0],
    [100, 1, 79, 0],
    [0, 0, 0, 1000],
  ]) {
    const data = JSON.parse(original)
    data.rescue = bad
    assert.throws(() => restore(g, JSON.stringify(data)))
    assert.equal(serialize(g), original)
  }
  const legacy = JSON.parse(original)
  delete legacy.rescue
  restore(g, JSON.stringify(legacy))
  assert.deepEqual([...g.rescue], [0, 0, 0, 0])
})

test('an escort needs an open step to make contact across a wall', async () => {
  const g = await dawn()
  g.s[16] = 0
  g.s[18] = 1
  g.uf[0] = 4.4
  g.uf[1] = -2
  g.rescue[0] = tile(6, -2) + 1
  g.call(15, g.contact)
  assert.equal(g.rescue[1], 0)
  assert.equal(g.rescue[2], 0)
  assert.equal(g.call(17, 6, -2), 0)
  g.call(15, 200)
  assert.equal(g.rescue[1], 1)
})
