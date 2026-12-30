// Atlas order is part of the renderer ABI. Use the same crop for the
// world, construction drawer and targeting previews.
export const atlases = [
  'outpost',
  'woods',
  'infected',
  'industry',
  'ramparts',
  'frontier',
  'squad',
  'nightbreed',
  'wilds',
  'embers',
  'bastion',
  'shamble',
  'patrol',
  'ordnance',
  'settlements',
  'detail',
  'brute',
  'runner',
  'carrier',
  'marksman',
  'gunner',
  'firecrew',
  'rocketeer',
  'scout',
  'corpsman',
  'staghound',
  'ironworks',
  'bulwark',
  'fortifications',
]
// The last sheet packs 7 families x 7 views. Keep all existing frame IDs
// stable and pay for just one texture layer for the entire wall kit.
export const wallBase = (atlases.length - 1) * 9
export const shadow = wallBase + 49
export const atlasFor = (cell) => Math.min(Math.floor(cell / 9), atlases.length - 1)
// Local building shapes and coordinates of each radio beacon, relative
// to the cropped center. The plots and combat ranges stay identical.
export const settlements = [
  { cell: 0, heights: [4.84, 2.54, 2.75], beacon: [0.06, -0.448] },
  { cell: 126, heights: [4.67, 2.51, 2.34], beacon: [0.05, -0.347] },
  { cell: 129, heights: [4.67, 2.37, 2.44], beacon: [0.063, -0.359] },
  { cell: 132, heights: [5.04, 2.45, 2.83], beacon: [0.052, -0.35] },
]
const custom = {
  // marksman
  171: [21, 22, 379, 364],
  172: [476, 22, 326, 373],
  173: [863, 27, 365, 361],
  174: [109, 417, 244, 399],
  175: [517, 418, 219, 391],
  176: [924, 422, 226, 396],
  177: [59, 837, 313, 399],
  178: [490, 837, 290, 392],
  179: [907, 841, 278, 396],
  // gunner
  180: [30, 27, 369, 342],
  181: [487, 27, 326, 348],
  182: [870, 27, 355, 348],
  183: [110, 425, 267, 390],
  184: [513, 424, 260, 369],
  185: [921, 424, 250, 392],
  186: [77, 850, 285, 394],
  187: [511, 849, 260, 367],
  188: [923, 850, 259, 395],
  // firecrew
  189: [43, 13, 343, 349],
  190: [500, 13, 297, 358],
  191: [884, 17, 329, 351],
  192: [113, 399, 234, 389],
  193: [518, 403, 221, 368],
  194: [930, 404, 213, 383],
  195: [82, 805, 269, 420],
  196: [518, 805, 234, 414],
  197: [920, 807, 251, 409],
  // rocketeer
  198: [37, 19, 367, 365],
  199: [494, 16, 309, 364],
  200: [877, 22, 355, 362],
  201: [123, 427, 233, 385],
  202: [528, 426, 236, 375],
  203: [941, 427, 231, 385],
  204: [93, 842, 265, 394],
  205: [525, 842, 228, 384],
  206: [899, 842, 253, 377],
  // scout
  207: [48, 16, 354, 354],
  208: [457, 17, 326, 356],
  209: [853, 21, 348, 350],
  210: [70, 416, 292, 388],
  211: [480, 416, 282, 384],
  212: [879, 421, 283, 389],
  213: [79, 840, 283, 399],
  214: [503, 837, 252, 387],
  215: [910, 839, 257, 397],
  // corpsman
  216: [40, 12, 352, 369],
  217: [500, 10, 257, 375],
  218: [876, 13, 309, 366],
  219: [132, 430, 168, 382],
  220: [533, 426, 179, 367],
  221: [958, 428, 174, 384],
  222: [104, 842, 216, 402],
  223: [518, 842, 192, 385],
  224: [936, 846, 192, 388],
  // staghound
  225: [60, 52, 320, 306],
  226: [512, 32, 234, 325],
  227: [878, 52, 321, 308],
  228: [36, 476, 385, 289],
  229: [523, 409, 205, 393],
  230: [833, 482, 385, 284],
  231: [48, 846, 346, 371],
  232: [505, 844, 248, 368],
  233: [862, 844, 350, 373],
  // brute
  144: [21, 11, 358, 379],
  145: [461, 13, 332, 364],
  146: [857, 18, 377, 367],
  147: [36, 418, 360, 402],
  148: [454, 420, 347, 397],
  149: [863, 417, 358, 397],
  150: [53, 836, 328, 416],
  151: [470, 834, 332, 415],
  152: [867, 834, 358, 415],
  // runner
  153: [29, 19, 372, 381],
  154: [499, 19, 292, 380],
  155: [837, 20, 388, 363],
  156: [57, 417, 353, 389],
  157: [492, 428, 270, 397],
  158: [865, 416, 350, 405],
  159: [44, 832, 339, 414],
  160: [474, 835, 290, 407],
  161: [883, 831, 321, 416],
  // carrier
  162: [59, 6, 279, 401],
  163: [523, 7, 232, 394],
  164: [897, 8, 305, 389],
  165: [47, 424, 326, 389],
  166: [479, 421, 308, 406],
  167: [907, 421, 312, 397],
  168: [69, 836, 300, 415],
  169: [488, 835, 278, 412],
  170: [892, 832, 317, 421],
  135: [76, 10, 334, 404],
  136: [525, 7, 209, 405],
  137: [931, 8, 228, 408],
  138: [69, 421, 279, 402],
  139: [534, 419, 194, 405],
  140: [894, 423, 287, 402],
  141: [67, 842, 271, 408],
  142: [472, 829, 273, 421],
  143: [869, 910, 352, 340],
  126: [3, 3, 414, 400],
  127: [427, 33, 401, 363],
  128: [840, 69, 414, 332],
  129: [3, 411, 411, 395],
  130: [420, 437, 406, 358],
  131: [845, 444, 409, 353],
  132: [7, 808, 411, 446],
  133: [417, 865, 411, 377],
  134: [835, 827, 414, 425],
  117: [14, 33, 380, 344],
  118: [421, 0, 414, 399],
  119: [914, 25, 301, 363],
  120: [17, 404, 389, 422],
  121: [406, 406, 443, 367],
  122: [859, 398, 395, 386],
  123: [4, 835, 409, 396],
  124: [422, 821, 407, 426],
  125: [838, 812, 404, 426],
  99: [47, 10, 317, 392],
  100: [520, 0, 227, 409],
  101: [868, 18, 362, 373],
  102: [98, 436, 237, 379],
  103: [525, 415, 226, 385],
  104: [946, 421, 215, 407],
  105: [108, 841, 210, 413],
  106: [522, 831, 218, 420],
  107: [909, 841, 250, 413],
  108: [36, 1, 358, 387],
  109: [501, 4, 242, 388],
  110: [848, 2, 356, 389],
  111: [112, 412, 211, 405],
  112: [510, 407, 229, 404],
  113: [944, 410, 209, 405],
  114: [119, 820, 207, 424],
  115: [510, 819, 221, 396],
  116: [938, 813, 213, 432],
  90: [10, 0, 394, 410],
  91: [422, 12, 401, 387],
  92: [840, 1, 411, 416],
  93: [7, 414, 402, 390],
  94: [418, 414, 418, 379],
  95: [841, 418, 411, 372],
  96: [2, 813, 406, 422],
  97: [411, 799, 407, 452],
  98: [842, 799, 402, 451],
  81: [13, 33, 397, 382],
  82: [421, 7, 403, 404],
  83: [840, 12, 404, 404],
  84: [51, 466, 325, 369],
  85: [444, 419, 368, 419],
  86: [861, 532, 369, 314],
  87: [6, 866, 406, 361],
  88: [422, 869, 404, 342],
  89: [839, 879, 411, 329],
  72: [14, 1, 395, 414],
  73: [425, 0, 400, 409],
  74: [846, 12, 404, 398],
  75: [15, 418, 393, 407],
  76: [422, 411, 411, 414],
  77: [842, 423, 407, 398],
  78: [8, 835, 405, 418],
  79: [418, 850, 409, 400],
  80: [848, 832, 401, 422],
  28: [420, 3, 410, 409],
  29: [840, 0, 414, 409],
  31: [409, 429, 424, 400],
  34: [407, 859, 429, 388],
  36: [16, 0, 397, 389],
  37: [428, 1, 385, 387],
  38: [842, 10, 408, 366],
  39: [15, 437, 389, 353],
  40: [442, 371, 350, 428],
  41: [834, 406, 417, 384],
  42: [8, 803, 399, 448],
  43: [445, 801, 350, 450],
  44: [856, 785, 396, 466],
  45: [0, 10, 410, 360],
  46: [422, 9, 407, 344],
  47: [846, 15, 400, 344],
  48: [2, 370, 409, 430],
  49: [422, 363, 401, 444],
  50: [843, 377, 405, 422],
  51: [10, 829, 398, 413],
  52: [418, 826, 414, 420],
  53: [883, 802, 349, 448],
  54: [29, 15, 417, 383],
  55: [459, 13, 401, 380],
  56: [879, 14, 360, 376],
  57: [14, 394, 396, 424],
  58: [413, 401, 424, 413],
  59: [860, 403, 361, 384],
  60: [14, 829, 416, 410],
  61: [436, 835, 420, 403],
  62: [875, 805, 368, 420],
  234: [16, 20, 396, 369],
  235: [431, 83, 404, 291],
  236: [928, 4, 242, 407],
  237: [8, 441, 410, 344],
  238: [464, 451, 329, 350],
  239: [877, 418, 344, 389],
  240: [11, 876, 399, 372],
  241: [441, 830, 367, 417],
  242: [839, 860, 414, 363],
  243: [68, 7, 290, 377],
  244: [490, 9, 277, 378],
  245: [897, 13, 287, 373],
  246: [94, 422, 246, 386],
  247: [511, 425, 242, 375],
  248: [924, 428, 242, 380],
  249: [86, 840, 238, 393],
  250: [500, 842, 235, 385],
  251: [920, 841, 234, 392],
}
export const crops = Array.from({ length: shadow }, (_, k) => {
  if (k >= wallBase) {
    const i = k - wallBase
    const start = (coord) => Math.round((coord * 1254) / 7) + 2
    return [start(i % 7), start(Math.floor(i / 7)), 175, 175]
  }
  return custom[k] || [(k % 3) * 418 + 4, Math.floor((k % 9) / 3) * 418 + 4, 410, 410]
})

