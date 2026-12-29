import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atlases, textureLayout, crops, shadow, infectedStride } from '../src/art.js'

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
    for (let k = id * 9; k < id * 9 + 9; k++) {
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
