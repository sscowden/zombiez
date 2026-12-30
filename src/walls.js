import { wallBase } from './art.js'
import { tile } from './sim.js'

// In world space each positive quarter turn maps +X to -Z, then -X, then +Z.
// Match the arms built in modeling/defense.py regardless of camera rotation.
const neighbors = [
  [1, 0, 1],
  [0, -1, 2],
  [-1, 0, 4],
  [0, 1, 8],
]
const alongX = 5,
  alongZ = 10
const gate = (k) => k === 17 || k === 40
const post = (k) => k === 6 || k === 21 || k === 22 || k === 28

// One illustrated pose can also serve its reflection across the screen.
// Each entry gives mesh suffix, quarter turns, atlas column and mirror sign.
const poses = {
  5: ['', 0, 0, 1],
  10: ['', 1, 0, -1],
  3: ['Bend', 0, 1, 1],
  6: ['Bend', 1, 2, 1],
  12: ['Bend', 2, 1, -1],
  9: ['Bend', 3, 3, 1],
  7: ['Tee', 0, 4, 1],
  14: ['Tee', 1, 4, -1],
  13: ['Tee', 2, 5, -1],
  11: ['Tee', 3, 5, 1],
  15: ['Cross', 0, 6, 1],
}
// Atlas row order in modeling/wall_art.py. Columns are kind, visual tier
// and panel height. The porous wire retains its own silhouette shadow.
const kit = [
  [5, 1, 0.637],
  [5, 2, 0.746],
  [18, 1, 0.746],
  [19, 1, 0],
  [17, 1, 0.752],
  [40, 1, 0.879],
  [40, 2, 0.879],
]
export const wallFamilies = kit.map(([k, tier]) => 'b' + k + (tier === 1 ? '' : 't' + tier))
// Match the framing of modeling/wall_art.py after removing the atlas gutters.
const size = (1.7 * 175 * 7) / 1254
const variants = {}
for (const [row, [k, tier, top]] of kit.entries()) {
  const shapes = []
  for (const [key, [suffix, turns, col, side]] of Object.entries(poses)) {
    const mask = Number(key)
    const ends = neighbors.filter(([, , bit]) => mask & bit).map(([x, z]) => [x / 2, z / 2])
    const diagonal = gate(k) && suffix === 'Bend'
    shapes[mask] = {
      mask,
      mesh: wallFamilies[row] + suffix,
      yaw: (turns * Math.PI) / 2,
      cell: wallBase + row * 7 + col,
      side,
      width: size,
      height: size,
      offset: 0.375 / size,
      // For the illustrated sun pass, cast each segment from its own
      // contact line on the ground, including the angled gate leaf.
      segments: diagonal ? [ends] : ends.map((end) => [[0, 0], end]),
      top,
    }
  }
  variants[k] ??= []
  variants[k][tier] = shapes
}

function pieces(k, tier) {
  const family = variants[k]
  return tier > 1 && family[2] ? family[2] : family[1]
}

function occupant(g, x, z) {
  if (Math.abs(x) > 29 || Math.abs(z) > 29) return
  const id = g.owner[tile(x, z)]
  if (id >= 0 && g.b[id * 7 + 3] > 0) return g.b[id * 7]
}

function plannedKind(g, x, z, plan) {
  return plan?.x === x && plan.z === z ? plan.k : occupant(g, x, z)
}

// Only rebuild a cached backdrop if the preview can affect a real neighbor.
// Never put the proposed tile in the Blood occupancy array.
export function plannedJoin(g, hover) {
  const { k, x, z, ok } = hover
  if (!ok || (!variants[k] && k !== 6) || occupant(g, x, z) !== undefined) return
  for (const [dx, dz] of neighbors) {
    const other = occupant(g, x + dx, z + dz)
    if ((variants[other] || other === 6) && (k === 19) === (other === 19)) return hover
  }
}

export function wallShape(g, k, x, z, tier = 1, plan) {
  if (!variants[k]) return
  let walls = 0,
    gates = 0,
    posts = 0
  for (const [dx, dz, bit] of neighbors) {
    const other = plannedKind(g, x + dx, z + dz, plan)
    if (k === 19) {
      if (other === 19) walls |= bit
    } else if (other === 5 || other === 18) walls |= bit
    else if (gate(other)) gates |= bit
    else if (post(other)) posts |= bit
  }
  // Two gates in successive defensive lines are a passage. A gate framed
  // by opposing walls should not grow a spur into the next gate's doorway.
  let mask = gate(k) && (walls === alongX || walls === alongZ) ? walls : walls | gates
  if (!mask) {
    // A post can orient an isolated panel, never deflect an existing run.
    if (posts && !(posts & alongZ)) mask = alongX
    else if (posts && !(posts & alongX)) mask = alongZ
    else mask = Math.abs(z) > Math.abs(x) ? alongX : alongZ
  }
  if (mask === 1 || mask === 4) mask = alongX
  if (mask === 2 || mask === 8) mask = alongZ
  return pieces(k, tier)[mask]
}

// A watchtower is solid despite the open space between its legs. Close
// that space only where two or more wall ends actually point into it.
export function towerBarrier(g, x, z, tier = 1, plan) {
  let mask = 0
  for (const [dx, dz, bit] of neighbors) {
    const a = x + dx,
      b = z + dz
    const k = plannedKind(g, a, b, plan)
    if (!variants[k] || k === 19) continue
    const opposite = bit < 4 ? bit << 2 : bit >> 2
    if (wallShape(g, k, a, b, 1, plan).mask & opposite) mask |= bit
  }
  // The table has no entries for isolated or single-ended pieces.
  return pieces(5, tier)[mask]
}
