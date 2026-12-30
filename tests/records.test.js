import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { createGame, stat as R } from '../src/sim.js'
import {
  entries,
  records,
  sections,
  prerequisites,
  projectSite,
  prices,
  availableLevels,
  supportProfile,
} from '../src/records.js'
import { shadow, crops } from '../src/art.js'
import { tools, types } from '../src/catalog.js'
const bytes = fs.readFileSync(new URL('../public/lastlight.wasm', import.meta.url))

test('the field catalog covers each build, project, support, stock and threat exactly once', async () => {
  const g = await createGame(bytes)
  assert.equal(Object.keys(records).length, entries.length)
  assert.deepEqual(
    sections.slice(1).map((group) => entries.filter((e) => e.group === group).length),
    [21, 15, 9, 6, 24, 14, 4],
  )
  for (const e of entries) {
    assert.ok(e.name && e.detail && e.label)
    const cell = e.cell ?? types[e.picture]
    if (cell !== undefined) assert.ok(cell >= 0 && cell < shadow)
  }
  for (const [x, y, w, h] of crops) assert.ok(x >= 0 && y >= 0 && x + w <= 1254 && y + h <= 1254)
  for (let k = 0; k < g.spec.length; k++) {
    assert.ok(records['b' + k])
    for (let level = 1; level <= availableLevels(k); level++) {
      assert.equal(g.weapon(k, level)?.range || 0, g.call(46, k, level) / 100)
    }
    for (const [id, n] of prices(g, k)) assert.ok(n > 0 && records['s' + id])
    assert.ok(prices(g, k, true).every(([id]) => id !== R.power && id !== 4))
  }
  assert.deepEqual(prerequisites(g, 8), [5, 6, 7, 8])
  for (let id = 1; id < 25; id++) {
    const path = prerequisites(g, id)
    assert.equal(new Set(path).size, path.length)
    assert.ok(path.every((j) => j <= id && projectSite(j) === projectSite(id)))
  }
  for (let id = 0; id < 6; id++) {
    const p = supportProfile(g, id)
    assert.equal(p.slot, tools[id][5])
    assert.equal(p.reload, tools[id][6])
    assert.ok(p.hits >= 1 && p.radius > 0)
  }
})

test('weapon data follows combat effects without mutating a colony', async () => {
  const g = await createGame(bytes)
  const initial = g.raw.slice()
  assert.deepEqual(g.weapon(6), {
    range: 4.7,
    splash: 0.56,
    damage: 1,
    delay: 10,
    noise: 4,
    ammo: 1,
    offline: 0,
    flight: 0,
  })
  assert.equal(g.weapon(6, 3).delay, 4)
  assert.equal(g.weapon(6, 3).damage, 3)
  assert.equal(g.weapon(24), null)
  assert.equal(g.weapon(23).flight, 10)
  assert.equal(g.weapon(33).flight, 6)
  assert.deepEqual(g.raw, initial)
  g.tech[23] = g.tech[24] = 1
  assert.equal(g.weapon(7).delay, 9)
  assert.equal(g.weapon(7).damage, 2)
  g.s[R.ammo] = 0
  g.s[R.fuel] = 0
  g.s[R.power] = -1
  assert.equal(g.weapon(7).delay, 18)
  assert.equal(g.weapon(22).delay, 16)
  assert.equal(g.weapon(21).offline, 15)
  assert.equal(g.weapon(25).offline, 14)
  g.s[R.weather] = 1
  assert.equal(g.weapon(7).range, 2.88)
  assert.equal(g.weapon(23).range, 9)
  g.tech[5] = g.s[R.sites + 38] = 1
  g.s[R.power] = 1
  assert.equal(g.weapon(7).range, 3.33)
})
