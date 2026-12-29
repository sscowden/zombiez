import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, tile } from '../src/sim.js'
import { restore, serialize } from '../src/saves.js'
const bytes = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function base() {
  const g = await createGame(bytes, 42, { mode: 1 })
  g.s[16] = 0
  g.terrain.fill(0)
  g.supplies.fill(0)
  g.call(18)
  return g
}
test('patrol returns to the exact origin, survives transfer and respects individual stop orders', async () => {
  const g = await base()
  assert.equal(g.call(63, 11, 0), 10)
  g.call(40, 1)
  g.call(40, 2, 1)
  assert.equal(g.call(63, 11, 0), 0)
  g.call(15, 25)
  assert.equal(g.patrol[5], 1)
  g.call(40, 2)
  g.call(43)
  assert.equal(g.patrol[8], 0)
  g.call(40, 1)
  assert.equal(g.call(63, -60, -60), 1)
  const loaded = await base()
  restore(loaded, serialize(g))
  for (const game of [g, loaded]) {
    let east = 0,
      west = 0,
      passes = 0
    for (let j = 0; j < 480; j++) {
      game.call(15, 1)
      if (game.uf[6] > 10.5 && east === west) {
        east++
        passes++
      }
      if (game.uf[6] < 6.1 && game.uf[7] < -2.9 && west < east) west++
    }
    assert.ok(passes >= 3 && west >= 3)
    assert.equal(game.patrol[5], 1)
    assert.equal(game.call(17, 7, -2), 0)
    assert.equal(game.patrol[5], 0)
  }
})
test('patrol order stays with its owner during casualties and slot reuse', async () => {
  const g = await base()
  g.call(40, 1)
  g.call(63, 10, 0)
  g.u[2] = 0
  g.call(15, 1)
  assert.equal(g.patrol[2], 1)
  assert.equal(g.patrolf[0], 6)
  assert.equal(g.patrolf[1], -3)
  g.call(27, 2, 2)
  assert.equal(g.patrol[(g.s[18] - 1) * 3 + 2], 0)
})
test('priority drives real gunfire and persists until the site is salvaged', async () => {
  const g = await base()
  g.s[18] = 0
  g.call(18)
  const tower = g.owner[tile(5, 5)]
  assert.equal(g.call(62, 1, 1), 1)
  assert.equal(g.call(62, tower, 6), 1)
  const walkers = [
    [6, 5, 3, 1, 0],
    [7, 5, 15, 1001, 0],
    [8, 5, 2, 2002, 0],
    [9, 5, 3, 5, 1],
    [9, 5, 4, 7, 1],
  ]
  for (const [x, z, hp, phase, awake] of walkers) {
    const i = g.s[16] * 7
    g.call(14, x * 100, z * 100)
    g.e[i + 2] = hp
    g.e[i + 3] = phase
    g.e[i + 6] = awake
  }
  for (const [rule, x] of [6, 7, 9, 8, 9, null].entries()) {
    assert.equal(g.call(62, tower, rule), 0)
    const copy = await base()
    restore(copy, serialize(g))
    const rounds = copy.s[28]
    copy.call(15, 1)
    const shots = Array.from({ length: copy.s[19] }, (_, i) => i * 5).filter((i) => copy.fx[i + 4] === 1)
    if (x) {
      assert.equal(shots.length, 1)
      assert.equal(copy.fxf[shots[0] + 2], x, 'rule ' + rule)
      assert.equal(copy.s[28], rounds - 1)
    } else {
      assert.equal(shots.length, 0)
      assert.equal(copy.s[28], rounds)
    }
  }
  g.s[16] = 0
  assert.equal(g.call(11, tower), 0)
  assert.equal(g.call(106, 5, 5), 0)
  assert.equal(g.priority[tower], 0)
})
test('old saves use baseline orders and invalid control states cannot change a colony', async () => {
  const g = await base()
  const data = JSON.parse(serialize(g))
  delete data.priority
  delete data.patrol
  restore(g, JSON.stringify(data))
  assert.ok(g.priority.every((n) => !n) && g.patrol.every((n) => !n))
  const before = serialize(g)
  for (const fn of [
    (a) => (a.patrol[2] = 1),
    (a) => (a.priority[0] = 6),
    (a) => (a.patrol[0] = 0x7fc00000),
  ]) {
    const a = JSON.parse(before)
    fn(a)
    assert.throws(() => restore(g, JSON.stringify(a)))
    assert.equal(serialize(g), before)
  }
})