// Alternate silhouettes for rebuilt structures. Width stays aligned with
// the site's footprint. Towers have separate sockets for the lamp and gun.
export const rebuilt = {
  1: [238, 2.88],
  2: [91, 2.59],
  6: [92, 3.18],
  9: [93, 2.83],
  10: [94, 2.53],
  23: [95, 1.93],
  3: [96, 2.78],
  5: [97, 1.32],
  39: [240, 3.47],
  40: [242, 1.5],
}
const highRise = { 1: [239, 3.22], 39: [241, 3.96] }
export function upgradeArt(k, level) {
  if (level < 2) return null
  if (level === 3 && highRise[k]) return highRise[k]
  return rebuilt[k]
}
export const towerSockets = [
  [0.679, 1.957, 0.39, 1.83],
  [0.827, 1.93, 0.438, 2.51],
]

// Moving units have a profile, front and back sequence.
const cycle = [0, 1, 2, 1]
export function stride(first, dx, dz, beat) {
  const across = dx - dz,
    along = dx + dz
  const row = Math.abs(across) > Math.abs(along) * 0.85 ? 0 : along > 0 ? 3 : 6
  return first + row + cycle[Math.floor(beat) & 3]
}
export const aspects = crops.map(([, , w, h]) => w / h)

export const supportArt = [117, 118, 119, 120, 121, 122]
export const supplyArt = [0, 123, 124, 125, 51]

