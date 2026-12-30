import { locationOf } from './rescue.js'
import { stat as R, barrier, tile } from './sim.js'
export function radar(el, world, g) {
  const ctx = el.getContext('2d')
  const W = el.width,
    H = el.height,
    s = Math.min(W - 12, (H - 12) / 0.76) / (59 * Math.SQRT2)
  const dots = new Uint8Array(256 * 256)
  const terrain = document.createElement('canvas')
  terrain.width = W
  terrain.height = H
  function reset() {
    const c = terrain.getContext('2d')
    c.fillStyle = '#0e1517'
    c.fillRect(0, 0, W, H)
    c.save()
    c.translate(W / 2, H / 2)
    c.scale(s, s * 0.76)
    c.rotate(Math.PI / 4)
    for (let i = 0; i < 3481; i++) {
      const x = (i % 59) - 29,
        z = Math.floor(i / 59) - 29
      c.fillStyle = ['#45463a', '#295565', '#243932', '#69675d', '#5291aa'][g.terrain[i]]
      if (g.terrain[i] === 0)
        c.fillStyle = [['#464739', '#4c4c3f', '#535143', '#45463a'][i % 4], '#889ba5', '#805334', '#505051'][
          g.s[R.region]
        ]
      c.fillRect(x - 0.53, z - 0.53, 1.1, 1.1)
    }
    c.restore()
    const shade = c.createRadialGradient(W / 2, H / 2, 54, W / 2, H / 2, 240)
    shade.addColorStop(0, '#02080a00')
    shade.addColorStop(1, '#02090ce5')
    c.fillStyle = shade
    c.fillRect(0, 0, W, H)
  }
  function draw() {
    ctx.drawImage(terrain, 0, 0)
    ctx.save()
    ctx.translate(W / 2, H / 2)
    ctx.scale(s, s * 0.76)
    ctx.rotate(Math.PI / 4)
    world.shadeMap(ctx)
    ctx.fillStyle = '#fdbc47'
    for (let i = 0; i < 3481; i++)
      if (g.supplies[i] && (!g.s[R.fog] || g.vision[i]))
        ctx.fillRect((i % 59) - 29.53, Math.floor(i / 59) - 29.53, 1.06, 1.06)
    for (let i = 0; i < g.s[17] * 7; i += 7) {
      if (g.b[i + 3] <= 0) continue
      const n = g.spec[g.b[i]][6]
      ctx.fillStyle = g.b[i] === 0 ? '#ffdb78' : barrier(g.b[i]) ? '#b5ac84' : '#eed79d'
      ctx.fillRect(g.bf[i + 1] - n / 2, g.bf[i + 2] - n / 2, n * 0.93, n * 0.93)
    }
    for (let i = 0; i < g.s[18] * 6; i += 6) {
      const chosen = g.roster[(i / 6) * 5 + 2]
      ctx.fillStyle = chosen ? '#c6fffa' : '#5adcff'
      const r = chosen ? 0.64 : 0.46
      ctx.fillRect(g.uf[i] - r, g.uf[i + 1] - r, 2 * r, 2 * r)
    }
    ctx.fillStyle = '#ff5141'
    dots.fill(0)
    for (let i = 0; i < g.s[16] * 7; i += 7) {
      const x = g.ef[i],
        z = g.ef[i + 1]
      if (g.s[R.fog] && g.vision[tile(x, z)] !== 2) continue
      const cell = (Math.floor((x + 32) * 3) << 8) + Math.floor((z + 32) * 3)
      if (!dots[cell]) {
        if (!g.e[i + 6]) ctx.fillStyle = '#a16562'
        ctx.fillRect(x - 0.22, z - 0.22, 0.49, 0.49)
        if (!g.e[i + 6]) ctx.fillStyle = '#ff5141'
      }
      dots[cell] = 1
    }
    ctx.restore()
    const { u, v, span, scale, pitch, turn } = world.view,
      h = innerHeight / scale / pitch
    ctx.strokeStyle = '#e1e6d6'
    ctx.lineWidth = 2
    ctx.save()
    ctx.translate(W / 2 + u * s, H / 2 + v * s * 0.76)
    ctx.scale(1, 0.76)
    ctx.rotate(-turn)
    ctx.strokeRect((-span * s) / 2, (-h * s) / 2, span * s, h * s)
    if (turn) {
      ctx.beginPath()
      ctx.moveTo(-6, (-h * s) / 2 + 7)
      ctx.lineTo(0, (-h * s) / 2)
      ctx.lineTo(6, (-h * s) / 2 + 7)
      ctx.stroke()
    }
    ctx.restore()
    if (g.rescue[0]) {
      const [x, z] = locationOf(g)
      ctx.save()
      ctx.translate(W / 2 + (x - z) * Math.SQRT1_2 * s, H / 2 + (x + z) * Math.SQRT1_2 * s * 0.76)
      ctx.beginPath()
      ctx.arc(0, 0, 12, 0, 2 * Math.PI)
      ctx.fillStyle = '#081a15'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = ctx.fillStyle = '#80ffd1'
      ctx.stroke()
      ctx.fillRect(-8, -2, 16, 4)
      ctx.fillRect(-2, -8, 4, 16)
      ctx.restore()
    }
    ctx.fillStyle = '#f7eacd'
    ctx.font = 'bold 20px Barlow'
    ctx.fillText('N', W / 2 - 7, 23)
    if (g.s[9]) {
      for (let i = 0; i < 4; i++)
        if (g.s[10] === i || g.s[10] === 4) {
          ctx.save()
          ctx.translate(W / 2, H / 2)
          ctx.rotate((Math.PI / 2) * i)
          ctx.translate(i % 2 ? H / 2 - 12 : W / 2 - 12, 0)
          ctx.fillStyle = '#ff714e'
          ctx.beginPath()
          ctx.moveTo(-14, 0)
          ctx.lineTo(3, -12)
          ctx.lineTo(3, 12)
          ctx.fill()
          ctx.restore()
        }
    }
  }
  function center(e) {
    const r = el.getBoundingClientRect()
    world.focus(
      (((e.clientX - r.left) / r.width - 0.5) * W) / s,
      (((e.clientY - r.top) / r.height - 0.5) * H) / s / 0.76,
    )
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    center(e)
  }
  el.onpointermove = (e) => {
    if (el.hasPointerCapture(e.pointerId)) center(e)
  }
  reset()
  return { reset, draw }
}
