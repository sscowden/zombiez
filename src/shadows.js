// Project a low-resolution alpha silhouette onto the ground along the
// sun vector. Cache one softened silhouette per sprite, even for a forest.
export function sunlight(sprite) {
  const shapes = new Map()
  function silhouette(cell) {
    if (shapes.has(cell)) return shapes.get(cell)
    const mask = document.createElement('canvas')
    mask.width = mask.height = 156
    const c = mask.getContext('2d')
    c.filter = 'blur(1.65px)'
    sprite(c, cell, 78, 78, 144, 144)
    c.filter = 'none'
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = '#101e2e'
    c.fillRect(0, 0, 156, 156)
    shapes.set(cell, mask)
    return mask
  }
  function cast(c, cell, x, y, w, h, offset, day, dusk, frost) {
    if (day < 0.025) return
    const side = w < 0 ? -1 : 1
    const span = Math.abs(w) * 1.0833
    // Sun passes overhead, lengthening the shadow at both ends of the day.
    const across = dusk * 0.73
    const along = 0.22 + 0.12 * Math.abs(dusk)
    c.save()
    c.globalAlpha = day * (frost ? 0.37 : 0.52)
    c.transform(side, 0, -across, -along, x, y)
    c.drawImage(silhouette(cell), -span / 2, -h * (offset + 0.542), span, h * 1.0833)
    c.restore()
  }
  return cast
}
