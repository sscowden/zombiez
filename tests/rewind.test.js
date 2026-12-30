import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, stat as R, tile } from '../src/sim.js'
import { serialize, restore } from '../src/saves.js'
import { waveHistory } from '../src/rewind.js'

const binary = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
const game = () => createGame(binary, 42, { mode: 1, fog: true })
const position = (g) => {
  const copy = g.raw.slice()
  copy[19] = copy[R.paused] = 0
  return copy
}

test('exact pre-wave checkpoint at every speed, with and without Call horde', async () => {
  for (const skip of [false, true])
    for (const ticks of [1, 2, 3, 15]) {
      const g = await game(),
        control = await game()
      const history = waveHistory(g)
      const start = skip ? 101 : 1800 - Math.ceil(ticks / 2)
      for (const sim of [g, control]) {
        sim.call(15, start)
        sim.s[19] = 0
        if (skip) sim.call(12)
        assert.equal(sim.call(40, 0), 0)
        assert.equal(sim.call(17, 7, -2), 0)
        assert.equal(sim.call(19, 5, 0), 0)
      }
      const until = control.s[9] - 1
      control.call(15, until)
      const dusk = position(control)
      assert.equal(history.wave, null)
      assert.equal(history.rewind('wave'), false)
      let archive
      history.advance(ticks, () => {
        assert.equal(g.s[9], 1)
        assert.equal(g.s[8], 1)
        assert.deepEqual(position(g), dusk)
        archive = serialize(g)
      })
      control.call(15, ticks - until)
      assert.deepEqual(g.raw, control.raw)
      assert.equal(g.s[9], 0)
      const loaded = await game()
      restore(loaded, archive)
      assert.equal(loaded.s[9], 1)
      assert.equal(loaded.s[23], dusk[23])
      assert.equal(loaded.s[R.difficulty], 0)
      history.advance(64)
      const played = serialize(g)
      for (let n = 0; n < 2; n++) {
        assert.ok(history.rewind('wave'))
        assert.deepEqual(position(g), dusk)
        assert.equal(g.s[R.paused], 1)
        history.advance(40)
        assert.equal(g.s[9], 1)
        g.call(89, 0)
        history.advance(ticks - until)
        history.advance(64)
        // Effect output is drained by the renderer, never part of the timeline.
        const normalize = (json) => {
          const data = JSON.parse(json)
          data.s[19] = 0
          return data
        }
        assert.deepEqual(normalize(serialize(g)), normalize(played))
      }
    }
})

test('manual marker rewinds the map, orders and all stocks, and undo restores the active wave', async () => {
  const g = await game(),
    h = waveHistory(g)
  assert.equal(h.rewind('undo'), false)
  assert.equal(h.rewind('marker'), false)
  const before = position(g)
  h.mark()
  assert.equal(g.call(105, 5, 0), 0)
  g.call(12)
  h.advance(5)
  g.call(8, 5, 0)
  h.advance(6)
  const during = position(g)
  assert.ok(h.wave)
  assert.ok(h.rewind('marker'))
  assert.equal(g.owner[tile(5, 0)], -1)
  assert.deepEqual(position(g), before)
  assert.equal(h.wave, null)
  assert.ok(h.rewind('undo'))
  assert.deepEqual(position(g), during)
  assert.ok(h.wave)
  assert.equal(h.canUndo, false)
  assert.ok(h.rewind('wave'))
  assert.ok(g.owner[tile(5, 0)] >= 0)
  assert.equal(g.s[14], 0)
  assert.equal(g.s[9], 1)
})

test('the last wave survives dawn, advances on the next dusk, and can be retried after defeat', async () => {
  const g = await game(),
    h = waveHistory(g)
  g.call(12)
  h.advance(1)
  assert.equal(h.wave.day, 1)
  for (let t = 0; t < 4000 && g.s[8] === 1; t += 10) h.advance(10)
  assert.equal(g.s[8], 2)
  assert.equal(h.wave.day, 1)
  assert.ok(h.rewind('wave'))
  assert.equal(g.s[8], 1)
  assert.ok(h.rewind('undo'))
  g.call(89, 0)
  for (let t = 0; t < 35000 && !g.s[13]; t += 15) h.advance(15)
  assert.equal(g.s[13], -1)
  const night = g.s[8]
  assert.ok(night >= 2)
  assert.equal(h.wave.day, night)
  assert.ok(h.rewind('wave'))
  assert.equal(g.s[13], 0)
  assert.ok(g.b[3] > 0)
  assert.equal(g.s[9], 1)
  assert.equal(g.s[8], night)
  assert.equal(g.s[R.paused], 1)
  assert.ok(h.rewind('undo'))
  assert.equal(g.s[13], -1)
})

test('mid-wave loads start their own history at the load point', async () => {
  const g = await game()
  restore(g, readFileSync(new URL('../public/scenarios/dust.json', import.meta.url), 'utf8'))
  const h = waveHistory(g),
    atLoad = position(g)
  assert.equal(h.wave.daylight, 0)
  assert.equal(h.wave.day, 8)
  h.advance(100)
  assert.ok(h.rewind('wave'))
  assert.deepEqual(position(g), atLoad)
  g.reset(42)
  const fresh = waveHistory(g)
  assert.equal(fresh.wave, null)
  assert.equal(fresh.canUndo, false)
})
