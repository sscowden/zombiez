import { stat as R } from './sim.js'

export const surveyed = (g) => Math.floor((g.s[R.charted] * 100) / g.vision.length) + '%'

// One texel per tile. Both projections sample the same Blood visibility mask.
// Preserve a dim terrain silhouette so the player can route through a pass.
// Units and supplies are filtered at the source before drawing either view.
export function observationMap(g) {
  const image = document.createElement('canvas')
  image.width = image.height = 59
  const paint = image.getContext('2d')
  const texels = paint.createImageData(59, 59)
  const bytes = texels.data
  const alpha = [235, 136, 0]
  for (let p = 0; p < 3481; p++) {
    const shade = Math.round(2 * Math.sin((p % 59) * 0.6) + 2 * Math.cos(Math.floor(p / 59) * 0.73))
    bytes[p * 4] = 6 + shade
    bytes[p * 4 + 1] = 15 + shade
    bytes[p * 4 + 2] = 21 + shade
  }
  function refresh() {
    let dirty = false
    for (let p = 0; p < 3481; p++) {
      const index = p * 4 + 3,
        a = alpha[g.vision[p]]
      if (bytes[index] === a) continue
      bytes[index] = a
      dirty = true
    }
    if (dirty) paint.putImageData(texels, 0, 0)
  }
  return function draw(c) {
    if (!g.s[R.fog]) return
    refresh()
    c.drawImage(image, -29.5, -29.5, 59, 59)
  }
}
