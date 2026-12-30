import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, tile } from '../src/sim.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
test('standalone Blood module exposes only the command boundary and runtime', async () => {
  const module = await WebAssembly.compile(bytes)
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  assert.ok(WebAssembly.Module.exports(module).some(({ name }) => name === 'll_root'))
})
test('construction, income, upgrade and salvage update costs and occupancy', async () => {
  const g = await createGame(bytes)
  assert.equal(g.call(5, 0, 0), 1)
  assert.equal(g.call(5, 0, 5), 0)
  const index = g.owner[tile(0, 5)]
  assert.deepEqual([...g.s.slice(0, 3)], [347, 176, 60])
  assert.equal(g.call(9, index), 0)
  assert.equal(g.b[7 * index + 5], 2)
  assert.equal(g.call(11, index), 0)
  assert.equal(g.owner[tile(0, 5)], -1)
  g.call(15, 100)
  assert.deepEqual([...g.s.slice(0, 3)], [367, 187, 62])
})
test('identical seeded maps, wave commands and ticks reproduce state', async () => {
  const g = await createGame(bytes, 87)
  const a = await createGame(bytes, 87)
  for (const game of [g, a]) {
    assert.equal(game.call(17, 3, 0), 0)
    game.call(12)
    game.call(15, 183)
  }
  assert.deepEqual(g.raw, a.raw)
  assert.equal(g.s[9], 0)
  assert.ok(g.s[11] > 0)
  assert.equal(g.call(8, Math.round(g.ef[0]), Math.round(g.ef[1])), 0)
  assert.ok(g.s[12] > a.s[12])
  assert.equal(g.call(8, 4, 4), 9)
})
test('a fallen shelter spawns infected inside the fort', async () => {
  const g = await createGame(bytes)
  const j = g.owner[tile(-4, -4)] * 7
  g.s[16] = 1
  g.b[j + 3] = 1
  g.ef[0] = g.bf[j + 1]
  g.ef[1] = g.bf[j + 2]
  g.e[2] = 20
  g.e[3] = 15
  g.e[6] = 1
  g.call(15, 1)
  assert.equal(g.b[j + 3], 0)
  assert.equal(g.s[16], 4)
  assert.equal(g.s[4], 4)
})
test('neglect loses the colony and stops the clock', async () => {
  const g = await createGame(bytes)
  g.call(15, 30000)
  assert.equal(g.s[13], -1)
  const tick = g.s[15]
  g.call(15, 20)
  assert.equal(g.s[15], tick)
})
for (const seed of [42, 109, 911])
  test('fortification can survive every Keeper wave on map ' + seed, async () => {
    const g = await createGame(bytes, seed, { difficulty: 1 })
    for (let day = 1; day <= 7; day++) {
      assert.equal(g.s[8], day)
      for (const [x, z] of [
        [0, 5],
        [0, -5],
        [5, 0],
        [1, 5],
        [-5, 0],
        [5, 1],
        [2, -5],
        [-3, -5],
      ])
        g.call(5, x, z)
      for (let i = 0; i < g.s[17]; i++) {
        if (g.b[i * 7] === 6) g.call(9, i)
        if (g.b[i * 7 + 3] < g.b[i * 7 + 4]) g.call(10, i)
      }
      for (const [x, z] of [
        [0, 6],
        [0, -6],
        [6, 0],
        [-6, 0],
        [4, -6],
        [6, 4],
        [-4, 6],
        [-6, -4],
      ])
        g.call(6, x, z)
      for (let i = 0; i < 120 && g.s[8] === day && !g.s[13]; i++) {
        g.call(15, 50)
        g.s[19] = 0
      }
    }
    assert.equal(g.s[13], 1)
    assert.equal(g.s[16], 0)
    assert.ok(g.s[12] > 5900)
  })
test('rangers can cross the creek by the bridge and reject blocked targets', async () => {
  const g = await createGame(bytes)
  assert.equal(g.call(7, 0, 0), 1)
  assert.equal(g.call(17, -13, 13), 0)
  g.s[16] = 0
  for (let tick = 0; tick < 450; tick++) {
    g.call(15, 1)
    for (let i = 0; i < g.s[18] * 6; i += 6) {
      assert.equal(g.terrain[tile(g.uf[i], g.uf[i + 1])], 0)
    }
  }
  for (let i = 0; i < g.s[18] * 6; i += 6) {
    assert.ok(Math.hypot(g.uf[i] + 13, g.uf[i + 1] - 13) < 1.6)
  }
})
test('mortar launches and impacts on fixed ticks, survives reload and recharges independently', async () => {
  const g = await createGame(bytes)
  assert.deepEqual(g.mortar, { reload: 400, flight: 20, spacing: 8, radius: 1.65, step: 1.55 })
  g.s[16] = 0
  g.call(14, 1100, -1100)
  assert.equal(g.s[16], 1)
  assert.equal(g.call(19, 30, -11), 11)
  assert.equal(g.call(19, 11, -11), 0)
  assert.equal(g.call(19, 0, 0), 12)
  assert.equal(g.call(8, -12, 12), 0)
  g.s[19] = 0
  g.call(15, 19)
  assert.equal(g.s[12], 0)
  assert.equal(g.s[19], 3)
  const restored = await createGame(bytes)
  restored.raw.set(g.raw)
  for (const game of [g, restored]) {
    for (let i = 0; i < 3; i++) {
      game.call(15, 1)
      assert.equal(game.s[12], 1)
      assert.equal(game.s[19], 5 + i)
      assert.equal(game.fx[24], 24, 'casualty on first impact')
      const launch = i * 5,
        impact = launch + 15 + (i === 0 ? 0 : 5)
      assert.equal(game.fx[launch + 4], 5)
      assert.equal(game.fx[impact + 4], 6)
      assert.equal(game.fxf[launch + 2], game.fxf[impact])
      assert.equal(game.fxf[launch + 3], game.fxf[impact + 1])
      assert.ok(Math.abs(game.fxf[impact] - (11 - i * 1.55 * Math.SQRT1_2)) < 1e-5)
      if (i !== 2) game.call(15, 7)
    }
    game.call(15, 363)
    assert.equal(game.call(19, 12, 12), 12)
    game.call(15, 1)
    assert.equal(game.call(19, 12, 12), 0)
    assert.equal(game.call(8, 0, 0), 9)
  }
  assert.deepEqual(g.raw, restored.raw)
})
