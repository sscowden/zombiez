import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, order, stat as R, tile } from '../src/sim.js'
import { restore, serialize } from '../src/saves.js'
import { nightWarning } from '../src/supplies.js'

const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
async function setup(region = 0) {
  const game = await createGame(wasm, 42, { region, mode: 1 })
  game.s[16] = 0
  game.s[0] = 4000
  game.s[1] = game.s[2] = 550
  game.s[R.steel] = 230
  game.s[R.fuel] = 120
  game.tech.fill(1)
  game.terrain.fill(0)
  game.supplies.fill(0)
  game.call(18)
  return game
}
function place(g, k, x, z, level = 1) {
  assert.equal(g.call(order(k), x, z), 0, 'place ' + k)
  const id = g.owner[tile(x, z)]
  for (let j = 1; j < level; j++) assert.equal(g.call(9, id), 0)
}
const ids = [0, 1, 2, R.steel, R.fuel, R.ammo, R.shells]
function checkCycle(g) {
  const snap = serialize(g)
  const net = g.industry().slice()
  assert.equal(serialize(g), snap, 'inspecting output does not alter the save')
  const before = g.s.slice()
  g.call(15, 100 - (g.s[15] % 100))
  for (const id of ids) assert.equal(g.s[id], before[id] + net[id], 'resource ' + id)
  return net
}
test('the supply forecast follows the paid cycle from newly mined stone to a nearly full store', async () => {
  const g = await setup()
  place(g, 9, -2, -4, 2)
  place(g, 10, 2, -2, 3)
  g.s[2] = 0
  g.s[R.steel] = 0
  g.s[R.ammo] = g.capacity(R.ammo) - 17
  g.s[1] = g.capacity(1)
  const net = checkCycle(g)
  assert.equal(net[1], 0)
  assert.equal(net[2], 0)
  assert.equal(net[44], 2)
  assert.equal(net[45], 2)
  assert.equal(net[R.steel], 6)
  assert.equal(net[R.ammo], 17)
  assert.equal(g.call(32, 0), 0)
  g.s[R.shells] = 19
  const more = checkCycle(g)
  assert.equal(more[R.ammo], 0)
  assert.equal(more[R.shells], 1)
  assert.equal(more[45], 4)
  assert.equal(g.s[R.shells], g.capacity(R.shells))
  assert.equal(checkCycle(g)[R.shells], 0)
})
test('the stored scenario balances match a real production tick at each recipe', async () => {
  for (const mode of [0, 1, 2]) {
    const g = await setup()
    restore(g, readFileSync(new URL('../public/scenarios/ice.json', import.meta.url), 'utf8'))
    g.s[16] = 0
    g.s[18] = 0
    g.call(18)
    for (let j = 0; j < mode; j++) assert.equal(g.call(32, 0), 0)
    const net = checkCycle(g)
    assert.equal(net[R.steel], [6, -4, 8][mode])
    assert.equal(net[R.ammo], [17, 0, 0][mode])
    assert.equal(net[R.shells], [0, 3, 0][mode])
  }
})
test('the power forecast matches actual nightfall in each climate, with and without diesel', async () => {
  for (const region of [0, 1, 2, 3]) {
    const g = await setup(region)
    place(g, 37, 6, 1, 2)
    place(g, 14, 2, -2, 2)
    const flow = g.industry().slice()
    assert.equal(flow[47], region === 2 ? 28 : 18)
    assert.equal(flow[41] - flow[42], 80)
    assert.equal(flow[43], region === 1 ? Math.floor(g.s[R.residents] / 4) : 0)
    assert.equal(g.s[R.power] - flow[41], flow[43] + flow[47])
    g.call(12)
    g.call(15, 1)
    assert.equal(g.s[9], 0)
    assert.equal(g.s[R.power], flow[41])
    g.s[R.fuel] = 0
    g.call(18)
    assert.equal(g.s[R.power], flow[42])
  }
})
test('a blackout warning appears only while nightfall would disable the grid', async () => {
  const g = await setup(1)
  place(g, 37, 6, 1)
  place(g, 16, -2, -4)
  place(g, 21, 6, 2)
  assert.ok(g.s[R.power] > 0)
  assert.match(nightWarning(g, g.industry()), /At night/)
  place(g, 8, 6, 3)
  assert.equal(nightWarning(g, g.industry()), '')
})
test('stock above capacity is retained when a depot is lost and the last diesel reserve is debited', async () => {
  const g = await setup()
  place(g, 14, 2, -2, 2)
  place(g, 13, -2, -4)
  const cap = g.capacity(R.fuel)
  g.s[R.fuel] = cap + 25
  g.s[1] = g.capacity(1) + 3
  const net = checkCycle(g)
  assert.equal(net[R.fuel], -2)
  assert.equal(g.s[R.fuel], cap + 23)
  assert.equal(net[1], 0)
  g.s[R.fuel] = 1
  g.call(18)
  const partial = checkCycle(g)
  assert.equal(partial[46], 1)
  assert.equal(partial[R.fuel], 3)
  assert.equal(g.s[R.fuel], 4)
})