// A signed frame selects a pose and horizontal facing in one lookup.
// Brutes and carriers raise the same heel twice in their back sequence,
// so mirror the third pose. The iron harness stays centered over the hips.
const gait = [99, 144, 153, 162]
const tempo = [0.295, 0.241, 0.52, 0.318]
export function infectedStride(variant, dx, dz, tick, phase) {
  const first = gait[variant]
  const frame = stride(first, dx, dz, tick * (tempo[variant] + (phase % 5) * 0.009) + phase)
  const pose = frame - first
  if (pose < 3) return dx < dz ? -frame : frame
  if ((variant === 1 && pose === 5) || (pose === 8 && variant !== 0)) return -frame
  return frame
}

// GPU storage only. Four sheets of small actors can share a layer while the
// town, terrain and building silhouettes keep all their original detail.
// The DOM portraits, effects canvas and fallback use the full sources.
const compact = new Set([
  'infected',
  'squad',
  'nightbreed',
  'embers',
  'shamble',
  'patrol',
  'ordnance',
  'detail',
  'brute',
  'runner',
  'carrier',
  'marksman',
  'gunner',
  'firecrew',
  'rocketeer',
  'scout',
  'corpsman',
  'staghound',
  'bulwark',
])
export function textureLayout() {
  const pages = [],
    layers = new Float32Array(atlases.length + 1),
    bounds = new Float32Array(shadow * 4)
  let small = -1
  atlases.forEach((name, i) => {
    const grouped = compact.has(name)
    if (grouped && (small < 0 || pages[small].length === 4)) small = pages.push([]) - 1
    const layer = grouped ? small : pages.push([]) - 1
    const pos = pages[layer].push(i) - 1
    layers[i] = layer
    const scale = grouped ? 0.5 : 1
    const x = (pos % 2) * scale,
      y = Math.floor(pos / 2) * scale
    const end = i === atlases.length - 1 ? shadow : i * 9 + 9
    for (let j = i * 9; j < end; j++) {
      const [px, py, w, h] = crops[j]
      const factor = scale / 1254
      bounds.set([x + px * factor, y + py * factor, w * factor, h * factor], j * 4)
    }
  })
  // A last unpaired sheet occupies a layer by itself.
  if (small >= 0 && pages[small].length === 1) {
    const offset = pages[small][0] * 36
    for (let i = offset; i < offset + 36; i++) bounds[i] *= 2
  }
  layers[atlases.length] = atlases.length // procedural shadow
  return { pages, layers, bounds }
}

