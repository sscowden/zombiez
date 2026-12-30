import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { MeshoptDecoder } from 'meshoptimizer/decoder'
import { validate } from '../src/hybrid/library.js'
import { names } from '../src/catalog.js'
import { upgradeArt } from '../src/art.js'
import { arc, elevation, projectiles } from '../src/hybrid/ordnance.js'
import { frameFor, windowUV } from '../src/hybrid/framing.js'

const file = readFileSync(new URL('../public/models/valley.glb', import.meta.url))
const headerSize = file.readUInt32LE(12)
const model = JSON.parse(file.toString('utf8', 20, 20 + headerSize))
const binary = file.subarray(28 + headerSize)
const nodes = new Map(model.nodes.map((n) => [n.name, n]))

test('every physical site, regional variation, visible upgrade and Staghound has a mesh', () => {
  assert.equal(nodes.size, model.nodes.length, 'unique glTF names')
  for (let k = 0; k < names.length; k++) {
    if ([7, 30, 31, 32, 33, 34, 35, 44].includes(k)) continue // infantry use their illustrated walk cycles
    const id = 'b' + k
    assert.ok(nodes.has(id), names[k])
    for (const tier of [2, 3]) {
      if (upgradeArt(k, tier) && upgradeArt(k, tier) !== upgradeArt(k, tier - 1)) {
        assert.ok(nodes.has(id + 't' + tier), names[k] + ' upgrade ' + tier)
      }
    }
    if (k < 3) for (const r of [1, 2, 3]) assert.ok(nodes.has(id + 'r' + r), names[k] + ' region ' + r)
  }
  for (const k of [0, 6, 22, 23, 25, 28, 36, 41]) {
    const { gun, turret = 'rifle', barrel } = nodes.get('b' + k).extras
    assert.equal(gun.length, 3, names[k])
    assert.ok(barrel > 0 && nodes.has(turret), names[k])
  }
  for (const name of ['b6', 'b6t2', 'b24', 'b42']) assert.equal(nodes.get(name).extras.lens.length, 3)
  const manifest = new Map(Array.from(nodes, ([name, n]) => [name, { meta: n.extras ?? {} }]))
  validate(manifest)
  manifest.delete('searchlamp')
  assert.throws(() => validate(manifest), /searchlamp/)
})

