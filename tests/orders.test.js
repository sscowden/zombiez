import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, tile } from '../src/sim.js'
import { serialize, restore } from '../src/saves.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))

test('a large group takes separate positions, including after loading a march in progress', async () => {
  const g = await createGame(bytes)
  g.terrain.fill(0)
  g.s[16] = 0
  for (let i = g.s[18]; i < 80; i++) g.call(27, i % 6, -Math.floor(i / 6))
  g.call(40, -1)
  assert.equal(g.call(17, 29, 29), 0)
  const destinations = new Set()
  for (let n = 0; n < 80; n++) {
    const x = g.uf[n * 6 + 4],
      z = g.uf[n * 6 + 5]
    assert.equal(g.roster[n * 5 + 3], tile(x, z) + 1)
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) < 29.5)
    destinations.add(x + ',' + z)
  }
  assert.equal(destinations.size, 80)
  g.call(15, 80)
  const g2 = await createGame(bytes)
  restore(g2, serialize(g))
  for (const sim of [g, g2]) {
    sim.call(15, 800)
    for (let n = 0; n < 80; n++) {
      assert.equal(sim.roster[n * 5 + 3], 0)
      assert.ok(Math.hypot(sim.uf[n * 6] - sim.uf[n * 6 + 4], sim.uf[n * 6 + 1] - sim.uf[n * 6 + 5]) < 0.056)
    }
  }
})

test('a disconnected movement order leaves all previous paths intact', async () => {
  const g = await createGame(bytes)
  g.terrain.fill(0)
  assert.equal(g.call(17, 8, 8), 0)
  const recorded = g.paths.slice()
  const folks = g.u.slice()
  for (let j = 0; j < 59; j++) g.terrain[j * 59 + 2] = 1
  assert.equal(g.call(17, -29, 0), 38)
  assert.deepEqual(g.paths, recorded)
  assert.deepEqual(g.u, folks)
})

test('squads take a straight line on open land and prefer a gate one tile off course', async () => {
  const g = await createGame(bytes)
  g.terrain.fill(0)
  g.s[16] = 0
  g.s[18] = 1
  g.uf[0] = 12
  g.uf[1] = -2
  g.call(40, 0)
  const path = () => Array.from(g.paths.slice(1, 12), (cell) => cell - 1)
  assert.equal(g.call(17, 23, -2), 0)
  assert.deepEqual(
    path(),
    Array.from({ length: 11 }, (_, i) => tile(13 + i, -2)),
  )
  // Place a 5-tile wall on otherwise empty land. Tile -1 is the gate.
  const first = g.s[17]
  for (let i = 0; i < 5; i++) {
    g.owner[tile(17, i - 4)] = first + i
    g.b[(first + i) * 7] = i === 3 ? 17 : 5
  }
  g.s[17] += 5
  assert.equal(g.call(17, 23, -2), 0)
  assert.ok(path().includes(tile(17, -1)))
  assert.ok(!path().includes(tile(17, -2)))
})

test('a saved march through a steel gate keeps the same speed as open ground', async () => {
  const marches = []
  for (const gate of [false, true]) {
    const g = await createGame(bytes)
    g.terrain.fill(0)
    g.supplies.fill(0)
    g.s[16] = g.s[18] = 0
    g.tech[9] = 1
    if (gate) assert.equal(g.call(140, 6, 0), 0)
    assert.equal(g.call(107, 5, 0), 0)
    assert.equal(g.call(40, 0), 0)
    assert.equal(g.call(17, 8, 0), 0)
    g.call(15, 11)
    restore(g, serialize(g))
    assert.equal(Math.round(g.uf[0]), 6)
    g.call(15, 9)
    marches.push(g.uf[0])
  }
  assert.ok(marches[0] > 6.5)
  assert.equal(marches[1], marches[0])
})
