import { tile } from './sim.js'

// Resample when the HUD updates, then draw the same projected texture at
// any camera position. The counters and gaps are computed inside Blood.
export function gunMap(g, project) {
  const layer = document.createElement('canvas')
  const pad = 14
  layer.width = layer.height = 59 * pad
  const c = layer.getContext('2d')
  const last = new Int32Array(g.cover.length).fill(-2)
  const gaps = []
  let enabled = false,
    guns = 0,
    focus = -1
  function refresh(active) {
    enabled = active
    if (!enabled) return
    guns = g.call(80)
    gaps.length = 0
    for (let i = 0; i < g.cover.length; i++) {
      const n = g.cover[i]
      if (n < 0) gaps.push(i)
      // A light wash preserves silhouettes in the center of a dense colony.
      const occupied = g.owner[i] >= 0
      const stamp = n + (occupied ? 4096 : 0)
      if (stamp === last[i]) continue
      last[i] = stamp
      const x = (i % 59) * pad,
        z = Math.floor(i / 59) * pad
      c.clearRect(x, z, pad, pad)
      if (!n) continue
      c.globalAlpha = occupied ? 0.21 : 1
      c.fillStyle = n < 0 ? '#ed432e66' : n === 1 ? '#f4b85836' : n === 2 ? '#51e5c752' : '#41e6d278'
      c.fillRect(x + 0.5, z + 0.5, pad - 1, pad - 1)
      if (n < 0) {
        c.lineWidth = 0.9
        c.strokeStyle = '#ffc29bcc'
        c.beginPath()
        c.moveTo(x + 4, z + 4)
        c.lineTo(x + 10, z + 10)
        c.moveTo(x + 10, z + 4)
        c.lineTo(x + 4, z + 10)
        c.stroke()
      }
    }
  }
  function draw(ctx) {
    if (!enabled) return
    const [a, b] = project(0, 0),
      [x, y] = project(1, 0),
      [zx, zy] = project(0, 1)
    ctx.save()
    ctx.transform(x - a, y - b, zx - a, zy - b, a, b)
    ctx.drawImage(layer, -29.5, -29.5, 59, 59)
    ctx.restore()
  }
  function status(point) {
    if (!point || point.some((v) => Math.abs(v) > 29)) return guns + ' fixed guns active'
    const n = g.cover[tile(...point)]
    if (n <= 0) return n < 0 ? 'Exposed approach' : 'Outside coverage'
    return n === 1 ? '1 gun in range' : n + ' guns in range'
  }
  function nextGap() {
    const i = gaps.find((p) => p > focus) ?? gaps[0]
    focus = i ?? -1
    return i === undefined ? null : [(i % 59) - 29, Math.floor(i / 59) - 29]
  }
  return {
    draw,
    refresh,
    status,
    nextGap,
    get gaps() {
      return gaps.length
    },
  }
}
