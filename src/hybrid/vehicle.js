import { tile } from '../sim.js'
import { prefs } from '../preferences.js'

// The chassis follows the road. The turret can track/fire across it. The
// simulation remains authoritative for position, fire time and destination.
export function motorPool(project, combat) {
  const bearings = new Map()
  function draw(scene, id, x, z, tick, walking, tx, tz, fire, selected, day) {
    const last = bearings.get(id)
    const initial = last?.yaw ?? Math.atan2(x, z)
    const bearing = walking ? Math.atan2(tx - x, tz - z) : initial
    const difference = Math.atan2(Math.sin(bearing - initial), Math.cos(bearing - initial))
    const yaw = initial + difference * Math.min(1, (tick - (last?.tick ?? tick - 4)) * 0.27)
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const distance = last ? Math.hypot(x - last.x, z - last.z) : 0
    const spin = (last?.spin ?? 0) + (distance < 1.3 ? distance / 0.178 : 0)
    bearings.set(id, { yaw, spin, x, z, tick })
    const { add, lights } = scene
    const gear = scene.meshes.get('b36').meta
    const shift = walking && !prefs.gentle ? 0.009 * Math.sin(spin * 1.32) : 0
    const offset = (right, y, front) => [
      x + cos * right + sin * front,
      y + shift,
      z - sin * right + cos * front,
    ]
    add('b36', x, shift, z, yaw, 1, 0, 1, selected ? 1.29 : 1.06, 1, true)
    const age = fire ? tick - fire.time : 100
    const [ax, ay, az] = offset(...gear.gun)
    const aim = fire ? Math.atan2(fire.tx - ax, fire.tz - az) : yaw
    const cx = Math.sin(aim),
      cz = Math.cos(aim)
    const recoil = 0.061 * Math.max(0, 1 - age / 2.4)
    add(gear.turret, ax - cx * recoil, ay, az - cz * recoil, aim, 1, 0, 1, 1, 1, true)
    const barrel = gear.barrel - recoil
    const location = [ax + cx * barrel, ay, az + cz * barrel]
    combat.muzzles.set(tile(x, z), project(location[0], location[2], ay * project.vertical))
    if (age < 3 && !prefs.gentle) lights.bulb(...location, 0.42, 1, 0.62, 0.15, 0.85 * (1 - age / 3))
    for (const side of [-1, 1]) {
      for (const axle of [-0.427, -0.01, 0.416]) {
        add(
          'tyre',
          ...offset(0.373 * side, 0.183, axle),
          yaw + (side < 0 ? Math.PI : 0),
          1,
          -side * spin,
          1,
          1,
          1,
          true,
        )
      }
      const lamp = offset(0.308 * side, 0.331, 0.686)
      const stop = offset(0.34 * side, 0.359, -0.646)
      const brightness = 1 - 0.72 * day
      lights.bulb(...stop, 0.32, 1, 0.065, 0.015, 0.61 * brightness)
      lights.bulb(...lamp, 0.46, 1, 0.84, 0.48, 0.84 * brightness)
      lights.beam(...lamp, 0.48, ...offset(0.396 * side, 0, 2.95), brightness)
    }
  }
  return { draw, forget: (id) => bearings.delete(id), reset: () => bearings.clear() }
}
