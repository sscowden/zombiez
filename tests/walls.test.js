import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atlasFor, atlases, wallBase } from '../src/art.js'
import { colony } from '../src/hybrid/colony.js'
import { tile } from '../src/sim.js'
import { plannedJoin, towerBarrier, wallShape } from '../src/walls.js'

const glb = readFileSync(new URL('../public/models/valley.glb', import.meta.url))
const model = JSON.parse(glb.toString('utf8', 20, glb.readUInt32LE(12) + 20))
const meshes = new Map(
  model.nodes.map(({ name, mesh, extras }) => {
    const { POSITION } = model.meshes[mesh].primitives[0].attributes
    const { min, max } = model.accessors[POSITION]
    return [name, { name, meta: extras ?? {}, min, max }]
  }),
)
const directions = [
  [1, 0],
  [0, -1],
  [-1, 0],
  [0, 1],
]
const families = [
  [5, 1],
  [5, 2],
  [18, 1],
  [19, 1],
  [17, 1],
  [40, 1],
  [40, 2],
]
function ground() {
  const owner = new Int32Array(59 * 59).fill(-1)
  const b = new Int32Array(120)
  let next = 1
  function put(x, z, k = 5) {
    const id = next++
    owner[tile(x, z)] = id
    b[7 * id] = k
    b[7 * id + 3] = 100
    return id
  }
  return { owner, b, put }
}

