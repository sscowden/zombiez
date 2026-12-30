import { names } from '../catalog.js'
import { troop } from '../sim.js'
import { upgradeArt } from '../art.js'
import { wallFamilies } from '../walls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'meshoptimizer/decoder'

export const libraryPath = '/models/valley.glb'

// Catch mismatched assets after an update. An incomplete scene can hide
// a blocker, so fall back to the full set of illustrations together.
export function validate(models) {
  function requireMesh(key) {
    if (!models.has(key)) throw Error('Missing outpost mesh ' + key)
  }
  for (let k = 0; k < names.length; k++) {
    if (troop(k) && k !== 36) continue
    const id = 'b' + k
    requireMesh(id)
    if (k < 3) for (const region of [1, 2, 3]) requireMesh(id + 'r' + region)
    for (const tier of [2, 3])
      if (upgradeArt(k, tier) && upgradeArt(k, tier) !== upgradeArt(k, tier - 1)) requireMesh(id + 't' + tier)
  }
  for (const base of wallFamilies) {
    for (const joint of ['', 'Bend', 'Tee', 'Cross']) {
      const name = base + joint
      requireMesh(name)
      const { gate, door } = models.get(name).meta
      if (gate) requireMesh(door)
    }
  }
  for (const key of [
    'shell',
    'searchlamp',
    'shutter',
    'blast',
    'tyre',
    'scanner',
    'blades',
    'rocker',
    'piston',
    'glass',
    'standard',
    'airscrew',
    'stone0',
    'stone1',
    'stone2',
    'stone3',
    'stone5',
    'shore',
    'scree',
    'ruin',
    'bridge',
    'block',
    'bus',
    'wreck',
    'hauler',
    'stores',
    'cache1',
    'cache2',
    'cache3',
  ])
    requireMesh(key)
  for (const key of ['b0', 'b0r1', 'b0r2', 'b0r3']) {
    if (models.get(key).meta.battery?.length !== 3) throw Error('Missing command battery on ' + key)
  }
  for (const { meta } of models.values()) if (meta.gun) requireMesh(meta.turret ?? 'rifle')
}

let pending
export function library() {
  // The same decoded data can restore a lost WebGL context.
  return (pending ??= load())
}

async function load() {
  const response = await fetch(globalThis.lastlightAssets?.[libraryPath] ?? libraryPath)
  if (!response.ok) throw Error('Could not load the Lastlight model library')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
  const meshes = new Map()
  let texture
  scene.updateMatrixWorld()
  scene.traverse((obj) => {
    if (!obj.isMesh) return
    const geometry = obj.geometry.applyMatrix4(obj.matrixWorld)
    const { position, normal, uv, color, uv1 } = geometry.attributes
    if (!geometry.index || !normal || !uv || !uv1 || !color) throw Error('Incomplete mesh ' + obj.name)
    const data = new Float32Array(13 * position.count)
    const fields = [position, normal, uv, color, uv1]
    for (let i = 0, j = 0; i < position.count; i++) {
      for (const attr of fields) {
        data[j++] = attr.getX(i)
        data[j++] = attr.getY(i)
        if (attr.itemSize > 2) data[j++] = attr.getZ(i)
      }
    }
    texture ??= obj.material.map?.image
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    meshes.set(obj.name, {
      name: obj.name,
      data,
      indices: geometry.index.array,
      meta: obj.userData,
      height: max.y,
      // A corner or its gate can sit off-center within the tile.
      radius: Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z)),
    })
  })
  if (!texture) throw Error('Missing outpost materials')
  validate(meshes)
  return { texture, meshes }
}
