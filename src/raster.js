import { atlasFor, crops, shadow } from './art.js'

// Same projected draw list as WebGL. A fixed set of depth buckets gives
// painter's order without allocating or sorting an object per infected.
export function raster(canvas, images) {
  const c = canvas.getContext('2d')
  if (!c) throw Error('This browser cannot create a game canvas.')
  const head = new Int32Array(8192)
  const capacity = 32768,
    next = new Int32Array(capacity)
  const data = new Float32Array(capacity * 7)
  const cache = new Map()
  const selectedIds = new Uint16Array(256)
  let used = 0,
    selectedCount = 0
  head.fill(-1)
  function sprite(k, flip, edge, dim) {
    // Pre-filter each small sprite once. Drawing the 1254px originals for
    // every 8px walker is expensive on CPU-only implementations.
    const key = k * 64 + (flip ? 1 : 0) + edge * 2 + dim * 16
    let out = cache.get(key)
    if (out) return out
    out = document.createElement('canvas')
    const n = 24 << edge
    out.width = out.height = n
    const p = out.getContext('2d')
    if (k === shadow) {
      const falloff = p.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
      falloff.addColorStop(0, '#050a108a')
      falloff.addColorStop(1, '#050a1000')
      p.fillStyle = falloff
      p.fillRect(0, 0, n, n)
    } else {
      p.imageSmoothingQuality = 'high'
      if (flip) p.setTransform(-1, 0, 0, 1, n, 0)
      p.drawImage(images[atlasFor(k)], ...crops[k], 0, 0, n, n)
      if (dim) {
        // Preserve the warm highlights of lamps and windows through dusk.
        const im = p.getImageData(0, 0, n, n),
          d = im.data
        for (let j = 0; j < d.length; j += 4) {
          if (d[j + 3] === 0) continue
          const lit = Math.min(1, Math.max(0, Math.min(d[j] - 145, d[j] - d[j + 2] - 12) / 70))
          const f = dim * 0.5 * (1 - lit)
          d[j] *= 1.03 - 0.51 * f + 0.25 * lit
          d[j + 1] *= 1.04 - 0.41 * f + 0.09 * lit
          d[j + 2] *= 1.04 - 0.21 * f
        }
        p.putImageData(im, 0, 0)
      }
    }
    cache.set(key, out)
    return out
  }
  return {
    backend: 'Canvas 2D',
    draw(k, x, y, w, h, depth, light = 1, opacity = 1, selected = false) {
      const size = Math.abs(w)
      if (
        x + size / 2 < 0 ||
        x - size / 2 > innerWidth ||
        y + h / 2 < 0 ||
        y - h / 2 > innerHeight ||
        used >= capacity
      )
        return
      // Shadows sit on the ground above scorch marks and below every upright object.
      if (k === shadow) depth = -44
      const bin = Math.max(0, Math.min(head.length - 1, Math.floor((depth + 49) * 80)))
      next[used] = head[bin]
      head[bin] = used
      if (selected && selectedCount < selectedIds.length) selectedIds[selectedCount++] = used
      const j = used++ * 7
      data[j] = k
      data[j + 1] = x
      data[j + 2] = y
      data[j + 3] = w
      data[j + 4] = h
      data[j + 5] = light
      data[j + 6] = opacity
    },
    end(day, region, lighting, scale, u) {
      const dpr = canvas.width / innerWidth
      c.setTransform(dpr, 0, 0, canvas.height / innerHeight, 0, 0)
      c.clearRect(0, 0, innerWidth, innerHeight)
      const night = Math.round((1 - day) * 2)
      for (let bin = 0; bin < head.length; bin++) {
        for (let i = head[bin]; i >= 0; i = next[i]) {
          const j = i * 7,
            k = data[j],
            x = data[j + 1],
            y = data[j + 2],
            w = data[j + 3],
            h = data[j + 4]
          const size = Math.abs(w),
            span = Math.max(h, size) * dpr
          const level = k === shadow || span < 20 ? 0 : span < 43 ? 1 : span < 84 ? 2 : span < 163 ? 3 : 4
          const depth = bin / 80 - 49,
            east = (x - innerWidth * 0.5) / scale + u
          const index =
            (Math.round((depth - east) * Math.SQRT1_2) + 29) * 59 +
            Math.round((depth + east) * Math.SQRT1_2) +
            29
          const warm = lighting[index * 2] || 0
          const beam = lighting[index * 2 + 1] || 0
          const dim =
            k === shadow
              ? 0
              : Math.max(0, night - Math.floor(Math.max(0, data[j + 5] - 1) * 2 + warm / 99 + beam / 115))
          c.globalAlpha = data[j + 6]
          c.drawImage(sprite(k, w < 0, level, dim), x - size / 2, y - h / 2, size, h)
        }
      }
      // Canvas has no depth comparison. A faint second copy leaves the
      // silhouette recognizable even when the first is under a building.
      c.globalAlpha = 0.29
      for (let n = 0; n < selectedCount; n++) {
        const j = selectedIds[n] * 7
        const w = Math.abs(data[j + 3]),
          h = data[j + 4]
        c.drawImage(
          sprite(data[j], data[j + 3] < 0, Math.min(4, Math.max(0, Math.ceil(Math.log2((h * dpr) / 24)))), 0),
          data[j + 1] - w * 0.5,
          data[j + 2] - h * 0.5,
          w,
          h,
        )
      }
      c.globalAlpha = 1
      selectedCount = 0
      head.fill(-1)
      used = 0
    },
  }
}
