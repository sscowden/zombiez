import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, tile, stat as R } from '../src/sim.js'
import { serialize } from '../src/saves.js'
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
