import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, stat as R } from '../src/sim.js'
import { serialize, restore } from '../src/saves.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
test('save round trip preserves routes, production, queues, weather and artillery', async () => {
  const g = await createGame(bytes, 42, { region: 1, mode: 1, difficulty: 2 })
  assert.equal(g.call(111, -2, -4), 0)
  assert.equal(g.call(30, 1), 0)
  g.call(40, 1)
  g.call(41, 3)
  g.call(17, 8, 8)
  g.call(19, 14, -14)
  g.call(15, 14)
  g.s[19] = 0
  const a = await createGame(bytes, 555)
  restore(a, serialize(g))
  for (const game of [a, g]) {
    game.call(15, 356)
    game.s[19] = 0
  }
  assert.equal(a.s[R.research], 1)
  assert.deepEqual(JSON.parse(serialize(a)), JSON.parse(serialize(g)))
})
test('legacy v1 saves load into Patrol, retaining resources, buildings and rangers', async () => {
  const g = await createGame(bytes)
  const { s, terrain, owner, b, u, e } = JSON.parse(serialize(g))
  const old = JSON.stringify([s.slice(0, 32), terrain, owner, b, u, e])
  g.reset(52, { mode: 1 })
  restore(g, old)
  assert.equal(g.s[21], 42)
  assert.equal(g.s[R.nights], 7)
  assert.equal(g.roster[0], 7)
  assert.equal(g.s[0], 350)
})
test('an invalid import cannot overwrite the current game', async () => {
  const g = await createGame(bytes)
  const original = serialize(g)
  for (const breakIt of [
    (a) => (a.s[8] = -1),
    (a) => (a.b[7] = 1000),
    (a) => (a.roster[3] = 999999),
    (a) => a.terrain.pop(),
    (a) => (a.u[0] = 0x7fc00000),
    (a) => (a.s[17] = 0),
    (a) => (a.queue[4] = 120),
    (a) => a.queue.splice(0, 2, 1, 1),
    (a) => (a.queue[1] = 2),
    (a) => (a.queue[3] = 40),
    (a) => (a.b[3] = 0),
    (a) => (a.b[8] = a.b[1]),
    (a) => (a.owner[a.owner.indexOf(2)] = -1),
    (a) => (a.owner[0] = 1),
    (a) => (a.roster[4] = -1),
    (a) => (a.roster[2] = 5),
    (a) => (a.u[2] = 0),
    (a) => (a.e[6] = 66),
    (a) => (a.s[10] = 12),
    (a) => (a.s[R.recipe] = 77),
    (a) => (a.s[66] = 31),
    (a) => (a.s[23] = -5),
  ]) {
    const data = JSON.parse(original)
    breakIt(data)
    assert.throws(() => restore(g, JSON.stringify(data)))
    assert.equal(serialize(g), original)
  }
})
test('legacy prepaid queues credit only the waiting deposits once, preserving the active project', async () => {
  const g = await createGame(bytes, 42, { mode: 1, fog: true })
  assert.equal(g.call(111, -2, -4), 0)
  for (const id of [1, 3, 5]) assert.equal(g.call(30, id), 0)
  g.call(15, 12)
  const data = JSON.parse(serialize(g))
  const gold = data.s[0],
    steel = data.s[R.steel]
  data.s = [...data.s.slice(0, 120), ...data.s.slice(128, 136)]
  for (const id of [3, 5]) {
    data.s[0] -= g.projects[id][1]
    data.s[R.steel] -= g.projects[id][2]
  }
  restore(g, JSON.stringify(data))
  restore(g, serialize(g))
  assert.equal(g.s[R.fog], 1)
  assert.equal(g.s[R.funded], 1)
  assert.equal(g.queue[3], 12)
  assert.equal(g.s[0], gold)
  assert.equal(g.s[R.steel], steel)
  g.call(30, 3)
  g.call(30, 5)
  assert.equal(g.s[0], gold)
  assert.equal(g.s[R.steel], steel)
  g.call(30, 1)
  assert.equal(g.s[0], gold + g.projects[1][1])
  assert.equal(g.s[R.funded], 0)
})
test('a queued project waits for both funds and steel, then charges once across reloads', async () => {
  const g = await createGame(bytes, 42, { mode: 3 })
  assert.equal(g.call(111, -2, -4), 0)
  g.s[0] = g.projects[1][1]
  g.s[R.steel] = 0
  assert.equal(g.call(30, 1), 0)
  assert.equal(g.call(30, 5), 0)
  assert.equal(g.s[0], 0)
  g.queue[3] = 20 * g.projects[1][0] - 1
  g.call(15, 2)
  assert.equal(g.tech[1], 1)
  assert.equal(g.s[R.funded], 0)
  assert.equal(g.queue[0], 5)
  restore(g, serialize(g))
  g.s[0] = g.projects[5][1] + 1
  g.call(15, 1)
  assert.equal(g.queue[3], 0)
  g.s[R.steel] = g.projects[5][2] + 1
  g.call(15, 1)
  assert.equal(g.s[R.funded], 1)
  restore(g, serialize(g))
  g.call(15, 1)
  assert.equal(g.queue[3], 2)
  assert.equal(g.s[0], 1)
  assert.equal(g.s[R.steel], 1)
  assert.equal(g.s[R.nights], 12)
})