test('the portable glTF library decodes with indexed, textured and weathered geometry', async () => {
  assert.equal(file.toString('utf8', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(4), 2)
  assert.equal(file.readUInt32LE(8), file.length)
  assert.equal(model.images.length, 1)
  assert.equal(model.images[0].mimeType, 'image/webp')
  assert.equal(model.images[0].uri, undefined, 'no sidecar requests')
  await MeshoptDecoder.ready
  const buffers = model.bufferViews.map((view) => {
    const ext = view.extensions?.EXT_meshopt_compression
    if (!ext) return binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
    const { count, byteStride, byteOffset = 0, byteLength, mode, filter } = ext
    const data = new Uint8Array(view.byteLength)
    MeshoptDecoder.decodeGltfBuffer(
      data,
      count,
      byteStride,
      binary.subarray(byteOffset, byteOffset + byteLength),
      mode,
      filter,
    )
    return data
  })
  function values(id) {
    const { type, componentType, count, byteOffset = 0, bufferView } = model.accessors[id]
    const buffer = buffers[bufferView]
    const ArrayType = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[componentType]
    const components = { VEC2: 2, VEC3: 3, SCALAR: 1 }[type]
    return new ArrayType(buffer.buffer, buffer.byteOffset + byteOffset, count * components)
  }
  for (const { name, mesh } of model.nodes) {
    const primitives = model.meshes[mesh].primitives
    assert.equal(primitives.length, 1, name)
    const { attributes: a, indices } = primitives[0]
    const count = model.accessors[a.POSITION].count
    assert.ok(count >= 3, name)
    for (const key of ['NORMAL', 'TEXCOORD_0', 'TEXCOORD_1', 'COLOR_0'])
      assert.equal(model.accessors[a[key]].count, count, name)
    assert.ok(
      values(a.POSITION).every((x) => Number.isFinite(x) && Math.abs(x) < 8),
      name,
    )
    for (const key of ['TEXCOORD_0', 'TEXCOORD_1'])
      assert.ok(
        values(a[key]).every((x) => x >= 0 && x <= 1),
        name + ' ' + key,
      )
    const triangles = values(indices)
    assert.equal(triangles.length % 3, 0, name)
    assert.ok(
      triangles.every((n) => n < count),
      name,
    )
  }
})

test('cached panning preserves world projection and forces a rebuild for rotation or zoom', () => {
  for (const [width, height] of [
    [1440, 900],
    [393, 852],
    [3840, 2160],
  ]) {
    for (const angle of [-2.81, -0.02, 0.785, 1.709, Math.PI])
      for (const pitch of [0.355, 0.604, 0.81]) {
        const right = Math.cos(angle),
          forward = Math.sin(angle)
        const initial = { u: 2, v: -0.88, dx: 14, dy: (14 * height) / width, right, forward, pitch }
        const first = frameFor(initial, width, height)
        const delta = (first.dx - initial.dx) * 0.93
        const moved = {
          ...initial,
          u: initial.u + delta,
          v: initial.v - (0.63 * (first.dy - initial.dy)) / pitch,
        }
        assert.equal(frameFor(moved, width, height, first), first)
        assert.notEqual(
          frameFor({ ...initial, v: initial.v - first.dy / pitch }, width, height, first),
          first,
        )
        assert.notEqual(frameFor({ ...initial, right: right + 0.001 }, width, height, first), first)
        assert.notEqual(frameFor({ ...initial, dx: 8 }, width, height, first), first)
        const [fx, fy, a, b] = windowUV(moved, first)
        for (const x of [0, 0.27, 0.72, 1])
          for (const y of [0, 0.39, 0.61, 1]) {
            const u = (x - 0.5) * fx + a,
              v = (y - 0.5) * fy + b
            assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1)
            assert.ok(Math.abs(moved.u + (2 * x - 1) * moved.dx - (first.u + (2 * u - 1) * first.dx)) < 1e-10)
            assert.ok(
              Math.abs(
                moved.v - ((2 * y - 1) * moved.dy) / pitch - (first.v - ((2 * v - 1) * first.dy) / pitch),
              ) < 1e-10,
            )
          }
      }
  }
})

test('the three command shells walk back to the exact Blood targets, including after a pause', () => {
  const muzzle = [0.7, 2.9, -1]
  const peak = 3.5
  assert.deepEqual(arc(muzzle, 6, 8, peak, 0), muzzle)
  assert.deepEqual(arc(muzzle, 6, 8, peak, 1), [6, 0, 8])
  assert.equal(arc(muzzle, 6, 8, peak, 0.5)[1], peak + muzzle[1] / 2)
  assert.ok(elevation(muzzle, 6, 8, peak) > 0)
  const shots = []
  const scene = {
    meshes: new Map([['b0', { meta: nodes.get('b0').extras }]]),
    visible: () => true,
    add: (key, x, y, z) => {
      if (key === 'shell') shots.push([x, y, z])
    },
    lights: { bulb() {} },
  }
  const g = { s: new Int32Array(137), mortar: { reload: 400, flight: 20, spacing: 8, step: 1.55 } }
  g.s[24] = 6
  g.s[25] = 8
  function positions(elapsed) {
    shots.length = 0
    g.s[23] = 400 - Math.floor(elapsed)
    projectiles(scene, g, elapsed % 1)
    return shots.slice()
  }
  assert.equal(positions(0).length, 0)
  const paused = positions(17.75)
  assert.equal(paused.length, 3)
  assert.deepEqual(positions(17.75), paused)
  for (let i = 0; i < 3; i++) {
    const impact = 20 + i * 8
    const [x, h, z] = positions(impact - 1e-6)[0]
    const expected = 1 - (i * 1.55) / 10
    assert.ok(h > 0 && h < 0.00001)
    assert.ok(Math.abs(x - 6 * expected) < 1e-5)
    assert.ok(Math.abs(z - 8 * expected) < 1e-5)
    assert.equal(positions(impact).length, 2 - i)
  }
})
