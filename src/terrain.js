import { random, uv } from './sim.js'
export function gradient(c, x, y, r, col) {
  const a = c.createRadialGradient(x, y, 0, x, y, r)
  a.addColorStop(0, col)
  a.addColorStop(1, col.slice(0, 7) + '00')
  c.fillStyle = a
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
export function paintTerrain(g, soil) {
  const rng = random(g.seed),
    decor = []
  const paper = document.createElement('canvas')
  paper.width = paper.height = 4096
  const c = paper.getContext('2d')
  c.translate(2048, 2048)
  c.scale(64, 64)
  for (let x = -32; x < 32; x += 16)
    for (let y = -32; y < 32; y += 16) {
      c.save()
      c.translate(x + 8, y + 8)
      c.scale(x % 32 ? -1 : 1, y % 32 ? -1 : 1)
      c.drawImage(soil, -8, -8, 16, 16)
      c.restore()
    }
  c.fillStyle = '#16364a4a'
  c.fillRect(-32, -32, 64, 64)
  for (let i = 0; i < 675; i++)
    gradient(c, rng() * 64 - 32, rng() * 64 - 32, 1 + rng() * 4, i % 2 ? '#06192178' : '#7e928128')
  gradient(c, 0, 0, 10, '#a88a5434')
  function path(points, w) {
    c.beginPath()
    for (let [x, z] of points) c.lineTo(x, z)
    c.lineJoin = c.lineCap = 'round'
    for (let j = 8; j >= 0; j--) {
      c.strokeStyle = j < 2 ? '#9d8a691f' : '#9375540b'
      c.lineWidth = w + j * 0.13
      c.stroke()
    }
  }
  path(
    [
      [-19, 18],
      [-13, 12],
      [-9, 9],
      [-6, 6],
      [-5, 3],
      [-5, 0],
      [-2, 0],
      [0, 2],
      [2, 1],
      [5, 0],
      [7, -1],
      [10, -4],
      [12, -8],
      [19, -15],
    ],
    0.76,
  )
  path(
    [
      [0, -5],
      [0, -2],
      [2, 0],
      [2, 3],
      [0, 5],
      [1, 7],
      [6, 11],
      [9, 11],
      [15, 14],
    ],
    0.62,
  )
  path(
    [
      [-15, -16],
      [-8, -10],
      [-5, -9],
      [0, -5],
    ],
    0.67,
  )
  path(
    [
      [-4, -2],
      [-2, -2],
      [-2, 3],
      [1, 2],
      [2, -2],
      [4, -2],
    ],
    0.49,
  )
  // Tangled tree lines, rock piles and clutter use the same occupancy grid as pathing.
  for (let i = 0; i < g.terrain.length; i++) {
    const t = g.terrain[i],
      x = (i % 59) - 29,
      z = Math.floor(i / 59) - 29
    if (t === 2 || t === 3) {
      const a = x + rng() * 0.42 - 0.21,
        b = z + rng() * 0.42 - 0.21
      const k =
        t === 3 ? (rng() < 0.38 ? 15 : 16) : [9, 10, 9, 9, 10, 11, 11, 12, 13, 14][Math.floor(rng() * 10)]
      const h = (0.62 + rng() * 0.5) * [3.5, 2.6, 3.95, 3.22, 1.54, 2.1, 2.05, 1.56][k - 9]
      if (t === 2 && x + z > 0 && Math.max(Math.abs(x), Math.abs(z)) < 9) {
        decor.push([13, a, b, 1.3, 0.95, 0.32])
        continue
      }
      gradient(c, x, z, 1.66, '#041018c5')
      decor.push([k, a, b, h * (k === 11 ? 0.74 : k === 9 ? 0.83 : 1.05) * (rng() > 0.5 ? 1 : -1), h, 0.38])
    }
  }
  // Shallow creek and a plank crossing on the west approach.
  c.save()
  c.rotate(-Math.PI / 4)
  const bank = (v) => -12.5 - 1.8 * Math.sin(v * 0.33)
  c.beginPath()
  for (let v = -31; v <= 31; v += 0.13) c.lineTo(bank(v) + rng() * 0.16, v)
  for (let i = 0; i < 10; i++) {
    c.strokeStyle = i > 6 ? '#163337ca' : i > 3 ? '#25343788' : '#76786e40'
    c.lineWidth = 4.3 - i * 0.157
    c.stroke()
  }
  for (let i = 0; i < 5000; i++) {
    const v = rng() * 58 - 29,
      side = rng() < 0.5 ? 1 : -1
    c.fillStyle = i % 3 ? '#849fa52b' : '#101c205e'
    c.fillRect(bank(v) + side * rng() * 1.45, v, rng() * 0.23, 0.018)
    if (i % 4 === 0) {
      const x = bank(v) + (1.43 + rng() * 0.53) * side
      c.fillStyle = i % 3 ? '#384141' : '#51514a'
      c.beginPath()
      c.arc(x, v, 0.03 + rng() * 0.1, 0, Math.PI * 2)
      c.fill()
    }
  }
  c.fillStyle = '#0d1216'
  c.fillRect(-15, -1, 5, 2)
  for (let i = 0; i < 30; i++) {
    c.fillStyle = ['#4d4037', '#6c5846', '#544b42', '#48403a'][Math.floor(rng() * 4)]
    c.fillRect(-15 + i / 6, -1, 0.154, 2)
  }
  for (const v of [-1, 0.93]) {
    c.fillStyle = '#252425'
    c.fillRect(-15, v, 5, 0.09)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = '#8c7a62'
      c.fillRect(-15 + i, v - 0.03, 0.12, 0.16)
    }
  }
  for (let j = 0; j < 550; j++) {
    c.fillStyle = j % 2 ? '#0d11154e' : '#ad967539'
    c.fillRect(-15 + rng() * 4.95, rng() * 2 - 1, 0.01, 0.03 + rng() * 0.31)
  }
  for (const v of [-0.83, 0.83]) {
    c.fillStyle = '#1b1918'
    c.fillRect(-15, v, 5, 0.052)
    c.fillStyle = '#655347'
    c.fillRect(-15, v - 0.03, 5, 0.026)
  }
  c.restore()
  for (const [k, u, v, w, h] of [
    [6, -6.65, 0.3, 2.05, 1.84],
    [7, 9, -1.6, 2.28, 1.89],
    [7, -9, 1.24, -2.1, 1.7],
    [17, 7.8, 1.5, 1.67, 2.55],
    [17, -9.2, -1.3, -1.9, 2.75],
    [26, -2.18, 1.39, 0.87, 0.79],
    [26, 2.18, -1, 0.85, 0.79],
    [26, 1.8, 3.05, 0.78, 0.69],
  ]) {
    const [x, z] = uv(u, v)
    gradient(c, x, z, 1.24, '#090d10b3')
    decor.push([k, x, z, w, h, 0.28])
  }
  for (let j = 0; j < 90; j++) {
    const [x, z] = uv((rng() > 0.5 ? -1 : 1) * (7.5 + rng() * 11), rng() * 22 - 11)
    if ((x - z) * Math.SQRT1_2 < -10) continue
    for (let i = 0; i < 18; i++) {
      c.fillStyle = '#53141099'
      c.beginPath()
      c.arc(x + rng() * 0.63, z + rng() * 0.52, 0.006 + rng() ** 5 * 0.115, 0, Math.PI * 2)
      c.fill()
    }
  }
  c.globalCompositeOperation = 'overlay'
  c.globalAlpha = 0.45
  for (let i = -32; i < 32; i += 8) for (let j = -32; j < 32; j += 8) c.drawImage(soil, i, j, 8, 8)
  return { paper, decor }
}
