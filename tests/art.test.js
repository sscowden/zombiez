import { types } from '../src/catalog.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  atlases,
  atlasFor,
  upgradeArt,
  textureLayout,
  crops,
  shadow,
  infectedStride,
  march,
  vehicles,
  heading,
} from '../src/art.js'

test('each frame is inside its own sheet and the WebGL layout addresses the same crop as Canvas', () => {
  const { pages, layers, bounds } = textureLayout()
  assert.ok(pages.length < atlases.length)
  assert.equal(layers[atlases.length], atlases.length)
  for (let id = 0; id < atlases.length; id++) {
    const png = readFileSync(new URL('../artwork/' + atlases[id] + '.png', import.meta.url))
    assert.equal(png.readUInt32BE(16), 1254, atlases[id])
    assert.equal(png.readUInt32BE(20), 1254, atlases[id])
    const page = pages[layers[id]]
    const q = page.indexOf(id)
    assert.ok(q >= 0 && q < 4)
    const ratio = page.length === 1 ? 1 : 2
    const end = id === atlases.length - 1 ? shadow : id * 9 + 9
    for (let k = id * 9; k < end; k++) {
      assert.equal(atlasFor(k), id, 'cell ' + k)
      const [x, y, w, h] = crops[k]
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1254 && y + h <= 1254, 'cell ' + k)
      const box = Array.from(bounds.slice(k * 4, k * 4 + 4), (v) => Math.round(v * 1254 * ratio))
      assert.deepEqual(box, [1254 * (q % 2) + x, 1254 * Math.floor(q / 2) + y, w, h])
    }
  }
})
test('all four infected use distinct, correctly oriented gait cycles', () => {
  for (const [id, name] of ['shamble', 'brute', 'runner', 'carrier'].entries()) {
    const base = atlases.indexOf(name) * 9
    assert.ok(base > 0 && base + 9 <= shadow)
    for (const [dx, dz, row] of [
      [1, -1, 0],
      [-1, 1, 0],
      [1, 1, 1],
      [-1, -1, 2],
    ]) {
      const poses = new Set()
      for (let tick = 0; tick < 48; tick++) {
        const f = infectedStride(id, dx, dz, tick, 1)
        if (!row) assert.equal(Math.sign(f), Math.sign(dx))
        assert.equal(Math.floor((Math.abs(f) - base) / 3), row)
        poses.add(Math.abs(f))
      }
      assert.equal(poses.size, 3)
    }
  }
})

test('all infantry have directional strides and the armored car uses eight views', () => {
  const group = [7, 30, 31, 32, 33, 34, 35, 44]
  const sheets = ['patrol', 'marksman', 'gunner', 'firecrew', 'rocketeer', 'scout', 'corpsman', 'bulwark']
  for (const [i, kind] of group.entries()) {
    const poses = new Set()
    for (const [x, z, row] of [
      [1, -1, 0],
      [-1, 1, 0],
      [1, 1, 1],
      [-1, -1, 2],
    ]) {
      for (let t = 0; t < 24; t++) {
        const result = march(kind, x, z, t, i)
        const cell = Math.abs(result)
        assert.equal(atlases[Math.floor(cell / 9)], sheets[i])
        assert.equal(Math.floor((cell % 9) / 3), row)
        if (row === 0) assert.equal(Math.sign(result), Math.sign(x))
        poses.add(cell)
      }
    }
    assert.equal(poses.size, 9)
  }
  const angles = [
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
  ]
  const seen = new Set()
  for (const [dir, [x, z]] of angles.entries()) {
    assert.equal(heading(x, z), dir)
    const view = vehicles[dir]
    assert.equal(atlases[Math.floor(view.cell / 9)], 'staghound')
    assert.equal(view.red, dir >= 5)
    assert.ok(view.lamps.length > 0)
    assert.ok(view.muzzle.every(Number.isFinite))
    seen.add(view.cell)
  }
  assert.equal(seen.size, 8)
  const { layers } = textureLayout()
  // The crop table is one RGBA texel per pose, independent of vertex uniforms.
  assert.ok(shadow <= 2048)
  assert.ok(Math.ceil(layers.length / 4) + 4 <= 256)
})

test('both housing types have a distinct silhouette at every level', () => {
  for (const k of [1, 39]) {
    assert.equal(upgradeArt(k, 1), null)
    const cells = [types[k], upgradeArt(k, 2)[0], upgradeArt(k, 3)[0]]
    assert.equal(new Set(cells).size, 3)
    for (const cell of cells) assert.ok(crops[cell])
  }
})
