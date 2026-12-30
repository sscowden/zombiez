import { Ray, Vector3 } from 'three'

// A click is rare, so intersect the actual indexed triangles on the CPU
// instead of reading pixels back from WebGL every frame. The ground-plane
// owner is still the fallback for a doorway, gate or gap between pilings.
export function pick(sites, project, gx, gz) {
  let best = -1,
    front = -Infinity
  const ratio = project.vertical / project.pitch
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    out = new Vector3()
  const ray = new Ray()
  for (const { id, model, x, z, facing, rise = 0, height = 1 } of sites) {
    if (!model) continue
    const dx = gx - x,
      dz = gz - z
    const across = project.east(dx, dz),
      along = project.depth(dx, dz)
    const { radius } = model
    if (
      Math.abs(across) > radius ||
      along > radius ||
      along < -radius - ratio * (rise + height * model.height)
    )
      continue
    const cs = Math.cos(facing),
      sn = Math.sin(facing)
    // Invert the shutter's vertical transform along with the site's yaw.
    ray.origin.set(cs * dx - sn * dz, -rise / height, sn * dx + cs * dz)
    ray.direction
      .set(
        ratio * (cs * project.forward - sn * project.right),
        1 / height,
        ratio * (sn * project.forward + cs * project.right),
      )
      .normalize()
    const { indices, data } = model
    for (let i = 0; i < indices.length; i += 3) {
      a.fromArray(data, indices[i] * 13)
      b.fromArray(data, indices[i + 1] * 13)
      c.fromArray(data, indices[i + 2] * 13)
      if (ray.intersectTriangle(a, b, c, false, out) && rise + height * out.y > front) {
        front = rise + height * out.y
        best = id
      }
    }
  }
  return best
}