// Signed frame indexes encode facing. Use a stable cadence for each role and
// stagger feet inside a formation. A single sheet covers three camera angles.
const infantry = [171, 180, 189, 198, 207, 216]
const rates = [0.48, 0.39, 0.47, 0.39, 0.61, 0.5]
export function march(kind, dx, dz, tick, id) {
  const base = kind === 7 ? 108 : kind === 44 ? 243 : infantry[kind - 30]
  const speed = kind === 7 ? 0.49 : kind === 44 ? 0.31 : rates[kind - 30]
  const cell = stride(base, dx, dz, tick * speed + id)
  const pose = cell - base
  if (pose < 3) return dx < dz ? -cell : cell
  if ((kind === 30 || kind === 33) && pose === 5) return -cell
  if (kind !== 7 && kind !== 44 && pose === 8) return -cell
  return cell
}

// One view for each octant. Light and muzzle sockets are fractions of the
// original image, independent of camera zoom and texture packing.
const views = [
  // cell, height, center above track, gun, running lights
  [5, 1.46, 0.37, [0.946, 0.22], [[0.97, 0.697]]],
  [
    8,
    1.82,
    0.28,
    [0.76, 0.42],
    [
      [0.59, 0.866],
      [0.93, 0.79],
    ],
  ],
  [
    7,
    1.81,
    0.28,
    [0.5, 0.435],
    [
      [0.24, 0.87],
      [0.76, 0.87],
    ],
  ],
  [
    6,
    1.82,
    0.28,
    [0.23, 0.42],
    [
      [0.07, 0.79],
      [0.403, 0.866],
    ],
  ],
  [3, 1.46, 0.37, [0.056, 0.22], [[0.04, 0.697]]],
  [
    0,
    1.68,
    0.29,
    [0.13, 0.017],
    [
      [0.55, 0.748],
      [0.913, 0.676],
    ],
  ],
  [
    1,
    1.67,
    0.32,
    [0.5, 0.025],
    [
      [0.23, 0.804],
      [0.77, 0.804],
    ],
  ],
  [
    2,
    1.68,
    0.29,
    [0.87, 0.017],
    [
      [0.09, 0.676],
      [0.456, 0.748],
    ],
  ],
]
export const vehicles = views.map(([index, height, offset, muzzle, lamps], direction) => {
  const tint = direction >= 5
  const cell = 225 + index,
    width = height * aspects[cell]
  const socket = ([x, y]) => [(x - 0.5) * width, (y - 0.5 - offset) * height]
  const angle = (direction * Math.PI) / 4
  return {
    cell,
    width,
    height,
    offset,
    red: tint,
    muzzle: socket(muzzle),
    lamps: lamps.map(socket),
    u: Math.cos(angle),
    v: Math.sin(angle),
  }
})
export function heading(dx, dz) {
  return (Math.round((4 * Math.atan2(dx + dz, dx - dz)) / Math.PI) + 8) % 8
}
