import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, stat as R } from '../src/sim.js'
import { restore } from '../src/saves.js'
import { scenarios, scenarioPath } from '../src/scenarios.js'

const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function open(m) {
  const g = await createGame(wasm)
  restore(g, readFileSync(new URL('../public' + scenarioPath(m), import.meta.url), 'utf8'))
  return g
}
test('the packaged colonies match the scenario briefings', async () => {
  for (const m of scenarios) {
    const g = await open(m)
    const { s } = g
    assert.equal(s[R.region], m.region)
    assert.equal(s[R.fog], Number(m.fog))
    assert.equal(s[13], 0)
    assert.equal(s[R.difficulty], 1)
    assert.equal(s[8], Number(m.phase.split(' ')[1]))
    assert.equal(s[R.mode], m.mode ?? 1)
    if (m.id === 'eclipse') {
      assert.equal(s[R.wave], 22500)
      assert.equal(s[10], 4)
      for (const k of [40, 41, 42, 43]) assert.ok(s[R.sites + k] > 0, 'missing facility ' + k)
      assert.ok(g.roster.some((k, i) => i % 5 === 0 && k === 44))
    }
    if (m.id === 'signal') assert.ok(g.rescue[0] && s[10] === 1)
    if (m.id === 'dust') assert.ok(s[R.weather] === 1 && !s[9] && s[10] === 1)
    if (m.id === 'ice') assert.ok(s[10] === 2 && s[9] > 0)
    if (m.id === 'last-stand') {
      assert.equal(s[18], 18)
      assert.equal(s[R.research], 24)
      assert.equal(s[R.wave], 20000)
      assert.ok(s[9] > 0 && s[9] <= 20)
      assert.ok(s[14] === 0 && s[23] === 0)
      for (let i = 0; i < 4; i++) assert.equal(g.call(55, i), 0)
    }
  }
})
for (const m of scenarios.filter((m) => m.id === 'last-stand' || m.id === 'eclipse'))
  test(m.name + ' requires intervention and can be won with timed support', async () => {
    for (const defend of [false, true]) {
      const { s, call } = await open(m)
      for (let t = 0; t < 1800 && !s[13]; t++) {
        if (t === 208 && defend)
          for (const order of [
            [19, -9, 9],
            [8, -11, -11],
            [51, 8, -8],
            [52, -9, 9],
            [53, 6, 6],
          ])
            assert.equal(call(...order), 0)
        call(15, 1)
        s[19] = 0
      }
      assert.equal(s[13], defend ? 1 : -1)
    }
  })
