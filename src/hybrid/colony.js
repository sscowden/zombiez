import { elevation } from './ordnance.js'
import { stat as R, tile } from '../sim.js'
import { prefs } from '../preferences.js'
import { gradient } from '../terrain.js'

const HALF = Math.PI / 2
const clamp = (n) => Math.min(1, Math.max(0, n))

// Socket coordinates are exported with each mesh in tile units. A turret,
// its muzzle, the tracer and the physical pool of light use the same bearing.
export function colony(g, c, project, combat) {
  const gates = new Map()
  function site(models, k, tier, shape) {
    if (!models) return
    if (shape?.mesh) return models.meshes.get(shape.mesh)
    const id = 'b' + k
    const { meshes } = models
    if (tier > 1) {
      const built = meshes.get(id + 't' + tier) ?? meshes.get(id + 't2')
      if (built) return built
    }
    if (k <= 2 && g.s[R.region]) return meshes.get(id + 'r' + g.s[R.region]) ?? meshes.get(id)
    return meshes.get(id)
  }
  function facingFor(k, x, z, shape) {
    if (shape?.mesh) return shape.yaw
    if (k === 6 || k === 42) return Math.round(Math.atan2(-z, x) / HALF) * HALF
    return 0
  }
  function preview(scene, hovered, shape) {
    const { k, ok } = hovered
    const mesh = site(scene, k, 1, shape)
    if (!mesh) return false
    const n = g.spec[k][6] || 1,
      x = hovered.x + (n - 1) / 2,
      z = hovered.z + (n - 1) / 2
    const yaw = facingFor(k, x, z, shape),
      m = mesh.meta
    const place = (part, [a, h, b] = [0, 0, 0], pitch = 0) => {
      if (part)
        scene.preview(
          part,
          x + Math.cos(yaw) * a + Math.sin(yaw) * b,
          h,
          z - Math.sin(yaw) * a + Math.cos(yaw) * b,
          yaw,
          1,
          pitch,
          ok,
        )
    }
    if (shape.footing) scene.preview(shape.footing.mesh, x, 0, z, shape.footing.yaw, 1, 0, ok)
    place(mesh.name)
    if (m.lens) place('searchlamp', m.lens)
    if (m.gun) place(m.turret ?? 'rifle', m.gun, k === 23 ? 1.01 : 0)
    if (m.gate) place(m.door, [0, 0.026, 0])
    if (m.rotor) place('blades', m.rotor)
    if (m.radar) place('scanner', m.radar)
    if (m.pivot) place('rocker', m.pivot)
    if (m.prop) place('airscrew', m.prop)
    if (k === 36)
      for (const s of [-1, 1])
        for (const b of [-0.427, -0.01, 0.416])
          scene.preview('tyre', x + 0.373 * s, 0.183, z + b, s < 0 ? Math.PI : 0, 1, 0, ok)
    return true
  }
  function draw(scene, mesh, facing, i, x, z, t, tick, scale, day, traffic = 0) {
    const { b, s, uf } = g
    const k = b[i],
      tier = b[i + 5]
    const { lights, add } = scene,
      m = mesh.meta
    const ca = Math.cos(facing),
      sa = Math.sin(facing)
    const world = ([a, h, b], offset = 0) => [x + ca * a + sa * b, h + offset, z - sa * a + ca * b]
    const bulb = (at, r, power, red = 1, green = 0.48, blue = 0.12) =>
      lights.bulb(...at, r, red, green, blue, power)
    const powered = (g.spec[k][8] > 0 && s[R.power] < 0) || g.priority[i / 7] === 5 ? 0.19 : 1
    const glow = (1 - 0.44 * day) * powered
    const health = b[i + 3] / b[i + 4]
    const fire = combat.guns.get(tile(x, z))
    const age = fire ? tick - fire.time : 1e3
    const target = fire && age < 26 ? fire : null
    const night = 1 - day
    const patina =
      (health < 0.4 ? 0.62 : health < 0.74 ? 0.85 : 1) * (1 + 0.068 * Math.sin(x * 31.4 + z * 141.7))
    add(mesh.name, x, 0, z, facing, 1, 0, 1, patina, powered)
    if (m.lamps)
      for (let j = 0; j < m.lamps.length; j += 3) bulb(world(m.lamps.slice(j, j + 3)), 0.73, 0.53 * glow)
    if (m.beacon)
      bulb(world(m.beacon), 0.52, 0.66 + (prefs.gentle ? 0 : 0.41 * Math.sin(t * 5)), 1, 0.044, 0.012)
    if (m.flag)
      add(
        'standard',
        ...world(m.flag),
        facing - 0.33 + (prefs.gentle ? 0 : 0.083 * Math.sin(t * 1.93)),
        1,
        0,
        1,
        1,
        1,
        true,
      )
    if (m.spots)
      for (let sign of [-1, 1]) {
        const spot = world(m.spots.slice(sign === -1 ? 0 : 3))
        add('searchlamp', ...spot, sign * 0.65, 1, -0.38)
        bulb(spot, 0.76, 0.505 + 0.237 * night)
      }
    if (k === 2) {
      add('glass', x, 0, z, facing)
      bulb([x, 0.94, z], 1.65, 0.2 + 0.27 * night)
    }
    const phase = (powered === 1 ? tick : 0) * 0.05 + x * 31.11 + z * 12.36
    if (m.prop) add('airscrew', ...world(m.prop), phase * 0.71, 1, 0, 1, 1, 1, true)
    if (
      m.weld &&
      powered === 1 &&
      !prefs.gentle &&
      Math.sin(phase * 3 + i) > 0.69 &&
      Math.sin(phase * 29) > 0.13
    )
      bulb(world(m.weld), 0.72, 0.79, 0.41, 0.79, 1)
    if (m.rotor) add('blades', ...world(m.rotor), facing, 1, 0, 1, 1, 1, true, phase * 1.87)
    if (m.radar) add('scanner', ...world(m.radar), Math.sin(phase * 0.59) * 1.13, 1, 0, 1, 1, 1, true)
    if (m.flame)
      bulb(
        world(m.flame),
        1.12,
        powered * (0.91 + (prefs.gentle ? 0 : 0.16 * Math.cos(phase * 15))),
        1,
        0.41,
        0.047,
      )
    if (m.pivot) {
      const roll = 0.258 * Math.sin(phase * 1.91)
      const pivot = world(m.pivot)
      add('rocker', ...pivot, facing, 1, 0, 1, 1, 1, true, roll)
      add('piston', x - 0.743, 0.335, z, 0, 1, 0, 0.731 - 0.736 * Math.sin(roll), 1, 1, true)
      for (const side of [-1, 1])
        add(
          'piston',
          x + 0.511,
          0.615,
          z + side * 0.178,
          0,
          0.82,
          0,
          (0.623 + 0.534 * Math.sin(roll)) / 0.82,
          1,
          1,
          true,
        )
    }
    if (m.smoke && powered === 1 && !prefs.gentle) {
      const [a, h, b] = world(m.smoke)
      const [px, py] = project(a, b, h * project.vertical)
      c.save()
      for (let j = 0; j < 8; j++) {
        const f = (t * 0.27 + j / 8 + i * 0.44) % 1
        c.globalAlpha = Math.sin(Math.PI * f) * 0.41
        gradient(
          c,
          px + scale * (f * f * 0.84 + 0.08 * Math.sin(t + f * 6)),
          py - scale * f * 1.47,
          (0.12 + 0.36 * f) * scale,
          '#abb4b883',
        )
      }
      c.restore()
    }
    if (m.gate) {
      let open = clamp(traffic)
      for (let j = 0; j < s[18] * 6; j += 6) {
        const distance = Math.hypot(x - uf[j], z - uf[j + 1])
        open = Math.max(open, clamp((1.4 - distance) * 1.71))
      }
      const previous = gates.get(i)
      const fraction = previous
        ? previous.value + (open - previous.value) * clamp((tick - previous.tick) * 0.45)
        : open
      gates.set(i, { value: fraction, tick })
      const height = 1 - 0.96 * fraction
      add(m.door, x, 0.026, z, facing, 1, 0, height, 1, 1, true)
      return { model: scene.meshes.get(m.door), rise: 0.026, height }
    }
    if (m.lens && (k !== 24 || powered === 1)) {
      const [lx, ly, lz] = world(m.lens)
      combat.searchlight(
        x,
        z,
        t,
        day,
        k === 24,
        k === 42 ? project(lx, lz, ly * project.vertical) : null,
        (tx, tz, energy) => {
          const dx = tx - lx,
            dz = tz - lz
          const yaw = Math.atan2(dx, dz)
          const len = Math.max(0.2, Math.hypot(dx, dz))
          const tilt = -Math.atan2(ly, len)
          for (const side of k === 24 ? [-0.188, 0.188] : [0]) {
            const ox = lx + side * Math.cos(yaw),
              oz = lz - side * Math.sin(yaw)
            add('searchlamp', ox, ly, oz, yaw, 1, tilt, 1, 1, 1, true)
            const delta = 0.181 / Math.hypot(len, ly)
            const lamp = [ox + delta * dx, ly * (1 - delta), oz + delta * dz]
            const front = clamp(0.18 + (dx * project.forward + dz * project.right) / len)
            // Leave the wire guard and reflector readable in daylight.
            bulb(lamp, 0.81, (0.28 + 0.72 * front) * (0.38 + 0.44 * night), 1, 0.62, 0.25)
            lights.beam(...lamp, k === 24 ? 1.04 : 1.16, tx, 0, tz, energy * (k === 24 ? 0.77 : 1.15))
          }
        },
      )
    }
    if (m.arc) {
      const [ax, ay, az] = world(m.arc)
      bulb([ax, ay, az], 0.76, powered * (0.52 + 0.18 * Math.cos(6 * t)), 0.19, 0.58, 1)
      combat.muzzles.set(tile(x, z), project(ax, az, ay * project.vertical))
    }
    if (m.gun) {
      const [ax, ay, az] = world(m.gun)
      const dx = target ? target.tx - ax : x,
        dz = target ? target.tz - az : z
      const yaw = Math.atan2(dx, dz)
      const range = Math.max(0.1, Math.hypot(dx, dz))
      const tilt =
        k === 23
          ? target
            ? elevation([ax, ay, az], target.tx, target.tz, 3.33)
            : 1.01
          : target
            ? Math.atan2(0.36 - ay, range)
            : 0.014
      const kick = 0.089 * clamp(1 - age / 4)
      const ox = ax - Math.sin(yaw) * kick,
        oz = az - Math.cos(yaw) * kick
      add(m.turret ?? 'rifle', ox, ay, oz, yaw, 1, tilt, 1, 1, powered, true)
      const r = m.barrel * Math.cos(tilt),
        mx = ox + Math.sin(yaw) * r,
        mz = oz + Math.cos(yaw) * r
      const my = ay + m.barrel * Math.sin(tilt)
      combat.muzzles.set(tile(x, z), project(mx, mz, my * project.vertical))
      if (age < 3 && !prefs.gentle) bulb([mx, my, mz], 0.66, 0.86 * (1 - age / 3))
    }
  }
  return { draw, site, facingFor, preview, reset: () => gates.clear() }
}
