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
