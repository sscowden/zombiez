import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, stat as R, tile } from '../src/sim.js'
import { activity } from '../src/activity.js'
import { drawRescue } from '../src/rescue.js'

const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
const gpu = { draw() {} }
function observe(g) {
  const positions = []
  const project = (x, z) => {
    const id = g.owner[tile(x, z)]
    assert.ok(id === -1 || [17, 40].includes(g.b[id * 7]), 'person on a solid structure at ' + x + ',' + z)
    positions.push([x, z])
    return [x, z]
  }
  project.depth = (x, z) => x + z
  project.east = (x, z) => x - z
  return { project, positions }
}

test('civilian footpaths stop at closed walls and trigger both gate shutters', async () => {
  const g = await createGame(wasm)
  g.terrain.fill(0)
  g.owner.fill(-1)
  g.s[17] = 3
  // Two entrances separated by a north-south wall. Only the gate connects them.
  for (let id = 0; id < 2; id++) {
    const x = id ? 2 : -4
    g.b[id * 7] = 1
    g.bf[id * 7 + 1] = x + 0.5
    g.bf[id * 7 + 2] = 0.5
    for (let dz = 0; dz <= 1; dz++) for (let dx = 0; dx <= 1; dx++) g.owner[tile(x + dx, dz)] = id
  }
  for (let z = -29; z <= 29; z++) g.owner[tile(0, z)] = z === 1 ? 2 : 3
  g.b[21] = 5
  const { project, positions } = observe(g)
  const workers = activity(g, project)
  for (const kind of [5, 17, 40, 18]) {
    g.b[14] = kind
    workers.rebuild()
    positions.length = 0
    let crossings = 0
    for (let tick = 0; tick < 365; tick++) {
      const last = positions.length
      workers.draw(gpu, 32, tick)
      if (positions.length > last && Math.abs(positions.at(-1)[0]) < 0.5) {
        assert.equal(positions.at(-1)[1], 1)
        assert.ok(workers.traffic[2] >= 1)
        crossings++
      }
    }
    assert.equal(crossings > 0, kind === 17 || kind === 40)
    if (kind === 5 || kind === 18) assert.equal(positions.length, 0)
  }
})

test('evacuees tighten their formation in gates and workers stand clear of nearby walls', async () => {
  const g = await createGame(wasm)
  g.s[16] = 0
  g.s[18] = 1
  g.call(105, 5, 1)
  assert.equal(g.call(117, 5, 0), 0)
  g.rescue[0] = tile(5, 0) + 1
  g.rescue[1] = 1
  const { project, positions } = observe(g)
  for (let i = 0; i <= 50; i++) {
    g.uf[0] = 4 + 0.04 * i
    g.uf[1] = 0.16
    drawRescue(g, gpu, null, 35, project, null, null, i, false, true)
  }
  assert.equal(positions.length, 51 * 3)
  g.s[R.jobs] = tile(6, -2) + 1
  g.terrain[tile(6, -2)] = 2
  const workers = activity(g, project)
  positions.length = 0
  workers.draw(gpu, 35, 5)
  assert.equal(positions.length, 3)
  for (const [x, z] of positions) assert.equal(g.terrain[tile(x, z)], 0)
})
