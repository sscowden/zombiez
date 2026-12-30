import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, order, stat as R, tile } from '../src/sim.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function setup(region = 0) {
  const g = await createGame(bytes, 42, { region, mode: 1 })
  g.s[16] = 0
  return g
}
function place(g, k, x, z) {
  assert.equal(g.call(order(k), x, z), 0, 'kind ' + k + ' at ' + [x, z])
  return g.owner[tile(x, z)]
}
function stock(g) {
  g.s[0] = 3000
  g.s[1] = 400
  g.s[2] = 300
  g.s[R.steel] = 150
}
test('resources really change hands, trades require an exchange and honor the storage limit', async () => {
  const g = await setup()
  assert.equal(g.call(31, 0, 1), 21)
  assert.equal(g.call(112, -2, -4), 16)
  place(g, 11, -2, -4)
  assert.equal(g.call(30, 1), 0)
  assert.equal(g.call(30, 2), 16)
  g.call(15, 320)
  assert.equal(g.tech[1], 1)
  place(g, 12, 2, -2)
  const before = g.s[0],
    timber = g.s[1]
  assert.equal(g.call(31, 0, 1), 0)
  assert.equal(g.s[0], before - g.market[0][0])
  assert.equal(g.s[1], timber + 20)
  assert.equal(g.call(31, 0, -1), 0)
  assert.equal(g.s[1], timber)
  assert.equal(g.s[0], before - 8)
  g.s[1] = g.s[R.storage]
  assert.equal(g.call(31, 0, 1), 22)
  assert.equal(g.call(31, 0, -20), 1)
})
test('parallel projects, cancel refund, pause on lost site and resume on replacement', async () => {
  const g = await setup()
  stock(g)
  const lab = place(g, 11, -2, -4)
  place(g, 9, 2, -2)
  place(g, 15, 2, 0)
  const credit = g.s[0]
  assert.equal(g.call(30, 1), 0)
  assert.equal(g.call(30, 3), 0)
  assert.equal(g.call(30, 5), 0)
  assert.equal(g.s[R.queued], 3)
  assert.equal(g.call(30, 3), 0)
  assert.equal(g.s[0], credit - g.projects[1][1])
  assert.deepEqual([...g.queue.slice(0, 3)], [1, 5, 0])
  g.call(30, 9)
  g.call(30, 17)
  g.call(15, 35)
  assert.equal(g.s[R.projects], 3)
  assert.equal(g.call(11, lab), 0)
  g.call(15, 385)
  assert.equal(g.tech[9], 1)
  assert.equal(g.tech[17], 1)
  assert.equal(g.tech[1], 0)
  assert.equal(g.queue[3], 35)
  assert.equal(place(g, 11, -2, -4), lab)
  g.call(15, 285)
  assert.equal(g.tech[1], 1)
  assert.equal(g.queue[0], 5)
})
test('industrial power deficit suspends projects and manufacturing, recovery restarts both', async () => {
  const g = await setup()
  stock(g)
  const turbine = place(g, 8, 0, 5)
  place(g, 9, -2, -4)
  place(g, 10, 2, -2)
  place(g, 11, 2, 0)
  g.call(30, 1)
  g.s[R.ammo] = 0
  // Night heating load is simulated by losing auxiliary generation.
  g.s[R.region] = 1
  g.s[9] = 380
  g.call(11, turbine)
  assert.ok(g.s[R.power] < 0)
  g.call(15, 100)
  assert.equal(g.s[R.ammo], 0)
  assert.equal(g.queue[3], 0)
  place(g, 8, 0, 5)
  assert.ok(g.s[R.power] > 0)
  g.call(15, 100)
  assert.equal(g.s[R.ammo], 45)
  assert.equal(g.queue[3], 100)
  const steel = g.s[R.steel]
  assert.equal(g.call(32, 2), 0)
  assert.equal(g.s[R.steel], steel - 4)
  assert.equal(g.s[R.shells], 3)
  assert.equal(g.call(32, 0), 0)
  g.call(15, 100)
  assert.equal(g.s[R.shells], 4)
  assert.equal(g.s[R.ammo], 45)
})
test('control groups move on independent routes, hold fire and collect loot once', async () => {
  const g = await setup()
  g.supplies.fill(0)
  g.supplies[tile(8, 8)] = 4
  g.call(40, 0)
  assert.equal(g.s[R.chosen], 1)
  assert.equal(g.call(41, 1), 0)
  assert.equal(g.call(17, 8, 8), 0)
  g.call(40, 1)
  g.call(41, 2)
  g.call(17, -13, 13)
  g.call(44, 1)
  assert.equal(g.roster[9], 1)
  assert.equal(g.call(42, 1), 0)
  assert.equal(g.s[R.chosen], 1)
  assert.equal(g.roster[2], 1)
  g.call(15, 600)
  assert.ok(Math.hypot(g.uf[0] - 8, g.uf[1] - 8) < 0.15)
  assert.ok(Math.hypot(g.uf[6] + 13, g.uf[7] - 13) < 0.15)
  assert.equal(g.s[R.caches], 1)
  assert.equal(g.s[R.rescued], 2)
  assert.equal(g.supplies[tile(8, 8)], 0)
})
test('four maps have distinct rules and all scenarios have a playable opening', async () => {
  for (let region = 0; region < 4; region++) {
    const g = await setup(region)
    assert.equal(g.s[R.nights], 10)
    assert.equal(g.s[R.difficulty], 0)
    assert.equal(g.s[R.wave], 39)
    assert.equal(g.terrain.includes(4), region === 1)
    assert.equal(g.terrain.includes(1), region === 0 || region === 3)
    assert.equal(g.supplies.filter(Boolean).length, region === 3 ? 48 : 18)
    assert.ok(g.s[R.power] > 0)
    g.s[8] = 2
    g.s[9] = 270
    g.call(15, 1)
    assert.equal(g.s[R.weather], [0, 2, 1, 0][region])
  }
})
