import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trial } from '../scripts/trial.js'
import { regionNames } from '../src/sim.js'

// All construction, upgrades, projects and support strikes in these runs are
// paid for, including the high-ammunition final night. Catch deadlocks as well
// as balancing changes that strand one of the regions.
for (const [region, name] of regionNames.entries()) {
  test('a developed colony can win a full Keeper campaign in ' + name, async () => {
    const result = await trial({ region, seed: 42 })
    assert.equal(result.day, 10)
    assert.equal(result.won, 1)
    assert.ok(result.hp > 0)
    assert.ok(result.research >= 20)
    assert.equal(result.n, 0)
    assert.ok(result.summary.at(-1).killed >= 20000)
    assert.equal(result.summary.length, 10)
    assert.ok(result.summary.every((d) => d.attackSeconds > 0 && d.attackSeconds < 160))
  })
}
test('an unattended Keeper settlement falls before its final siege', async () => {
  const result = await trial({ region: 3, defense: false, seed: 124 })
  assert.equal(result.won, -1)
  assert.ok(result.day < 10)
  assert.ok(result.breaches > 0)
})

for (const [region, name] of regionNames.entries()) {
  test('Dire can be won with player orders against the 24,000 final horde in ' + name, async () => {
    const result = await trial({ region, difficulty: 2, seed: 42 })
    assert.equal(result.day, 10)
    assert.equal(result.won, 1)
    assert.ok(result.hp > 0)
    assert.equal(result.n, 0)
    assert.equal(result.summary.length, 10)
    assert.ok(result.summary.at(-1).killed >= 24000)
  })
}
