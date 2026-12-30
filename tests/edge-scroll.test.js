import assert from 'node:assert/strict'
import test from 'node:test'
import { edgeScroller, panSpeed } from '../src/edge-scroll.js'

function hold(x, y, speed = 50) {
  const edges = edgeScroller()
  edges.track(x, y, 1200, 800, 0)
  return edges.delta(1000, 0.1, speed)
}

test('only the inside rim of the viewport scrolls, symmetrically on all four sides', () => {
  for (const [x, y] of [
    [12, 12],
    [600, 400],
    [1187, 787],
    [-1, 2],
    [1200, 0],
    [1, 800],
    [10, -1],
  ])
    assert.equal(hold(x, y), null)
  const distance = panSpeed / 10
  assert.deepEqual(hold(0, 300), [-distance, 0])
  assert.deepEqual(hold(1199, 300), [distance, 0])
  assert.deepEqual(hold(600, 0), [0, -distance])
  assert.deepEqual(hold(600, 799), [0, distance])
  assert.ok(hold(1190, 300)[0] > 0 && hold(1190, 300)[0] < distance)
  assert.deepEqual(hold(1199, 300, 25), [distance / 2, 0])
  assert.deepEqual(hold(1199, 300, 100), [distance * 2, 0])
})

test('corners steer smoothly without moving faster', () => {
  for (const x of [0, 1199]) {
    for (const y of [0, 799]) {
      const [dx, dy] = hold(x, y)
      assert.equal(dx < 0, !x)
      assert.equal(dy < 0, !y)
      assert.equal(Math.abs(dx), Math.abs(dy))
      assert.ok(Math.abs(Math.hypot(dx, dy) - panSpeed / 10) < 1e-6)
    }
  }
  const [x, y] = hold(0, 9)
  assert.ok(x < y && y < 0)
})

test('a quick pass is ignored, continuous motion along the edge pans, leaving resets the delay', () => {
  const edges = edgeScroller()
  assert.equal(edges.delta(500, 0.1, 50), null)
  for (let t = 500; t <= 800; t += 10) {
    edges.track(1, t - 320, 1200, 800, t)
    const delta = edges.delta(t, 0.01, 50)
    if (t <= 580) assert.equal(delta, null)
    if (t >= 750) assert.deepEqual(delta, [-panSpeed / 100, 0])
  }
  edges.track(30, 200, 1200, 800, 802)
  assert.equal(edges.delta(880, 0.08, 50), null)
  edges.track(1, 190, 1200, 800, 890)
  assert.equal(edges.delta(900, 0.1, 50), null)
  edges.stop()
  assert.equal(edges.delta(1200, 0.1, 50), null)
})

test('a stationary pointer travels the same distance through the ramp at different frame rates', () => {
  function distance(fps) {
    const edges = edgeScroller()
    edges.track(1199, 250, 1200, 800, 0)
    let total = 0
    for (let i = 1; i <= fps; i++) total += edges.delta((1000 * i) / fps, 1 / fps, 50)?.[0] ?? 0
    return total
  }
  const expected = distance(60)
  assert.ok(expected > panSpeed * 0.75 && expected < panSpeed)
  for (const fps of [5, 24, 30, 90, 144]) assert.ok(Math.abs(distance(fps) - expected) < 1e-6)
})
