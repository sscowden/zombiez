export const tile = (x, z) => (Math.round(z) + 29) * 59 + Math.round(x) + 29
export const uv = (u, v) => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2]
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export async function createGame(bytes, seed = 42) {
  const {
    instance: { exports: w },
  } = await WebAssembly.instantiate(bytes)
  w.__wasm_call_ctors()
  // Mirrors Game in sim/game.blood. No references or heap pointers inside the snapshot.
  const words = 32 + 3481 * 3 + 1024 * 7 + 256 * 6 + 24576 * 7 + 1024 * 5 + 3481
  const ptr = w.blood_alloc(words * 4, 16)
  if (!ptr) throw Error('Blood allocation failed')
  const game = { seed }
  function bind() {
    const mem = w.memory.buffer
    game.raw = new Int32Array(mem, ptr, words)
    game.s = game.raw.subarray(0, 32)
    game.terrain = game.raw.subarray(32, 3513)
    game.owner = game.raw.subarray(3513, 6994)
    let offset = 32 + 3481 * 3
    for (const [name, size] of [
      ['b', 1024 * 7],
      ['u', 256 * 6],
      ['e', 24576 * 7],
      ['fx', 1024 * 5],
    ]) {
      game[name] = game.raw.subarray(offset, offset + size)
      game[name + 'f'] = new Float32Array(mem, ptr + offset * 4, size)
      offset += size
    }
  }
  bind()
  const call = (game.call = (cmd, x = 0, z = 0) => {
    const code = w.ll_root(ptr, cmd, x, z)
    if (game.raw.buffer !== w.memory.buffer) bind()
    return code
  })
  game.spec = Array.from({ length: 8 }, (_, k) => Array.from({ length: 7 }, (_, j) => call(16, k, j)))
  const [reload, flight, spacing, radius, step] = Array.from({ length: 5 }, (_, i) => call(20, i))
  game.mortar = { reload, flight, spacing, radius: radius / 100, step: step / 100 }
  game.reset = (seed) => {
    game.seed = seed
    game.raw.fill(0)
    call(0, seed)
    const rand = random(seed),
      t = game.terrain
    for (let i = 0; i < t.length; i++) {
      const x = (i % 59) - 29,
        z = Math.floor(i / 59) - 29
      const u = (x - z) * Math.SQRT1_2,
        v = (x + z) * Math.SQRT1_2
      if (Math.abs(u + 12.5 + 1.8 * Math.sin(v * 0.33)) < 1.65 && Math.abs(v) > 1.25) t[i] = 1
    }
    const groves = [
      [-8, -5, 3.1],
      [8, 5.8, 3.1],
      [-5.7, 7.6, 2.8],
      [5, -8.8, 3.4],
      [10.7, -4, 2.1],
      [-8.5, 3, 1.7],
    ]
    for (let j = 0; j < 130; j++) {
      const [u, v, r] = groves[j] || [rand() * 55 - 27.5, rand() * 55 - 27.5, rand() * 3 + 1.3]
      if (j >= 6 && u * u + v * v < 180) continue
      for (let i = 0; i < t.length; i++) {
        const x = (i % 59) - 29,
          z = Math.floor(i / 59) - 29
        const a = (x - z) * Math.SQRT1_2,
          b = (x + z) * Math.SQRT1_2
        if (Math.max(Math.abs(x), Math.abs(z)) < 6.5 || Math.abs(a) < 1.4 || Math.abs(b) < 1.55 || t[i])
          continue
        if ((a - u) ** 2 + (b - v) ** 2 < r * r * (0.6 + rand() * 0.7)) t[i] = j % 6 >= 4 ? 3 : 2
      }
    }
    for (const [x, z, k] of [
      [-4, -4, 1],
      [-4, -1, 1],
      [-4, 2, 3],
      [2, -4, 2],
      [2, 2, 1],
      [-1, 3, 2],
    ])
      call(20 + k, x, z)
    for (let i = -5; i <= 5; i++)
      for (const [x, z] of [
        [i, -5],
        [i, 5],
        [-5, i],
        [5, i],
      ]) {
        if (game.owner[tile(x, z)] >= 0 || i === 0 || (i === 1 && x === 5)) continue
        call(Math.abs(x) === 5 && Math.abs(z) === 5 ? 26 : 25, x, z)
      }
    for (const [x, z] of [
      [4, -2],
      [6, -3],
      [6, -1],
      [1, 6],
      [-6, 0],
      [-1, -6],
    ])
      call(27, x, z)
    for (const [u, v, n] of [
      [12, 1, 29],
      [-9, -2, 13],
      [3, 9, 22],
      [-2, -10, 26],
      [16, -6, 45],
      [-18, 4, 40],
    ]) {
      for (let i = 0; i < n; i++) {
        const [x, z] = uv(u + (rand() - 0.5) * 3.8, v + (rand() - 0.5) * 3.7)
        call(14, Math.round(x * 100), Math.round(z * 100))
      }
    }
  }
  game.reset(seed)
  return game
}
