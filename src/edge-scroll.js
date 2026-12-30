// Camera distances are CSS pixels, independent of render resolution and game speed.
export const panSpeed = 650
const band = 12
const delay = 90
const ramp = 140

function pressure(distance) {
  return Math.min(1, Math.max(0, (band - distance) / (band - 1)))
}

// Integral of a linear ramp. Even a frame straddling the delay or the end
// of the ramp moves exactly as far as several shorter frames would.
function travel(ms) {
  if (ms <= 0) return 0
  return ms < ramp ? (ms * ms) / (2 * ramp) : ms - ramp / 2
}

export function edgeScroller() {
  let x = 0,
    y = 0,
    start = null
  function stop() {
    start = null
  }
  function track(px, py, width, height, now) {
    if (px < 0 || py < 0 || px >= width || py >= height) return stop()
    const dx = pressure(width - 1 - px) - pressure(px)
    const dy = pressure(height - 1 - py) - pressure(py)
    if (!dx && !dy) return stop()
    // Moving along an edge must not restart the delay or accelerate at a corner.
    const strength = Math.max(Math.abs(dx), Math.abs(dy)) / Math.hypot(dx, dy)
    x = dx * strength
    y = dy * strength
    start ??= now + delay
  }
  function delta(now, dt, speed) {
    if (start === null || now <= start) return null
    const t = now - start
    const ms = travel(t) - travel(t - dt * 1000)
    const distance = panSpeed * (speed / 50) * (ms / 1000)
    return [x * distance, y * distance]
  }
  return { track, stop, delta }
}
