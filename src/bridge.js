import { gradient } from './terrain.js'

// The deck is already baked into the terrain. Project the gantries, cross
// braces and suspended lines from deck coordinates on each terrain redraw.
export function bridge(c, project, scale, [x, z], day, frost) {
  const [cx, cy] = project(x, z)
  if (cx < -3 * scale || cx > innerWidth + 3 * scale || cy < -scale || cy > innerHeight + 3 * scale) return
  const vertex = (along, across, height) =>
    project(x + (along + across) * Math.SQRT1_2, z + (across - along) * Math.SQRT1_2, height)
  const metal = day > 0.5 ? '#594f45' : '#27303a'
  const edge = frost ? '#afcbd5' : '#8c7764'
  const rod = (a, b, weight, color) => {
    c.beginPath()
    c.moveTo(...a)
    c.lineTo(...b)
    c.lineWidth = Math.max(0.65, weight * scale)
    c.strokeStyle = color
    c.stroke()
  }
  c.save()
  for (const side of [-1, 1]) {
    const v = 0.97 * side
    for (const h of [-0.05, 0.28]) {
      rod(vertex(-2.55, v, h), vertex(2.55, v, h), 0.095, '#101519')
      rod(vertex(-2.55, v, h + 0.025), vertex(2.55, v, h + 0.025), 0.022, edge)
    }
    for (let i = -2.5; i <= 2.5; i++) {
      const foot = vertex(i, v, 0)
      const h = Math.abs(i) === 2.5 ? 1.22 : 0.34
      rod(vertex(i, v, -0.15), vertex(i, v, h), 0.125, '#15191e')
      rod(foot, vertex(i, v, h), 0.073, metal)
      rod(vertex(i - 0.04, v, 0), vertex(i - 0.04, v, h), 0.015, edge)
      if (i < 2.5) rod(foot, vertex(i + 1, v, 0.27), 0.04, '#191a1d')
    }
    // The low foreground rail keeps the navigable deck legible.
    if (side === -1) {
      for (const h of [0.99, 1.15]) {
        c.beginPath()
        c.moveTo(...vertex(-2.5, v, h))
        c.quadraticCurveTo(...vertex(0, v, h - 0.88), ...vertex(2.5, v, h))
        c.lineWidth = Math.max(0.6, scale * 0.021)
        c.strokeStyle = '#141719'
        c.stroke()
      }
    }
    for (const end of [-2.5, 2.5]) {
      const [a, b] = vertex(end, v, 1.2)
      const [u, w] = vertex(end, v, 0)
      const intensity = 1 - 0.79 * day
      c.fillStyle = '#131719'
      c.fillRect(a - scale * 0.105, b - scale * 0.14, scale * 0.21, scale * 0.24)
      c.fillStyle = '#ffd68f'
      c.fillRect(a - scale * 0.064, b - scale * 0.085, scale * 0.128, scale * 0.14)
      c.save()
      c.globalAlpha = intensity
      c.globalCompositeOperation = 'lighter'
      gradient(c, a, b, scale * 0.55, '#ff9b32ba')
      c.translate(u, w)
      c.scale(1, 0.56)
      gradient(c, 0, 0, scale * 1.25, '#ff9e3759')
      c.restore()
    }
  }
  c.restore()
}
