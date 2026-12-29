import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, tile, stat as R } from '../src/sim.js'

const bytes = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function fortress(radius) {
  const g = await createGame(bytes, 42, { mode: 1 })
  g.terrain.fill(0)
  g.s[16] = 0
  // Use bootstrap placements to isolate the approach geometry from the economy.
  for (let j = -radius; j <= radius; j++)
    for (const sign of [-1, 1]) {
      g.call(25, j, sign * radius)
      if (Math.abs(j) !== radius) g.call(25, sign * radius, j)
    }
  return g
}
test('a closed outer wall screens all four fronts from fresh assault spawns', async () => {
  for (const radius of [20, 28, 29]) {
    const g = await fortress(radius)
    for (let flank = 0; flank <= 4; flank++) {
      const n = 4000
      g.s[16] = 0
      g.call(13, n, flank)
      assert.equal(g.s[16], n)
      for (let i = 0; i < n * 7; i += 7) {
        const x = g.ef[i],
          z = g.ef[i + 1]
        const d = Math.max(Math.abs(Math.round(x)), Math.abs(Math.round(z)))
        assert.ok(d > radius || (radius === 29 && d === 29), 'new wave inside perimeter at ' + x + ',' + z)
        if (radius < 29) assert.equal(g.owner[tile(x, z)], -1)
        if (flank < 4) assert.ok([x - z, x + z, z - x, -x - z][flank] > 0)
      }
    }
  }
})
test('morning sleepers stay outside a secured colony', async () => {
  const g = await fortress(20)
  g.s[9] = 0
  g.call(15, 1)
  assert.equal(g.s[8], 2)
  assert.ok(g.s[16] > 0)
  for (let i = 0; i < g.s[16] * 7; i += 7) {
    assert.equal(g.e[i + 6], 0)
    assert.ok(Math.max(Math.abs(g.ef[i]), Math.abs(g.ef[i + 1])) > 20)
  }
  assert.equal(g.s[R.breaches], 0)
})