test('Advance opens fire, holds through reloads, and resumes to the original destination after saving', async () => {
  const g = await base()
  // One ranger outside tower range. A sleeping infected needs two shots.
  g.s[18] = 1
  g.uf[0] = g.uf[4] = 12
  g.uf[1] = g.uf[5] = -2
  assert.equal(g.call(79, 23, -2), 10)
  g.call(40, 0)
  g.call(44, 1)
  assert.equal(g.call(14, 1750, -200), 0)
  g.e[2] = 2
  assert.equal(g.call(79, 23, -2), 0)
  assert.equal(g.roster[4], 0)
  for (let t = 0; t < 45 && g.patrol[2] !== 3; t++) g.call(15, 1)
  assert.equal(g.patrol[2], 3)
  const x = g.uf[0]
  assert.ok(x > 13 && x < 14)
  assert.equal(g.e[2], 1)
  const copy = await base()
  restore(copy, serialize(g))
  for (const game of [g, copy]) {
    game.call(15, 5)
    assert.equal(game.uf[0], x)
    assert.equal(game.patrol[2], 3)
    game.call(15, 155)
    assert.equal(game.s[16], 0)
    assert.ok(Math.abs(game.uf[0] - 23) < 0.06)
    assert.equal(game.patrol[2], 0)
    assert.equal(game.roster[3], 0)
  }
})
test('Hold fire converts an advance into a quiet move. Stop cancels the route', async () => {
  const g = await base()
  g.call(40, 1)
  g.call(79, 11, 0)
  assert.equal(g.patrol[5], 2)
  assert.equal(g.call(79, 30, 1), 1)
  assert.equal(g.patrol[5], 2)
  const goal = g.roster[8]
  g.call(44, 1)
  assert.equal(g.patrol[5], 0)
  assert.equal(g.roster[8], goal)
  assert.equal(g.roster[9], 1)
  g.call(79, 11, 0)
  g.call(43)
  assert.equal(g.roster[8], 0)
  assert.equal(g.patrol[5], 0)
  for (const [mode, quiet] of [
    [2, 1],
    [4, 0],
    [3, 1],
  ]) {
    const state = JSON.parse(serialize(g))
    state.patrol[5] = mode
    state.roster[9] = quiet
    state.roster[8] = goal
    assert.throws(() => restore(g, JSON.stringify(state)))
  }
})
test('role selection does not recall other troops or change existing orders', async () => {
  const g = await base()
  // Two rangers inside our selection, a gunner, and an unselected reserve.
  g.roster[5] = 31
  g.call(40, 0)
  g.call(40, 1, 1)
  g.call(40, 2, 1)
  g.call(41, 3)
  g.call(79, 14, 0)
  const assignments = Array.from(g.patrol)
  const selection = () => Array.from({ length: g.s[18] }, (_, i) => g.roster[i * 5 + 2])
  g.call(45, 7, 1)
  assert.deepEqual(selection(), [1, 0, 1, 0, 0, 0])
  g.call(42, 3)
  g.call(45, 7, 2)
  assert.deepEqual(selection(), [0, 1, 0, 0, 0, 0])
  assert.deepEqual(Array.from(g.patrol), assignments)
  g.call(45, 7)
  assert.deepEqual(selection(), [1, 0, 1, 1, 1, 1])
})
