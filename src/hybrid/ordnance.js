import { stat as R, tile } from '../sim.js'
import { prefs } from '../preferences.js'

// Coordinates and timing come from the active Blood volley or the airborne
// round table. Only the visual lift above the ground is supplied here.
export function elevation(mount, tx, tz, peak) {
  const [x, h, z] = mount
  return Math.atan2(4 * peak - h, Math.hypot(tx - x, tz - z))
}

export function arc(start, tx, tz, peak, f) {
  const [x, h, z] = start
  const height = (1 - f) * (h + 4 * peak * f)
  return [x + (tx - x) * f, height, z + (tz - z) * f]
}

function end(mount, yaw, tilt, length) {
  const reach = length * Math.cos(tilt)
  return [
    mount[0] + reach * Math.sin(yaw),
    mount[1] + length * Math.sin(tilt),
    mount[2] + reach * Math.cos(yaw),
  ]
}

function round(scene, start, tx, tz, peak, f, size) {
  if (f <= 0 || f >= 1) return
  const pos = arc(start, tx, tz, peak, f)
  if (!scene.visible(pos[0], pos[2], pos[1] + 2)) return
  const dx = tx - start[0],
    dz = tz - start[2]
  const yaw = Math.atan2(dx, dz)
  const tilt = Math.atan2(4 * peak * (1 - 2 * f) - start[1], Math.hypot(dx, dz))
  scene.add('shell', ...pos, yaw, size, tilt, 1, 1.6, 1, true)
  const bulb = scene.lights.bulb
  const tail = end(pos, yaw, tilt, -0.183 * size)
  const light = prefs.gentle ? 0.39 : 1
  bulb(...tail, 0.34 * size, 1, 0.369, 0.063, 0.81 * light)
  bulb(...tail, 0.116 * size, 1, 0.89, 0.53, 1.15 * light)
  if (!prefs.gentle) {
    if (f < 0.17) bulb(...start, 0.79, 1, 0.48, 0.14, 0.91 * (1 - f / 0.17))
    // Depth-tested sparks and dispersing smoke leave a short trail.
    for (let i = 1; i < 12; i++) {
      const q = f - i * 0.011
      if (q < 0) break
      const [x, h, z] = arc(start, tx, tz, peak, q)
      bulb(x, h + i * 0.004, z, (0.079 + 0.024 * i) * size, 0.88, 0.83, 0.76, 0.154 * (1 - i / 12))
      if (i < 5) bulb(x, h, z, 0.073 * size, 1, 0.55, 0.12, (0.56 - i * 0.106) * light)
    }
  }
}

export function projectiles(scene, g, alpha) {
  const { s, rounds, roundsf: world } = g
  const { reload, flight, spacing, step } = g.mortar
  const elapsed = reload - s[23] + alpha
  const mount = scene.meshes.get('b0').meta.battery
  const tx = s[24],
    tz = s[25]
  const distance = Math.max(0.001, Math.hypot(tx, tz))
  const active = s[23] && elapsed < flight + 2 * spacing
  const bearing = active ? Math.atan2(tx - mount[0], tz - mount[2]) : -1.2
  const peak = Math.min(6.65, 3.33 + distance * 0.216)
  const tilt = active ? elevation(mount, tx, tz, peak) : 1.17
  const length = 0.912 * 0.69
  const recoil = active && elapsed < 2 * spacing + 3 ? Math.max(0, 1 - (elapsed % spacing) / 3) : 0
  if (scene.visible(0, 0, 4.8))
    scene.add('heavy', ...end(mount, bearing, tilt, -0.066 * recoil), bearing, 0.69, tilt, 1, 1, 1, true)
  if (active) {
    const muzzle = end(mount, bearing, tilt, length)
    for (let j = 0; j < 3; j++) {
      const f = Math.max(0, 1 - (j * step) / distance)
      round(scene, muzzle, tx * f, tz * f, peak, (elapsed - j * spacing) / flight, 1.24)
    }
  }
  for (let i = 0; i < s[R.airborne] * 7; i += 7) {
    const kind = rounds[i + 4],
      siege = kind === 5
    const f = 1 - (rounds[i + 6] - alpha) / g.flights[kind]
    const x = world[i],
      z = world[i + 1],
      tx = world[i + 2],
      tz = world[i + 3]
    let origin = [x, 0.62, z]
    if (siege) {
      // Reconstruct from the saved shot even when its gun is now offscreen.
      const owner = g.owner[tile(x, z)] * 7
      const heavy = owner >= 0 && g.b[owner] === 23 && g.b[owner + 5] > 1
      const { gun, barrel } = scene.meshes.get(heavy ? 'b23t2' : 'b23').meta
      const pivot = [x, gun[1], z]
      origin = end(pivot, Math.atan2(tx - x, tz - z), elevation(pivot, tx, tz, 3.33), barrel)
    }
    round(scene, origin, tx, tz, siege ? 3.33 : 0.46, f, siege ? 1 : 0.77)
  }
}
