import { random, uv, channel, stat as R } from './sim.js'
export function gradient(c, x, y, r, col) {
  const a = c.createRadialGradient(x, y, 0, x, y, r)
  a.addColorStop(0, col)
  a.addColorStop(1, col.slice(0, 7) + '00')
  c.fillStyle = a
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
export function paintTerrain(g, soil, surfaces) {
  const rng = random(g.seed),
    decor = [],
    region = g.s[R.region],
    frost = region === 1,
    desert = region === 2,
    city = region === 3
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
  c.fillStyle = ['#16364a4a', '#b9d4edf1', '#b36b3ebf', '#43404473'][region]
  c.fillRect(-32, -32, 64, 64)
  // Mirrored edges prevent seams. Two scales and different offsets keep
  // the same pebble or crack from recurring along a conspicuous grid.
  const quadrant = [3, 0, 1, 2][region]
  function surface(layer, offset, amount) {
    c.save()
    c.globalAlpha = amount
    const half = surfaces.width / 2
    const x0 = half * (quadrant % 2) + 6,
      y0 = half * Math.floor(quadrant / 2) + 6
    for (let i = -1; i < 64 / layer + 1; i++)
      for (let j = -1; j < 64 / layer + 1; j++) {
        c.save()
        c.translate((i + 0.5) * layer - 32 + offset, (j + 0.5) * layer - 32 - offset * 0.7)
        c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
        c.drawImage(
          surfaces,
          x0,
          y0,
          half - 12,
          half - 12,
          -layer / 2,
          -layer / 2,
          layer + 0.006,
          layer + 0.006,
        )
        c.restore()
      }
    c.restore()
  }
  surface(13.7, 4.9, [0.42, 0.79, 0.58, 0.63][region])
  surface(7.75, 1.34, 0.19)
  for (let i = 0; i < 675; i++)
    gradient(
      c,
      rng() * 64 - 32,
      rng() * 64 - 32,
      1 + rng() * 4,
      i % 2
        ? ['#06192178', '#4b6f9578', '#2b191857', '#1313227c'][region]
        : ['#7e928128', '#ecfcffad', '#f5c2864c', '#7c8e623d'][region],
    )
  gradient(c, 0, 0, 10, frost ? '#6d787d71' : '#a88a5434')
  if (city) avenues(c, rng)
  if (desert) wash(c, rng)
  if (frost) {
    // Lakes are walkable ice. Their two dips on the map match the Blood grid.
    c.save()
    c.rotate(-Math.PI / 4)
    for (const [x, z, w, h] of [
      [16, -6, 4.8, 6],
      [3, 15, 5.3, 4.1],
    ]) {
      c.save()
      c.translate(x, z)
      c.scale(w, h)
      gradient(c, 0, 0, 1.19, '#225e85f6')
      c.beginPath()
      for (let a = 0; a < Math.PI * 2; a += 0.09) {
        const d = 1 + rng() * 0.06
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      }
      c.closePath()
      c.lineWidth = 0.08
      c.strokeStyle = '#d2f6ffa8'
      c.stroke()
      c.clip()
      c.fillStyle = '#365e7eba'
      c.fillRect(-1, -1, 2, 2)
      c.scale(1 / w, 1 / h)
      fracture(c, rng, 115, w, h)
      c.restore()
    }
    c.restore()
  }
  const tracks = random(g.seed ^ 124813)
  function path(points, w) {
    c.beginPath()
    for (let [x, z] of points) c.lineTo(x, z)
    c.lineJoin = c.lineCap = 'round'
    for (let j = 8; j >= 0; j--) {
      c.strokeStyle = frost ? (j < 2 ? '#352d2838' : '#393e4815') : j < 2 ? '#9d8a691f' : '#9375540b'
      c.lineWidth = w + j * 0.13
      c.stroke()
    }
    // Twin ruts and intermittent grit along the supply routes.
    if (city) return
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const len = Math.hypot(dx, dz)
      c.save()
      c.translate(x, z)
      c.rotate(Math.atan2(dz, dx))
      for (const sign of [-1, 1]) {
        const off = w * 0.32 * sign
        c.fillStyle = frost ? '#262e3d41' : '#18141158'
        c.fillRect(0, off, len, 0.068)
        for (let j = 0; j < len; j += 0.113) {
          c.fillStyle = tracks() > 0.35 ? (frost ? '#2a364654' : '#2115125b') : '#f1d49c42'
          c.fillRect(j, off - 0.05 + tracks() * 0.036, 0.043 + tracks() * 0.019, 0.12 + tracks() * 0.053)
          c.fillStyle = frost ? '#f5ffff72' : '#e3c29750'
          c.fillRect(j, off + sign * (0.12 + tracks() * 0.46), 0.028, 0.024)
        }
      }
      c.restore()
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
      const rng = random(g.seed ^ Math.imul(i + 1, 16777619))
      const a = x + rng() * 0.42 - 0.21,
        b = z + rng() * 0.42 - 0.21
      const p = rng(),
        near = x + z > 0 && Math.max(Math.abs(x), Math.abs(z)) < 9
      let k = t === 3 ? (p < 0.38 ? 15 : 16) : [9, 10, 9, 9, 10, 11, 11, 12, 13, 14][Math.floor(p * 10)]
      if (frost) k = t === 3 ? 74 : p < 0.52 ? 72 : p < 0.9 ? 73 : 12
      if (desert) k = t === 3 ? (p < 0.27 ? 76 : p < 0.72 ? 16 : 77) : p < 0.34 ? 75 : 77
      if (near && t === 2) k = frost ? 74 : desert ? 77 : 13
      if (city) {
        // Ruins occupy the same hard obstacles as rocks. Thin the tall
        // silhouettes on the near side to keep soldiers in view.
        if (!near && Math.abs(x) % 3 === 0 && Math.abs(z) % 3 === 0) k = [51, 52, 78][(i % 5) % 3]
        else if (p < 0.08) k = 80
        else if (p < 0.14) k = 79
        else if (p < 0.24) k = 7
        else k = t === 2 ? (p < 0.78 ? 13 : 12) : 16
      }
      const height =
        [3.5, 2.6, 3.95, 3.22, 1.54, 2.1, 2.05, 1.56][k - 9] ??
        {
          7: 1.47,
          51: 3.3,
          52: 3.8,
          72: 3.45,
          73: 2.93,
          74: 1.73,
          75: 2.87,
          76: 1.98,
          77: 1.48,
          78: 4.36,
          79: 1.83,
          80: 3.7,
        }[k]
      const h = (0.62 + rng() * 0.52) * height * (near ? 0.68 : 1)
      gradient(c, x, z, 1.45, frost ? '#233b5679' : desert ? '#21141696' : '#041018a9')
      const aspect = [11, 72, 80].includes(k) ? 0.74 : k === 9 ? 0.83 : k === 79 ? 1.35 : 1.05
      decor.push([k, a, b, h * aspect * (rng() > 0.5 ? 1 : -1), h, k === 80 ? 0.48 : 0.38, i])
    }
  }
  let crossing = null
  // The bridge marks the only permanent crossing of the unfrozen channel.
  if (!desert) {
    c.save()
    c.rotate(-Math.PI / 4)
    const bank = channel(g.seed, !g.s[R.geography])
    crossing = uv(bank(0), 0)
    const bridgeOffset = bank(0) + 12.5
    c.beginPath()
    for (let v = -31; v <= 31; v += 0.13) c.lineTo(bank(v) + rng() * 0.16, v)
    for (let i = 0; i < 10; i++) {
      c.strokeStyle = frost
        ? i > 6
          ? '#669dc3b6'
          : '#c1e2ff95'
        : i > 6
          ? '#163337ca'
          : i > 3
            ? '#25343788'
            : '#76786e40'
      c.lineWidth = 4.3 - i * 0.157
      c.stroke()
    }
    for (let i = 0; i < 5000; i++) {
      const v = rng() * 58 - 29,
        side = rng() < 0.5 ? 1 : -1
      c.fillStyle = frost ? '#d7faff88' : i % 3 ? '#849fa52b' : '#101c205e'
      c.fillRect(bank(v) + side * rng() * 1.45, v, rng() * 0.23, 0.018)
      if (i % 4 === 0) {
        const x = bank(v) + (1.43 + rng() * 0.53) * side
        c.fillStyle = i % 3 ? '#384141' : '#51514a'
        c.beginPath()
        c.arc(x, v, 0.03 + rng() * 0.1, 0, Math.PI * 2)
        c.fill()
      }
    }
    if (frost) {
      for (let v = -27; v < 28; v += 5) {
        c.save()
        c.translate(bank(v), v)
        fracture(c, rng, 21, 0.8, 2)
        c.restore()
      }
    }
    c.translate(bridgeOffset, 0)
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
  }
  for (let [k, u, v, w, h] of [
    [6, -6.65, 0.3, 2.05, 1.84],
    [7, 9, -1.6, 2.28, 1.89],
    [7, -9, 1.24, -2.1, 1.7],
    [17, 7.8, 1.5, 1.67, 2.55],
    [17, -9.2, -1.3, -1.9, 2.75],
    [26, -2.18, 1.39, 0.87, 0.79],
    [26, 2.18, -1, 0.85, 0.79],
    [26, 1.8, 3.05, 0.78, 0.69],
  ]) {
    if (city && k === 17) k = 80
    if (city && k === 6) k = 79
    if (desert && k === 17) k = 75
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
  c.globalAlpha = frost ? 0.22 : 0.33
  for (let i = -32; i < 32; i += 8) for (let j = -32; j < 32; j += 8) c.drawImage(soil, i, j, 8, 8)
  return { paper, decor, crossing }
}

function fracture(c, rng, count, w, h) {
  for (let i = 0; i < count; i++) {
    let x = (rng() * 2 - 1) * w,
      z = (rng() * 2 - 1) * h
    c.beginPath()
    c.moveTo(x, z)
    const angle = rng() * Math.PI * 2,
      d = 0.08 + rng() * 0.28
    for (let j = 0; j < 5; j++) {
      x += d * Math.cos(angle) + (rng() - 0.5) * 0.14
      z += d * Math.sin(angle) + (rng() - 0.5) * 0.13
      c.lineTo(x, z)
    }
    c.lineWidth = 0.01 + rng() * 0.04
    c.strokeStyle = i % 3 ? '#daf6ff79' : '#2b577e6d'
    c.stroke()
    gradient(c, x, z, 0.18 + rng() * 0.55, '#f2ffff49')
  }
}

function avenues(c, rng) {
  c.save()
  for (let dir = 0; dir < 2; dir++) {
    for (let z = -20; z <= 20; z += 10) {
      for (const [h, color] of [
        [3.9, '#19191fb6'],
        [3.67, '#706958'],
        [3, '#333738'],
        [2.8, '#434444'],
      ]) {
        c.fillStyle = color
        c.fillRect(-31, z - h / 2, 62, h)
      }
      for (let i = -31; i < 31; i += 0.67) {
        c.fillStyle = '#282625'
        c.fillRect(i, z + 1.5, 0.027, 0.32)
        c.fillRect(i, z - 1.8, 0.027, 0.32)
        if (rng() < 0.8) {
          c.fillStyle = '#cbc09d6b'
          c.fillRect(i, z - 0.023, 0.34, 0.05)
        }
      }
      for (let x = -20; x <= 20; x += 10) {
        for (let j = 0; j < 9; j++) {
          c.fillStyle = '#dbd0b037'
          c.fillRect(x - 2.68, z - 1.3 + j * 0.31, 0.62, 0.16)
        }
      }
      for (let j = 0; j < 950; j++) {
        const x = rng() * 62 - 31,
          y = z + rng() * 3.83 - 1.915
        c.fillStyle = j % 4 ? '#27232787' : '#92886b6d'
        c.fillRect(x, y, rng() * 0.14, rng() * 0.084)
        if (j % 25 === 0) gradient(c, x, y, rng() * 0.9, '#171313ba')
      }
    }
    c.rotate(Math.PI / 2)
  }
  c.restore()
}
function wash(c, rng) {
  c.save()
  c.rotate(-0.68)
  for (let i = 0; i < 600; i++) {
    const x = rng() * 72 - 36,
      z = rng() * 72 - 36,
      w = 0.45 + rng() * 3.25
    c.strokeStyle = i % 2 ? '#ffb7711d' : '#431b1533'
    c.lineWidth = 0.018 + rng() * 0.06
    c.beginPath()
    c.moveTo(x, z)
    c.quadraticCurveTo(x + w * 0.55, z - 0.3, x + w, z + 0.12)
    c.stroke()
  }
  c.restore()
}