// Test the bounds of the actual exported meshes, after yaw, rather than
// reimplementing the renderer's mesh naming convention in the expectation.
function edges({ mesh, yaw }) {
  const { min, max } = meshes.get(mesh)
  const extent = [max[0], -min[2], -min[0], max[2]]
  let mask = 0
  for (let i = 0; i < 4; i++) {
    const edge = (i + Math.round((yaw * 2) / Math.PI)) % 4
    if (extent[i] >= 0.499) mask |= 1 << edge
    else assert.ok(extent[i] < 0.36, mesh + ' has a stray arm')
  }
  return mask
}
test('every four-neighbor layout reaches the correct tile edges in 3D and illustrated views', () => {
  const illustrated = [5, 3, 6, 9, 7, 11, 15]
  for (const [row, [kind, level]] of families.entries()) {
    for (let mask = 0; mask < 16; mask++) {
      const g = ground()
      directions.forEach(([x, z], i) => {
        if (mask & (1 << i)) g.put(x, z, kind === 19 ? 19 : i % 2 ? 18 : 5)
      })
      const shape = wallShape(g, kind, 0, 0, level)
      const expected = [10, 5, 10, 3, 5, 5, 6, 7, 10, 9, 10, 11, 12, 13, 14, 15][mask]
      assert.equal(edges(shape), expected, kind + ' at ' + mask)
      assert.equal(atlases[atlasFor(shape.cell)], 'fortifications')
      assert.equal(Math.floor((shape.cell - wallBase) / 7), row)
      const art = illustrated[(shape.cell - wallBase) % 7]
      const reflected = (art & 1) * 8 + (art & 2) * 2 + (art & 4) / 2 + (art & 8) / 8
      assert.equal(shape.side === 1 ? art : reflected, expected, 'illustration ' + kind + ' at ' + mask)
      if (level === 2) assert.equal(wallShape(g, kind, 0, 0, 3), shape)
    }
  }
})
test('solid runs join both gate types and ignore side defenses, mines, wire and diagonals', () => {
  for (const kind of [6, 19, 20, 21, 22, 28]) {
    const g = ground()
    g.put(0, -1, 17)
    g.put(0, 1, 40)
    g.put(1, 0, kind)
    g.put(-1, 1, 5)
    assert.equal(edges(wallShape(g, 5, 0, 0)), 10)
    assert.equal(edges(wallShape(g, 18, 0, 0)), 10)
    if (kind === 19) assert.equal(edges(wallShape(g, 19, 0, 0)), 5)
    else assert.equal(edges(wallShape(g, 19, 0, 0)), 10)
  }
  const g = ground()
  g.put(-1, 0, 6)
  assert.equal(edges(wallShape(g, 5, 0, 0)), 5)
  assert.equal(wallShape(g, 20, 0, 0), undefined)
  assert.equal(wallShape(g, 6, 0, 0), undefined)
})
test('off-map coordinates never wrap around into the next row, and dead neighbors do not count', () => {
  const g = ground()
  g.put(-29, 1)
  g.put(29, -1)
  const lost = g.put(28, 0)
  g.b[lost * 7 + 3] = 0
  assert.equal(edges(wallShape(g, 5, 29, 0)), 10)
  assert.equal(edges(wallShape(g, 5, -29, 0)), 10)
  assert.equal(edges(wallShape(g, 5, 0, 29)), 5)
})
test('tower legs are closed only between incoming wall ends, including previews', () => {
  const g = ground()
  g.put(0, 0, 6)
  g.put(1, 0)
  g.put(2, 0)
  g.put(0, -1, 19)
  assert.equal(towerBarrier(g, 0, 0), undefined)
  const plan = plannedJoin(g, { k: 17, x: 0, z: 1, ok: true })
  assert.equal(edges(towerBarrier(g, 0, 0, 1, plan)), 9)
  g.put(0, 1, 17)
  assert.equal(towerBarrier(g, 0, 0, 2).mesh, 'b5t2Bend')
  // Extending the gate sideways removes the formerly incoming arm.
  g.put(-1, 1)
  assert.equal(towerBarrier(g, 0, 0), undefined)
})
test('adjacent gates in two parallel walls preserve both passages', () => {
  const g = ground()
  for (const z of [0, 1]) {
    g.put(-1, z)
    g.put(0, z, z ? 17 : 40)
    g.put(1, z, 18)
  }
  for (const z of [0, 1]) assert.equal(edges(wallShape(g, z ? 17 : 40, 0, z)), 5)
})
test('a valid placement previews both halves of a bend and cancelling leaves no trace', () => {
  const g = ground()
  g.put(-1, 0)
  g.put(0, 0)
  const before = g.owner.slice()
  const hover = { k: 40, x: 0, z: 1, ok: true }
  const preview = plannedJoin(g, hover)
  const corner = wallShape(g, 5, 0, 0, 1, preview)
  const gate = wallShape(g, 40, 0, 1)
  assert.equal(edges(corner), 12)
  assert.equal(edges(gate), 10)
  assert.equal(edges(wallShape(g, 5, 0, 0)), 5)
  assert.equal(plannedJoin(g, { ...hover, ok: false }), undefined)
  assert.equal(plannedJoin(g, { ...hover, k: 19 }), undefined)
  assert.deepEqual(g.owner, before)
  g.put(0, 1, 40)
  assert.equal(wallShape(g, 5, 0, 0), corner)
  assert.equal(wallShape(g, 40, 0, 1), gate)
  assert.equal(plannedJoin(g, hover), undefined)
})
test('a gate preview and its moving shutter share the installed mesh and orientation', () => {
  for (const k of [17, 40]) {
    const g = ground()
    g.put(-1, 0)
    g.put(0, 1)
    const id = g.put(0, 0, k)
    g.s = new Int32Array(64)
    g.priority = []
    g.spec = { [k]: [0, 0, 0, 0, 0, 100, 1, 0, 0] }
    g.b[id * 7 + 4] = 100
    const render = colony(g, {}, () => {}, { guns: new Map() })
    const planned = [],
      built = []
    const scene = {
      meshes,
      lights: { bulb() {} },
      preview: (...p) => planned.push(p),
      add: (...p) => built.push(p),
    }
    const shape = wallShape(g, k, 0, 0)
    assert.ok(render.preview(scene, { x: 0, z: 0, k, ok: true }, shape))
    const site = render.site(scene, k, 1, shape)
    const facing = render.facingFor(k, 0, 0, shape)
    const draw = (tick, traffic) => render.draw(scene, site, facing, id * 7, 0, 0, 0, tick, 1, 1, traffic)
    const shut = draw(0, 0)
    assert.equal(shut.height, 1)
    assert.equal(shut.model.name, k === 17 ? 'shutterBend' : 'blastBend')
    assert.deepEqual(
      planned.map((p) => p.slice(0, 5)),
      built.map((p) => p.slice(0, 5)),
    )
    assert.ok(draw(5, 1).height < 0.05)
    assert.equal(draw(10, 0).height, 1)
  }
})
