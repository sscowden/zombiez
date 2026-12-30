import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, stat as R, tile } from '../src/sim.js'
import { restore, serialize } from '../src/saves.js'
const binary = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
test('a patrol charts the field, its contact fades and charted ground survives a save in every region', async () => {
  for (let region = 0; region < 4; region++) {
    const g = await createGame(binary, 42, { region, fog: true })
    const charted = g.s[R.charted]
    assert.ok(charted > 300 && charted < 1250)
    const p = g.supplies.findIndex((v, i) => v && !g.vision[i])
    assert.ok(p >= 0)
    const x = (p % 59) - 29,
      z = Math.floor(p / 59) - 29
    assert.equal(g.call(19, x, z), 41)
    assert.equal(g.call(8, x, z), 41)
    assert.equal(g.call(50, x, z), 41)
    assert.equal(g.call(58, x, z), 40)
    assert.equal(g.call(-5, x, z), 40)
    assert.equal(g.s[23], 0)
    // Isolate exploration from combat. Use actual move and salvage orders.
    g.s[16] = 0
    assert.equal(g.call(40, 4), 0)
    assert.equal(g.call(17, x, z), 0)
    g.call(15, 960)
    assert.equal(g.vision[p], 2)
    assert.equal(g.supplies[p], 0)
    assert.equal(g.call(17, 0, 0), 0)
    g.call(15, 750)
    assert.equal(g.vision[p], 1)
    assert.ok(g.s[R.charted] > charted)
    const loaded = await createGame(binary)
    restore(loaded, serialize(g))
    assert.deepEqual(loaded.vision, g.vision)
    assert.equal(loaded.s[R.fog], 1)
    assert.equal(loaded.s[R.charted], g.vision.filter((k) => k > 0).length)
    assert.equal(loaded.call(19, x, z), 0)
    assert.equal(loaded.call(-5, x, z), 40)
  }
})
test('scouts and powered observers see farther, all weapons can see their own reach', async () => {
  const g = await createGame(binary, 42, { fog: true })
  const before = g.s[R.charted]
  assert.ok(g.sight(34) > g.sight(7))
  assert.ok(g.sight(24) > g.sight(6))
  assert.equal(g.call(134, 6, -6), 0)
  assert.ok(g.s[R.charted] > before)
  assert.equal(g.vision[tile(12, -12)], 2)
  const daylight = g.sight(34)
  g.call(12)
  g.call(15, 1)
  assert.ok(g.sight(34) < daylight)
  for (let k = 0; k < g.spec.length; k++) {
    for (let level = 1; level <= (k === 0 || k >= 30 ? 1 : 3); level++) {
      const gun = g.weapon(k, level)
      if (gun) assert.ok(g.sight(k, level) >= gun.range, 'kind ' + k + ' level ' + level)
    }
  }
  const flood = g.sight(24)
  g.s[R.power] = -1
  assert.ok(g.sight(24) < flood)
  assert.ok(g.sight(38) < 13)
})
test('older colonies stay fully visible and malformed exploration records cannot replace them', async () => {
  const g = await createGame(binary, 42, { fog: true })
  const json = serialize(g)
  for (const edit of [
    (s) => s.vision.pop(),
    (s) => (s.vision[0] = 3),
    (s) => delete s.vision,
    (s) => (s.s[R.fog] = 2),
  ]) {
    const broken = JSON.parse(json)
    edit(broken)
    assert.throws(() => restore(g, JSON.stringify(broken)))
    assert.equal(serialize(g), json)
  }
  const legacy = JSON.parse(serialize(await createGame(binary)))
  delete legacy.vision
  restore(g, JSON.stringify(legacy))
  assert.equal(g.s[R.fog], 0)
  assert.equal(g.call(19, 27, -21), 0)
})
