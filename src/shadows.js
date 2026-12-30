// Fill these strips in a single pass, so adjacent walls share a continuous
// silhouette without doubling the opacity at corners and crossings.
export function wallShadow(path, art, x, z, project, scale, dusk) {
  const h = art.top * scale * project.vertical
  const dx = h * dusk * 0.73
  const dy = h * (0.22 + 0.12 * Math.abs(dusk))
  for (const [[ax, az], [bx, bz]] of art.segments) {
    let a = project(x + ax, z + az)
    let b = project(x + bx, z + bz)
    // Keep all polygons wound alike, even where two shadows overlap.
    if ((b[0] - a[0]) * dy < (b[1] - a[1]) * dx) [a, b] = [b, a]
    path.moveTo(...a)
    path.lineTo(...b)
    path.lineTo(b[0] + dx, b[1] + dy)
    path.lineTo(a[0] + dx, a[1] + dy)
    path.closePath()
  }
}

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
