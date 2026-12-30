import { stat as R } from './sim.js'

// One history belongs to one running colony. These private, fixed-layout
// copies include paths, targets and shells in flight. Only the validated
// portable save format ever crosses a storage or import boundary.
export function waveHistory(g) {
  function capture() {
    const { s } = g
    return {
      data: g.raw.slice(),
      info: { day: s[8], daylight: s[9], size: s[R.wave], side: s[10], elapsed: Math.floor(s[15] / 20) },
    }
  }

  // Even a first defeat can be retried by enabling debug on the results
  // screen. For mid-siege imports the earliest available point is the load.
  let wave = g.s[9] === 0 ? capture() : null
  let marker = null,
    undo = null

  function advance(ticks, onDusk) {
    if (g.s[R.paused] || g.s[13]) return
    const left = g.s[9]
    if (left > 0 && left <= ticks) {
      // Split the batch at the very last daylight tick, independent of
      // speed, frame rate or the Call horde command (which sets left = 1).
      if (left > 1) g.call(15, left - 1)
      if (g.s[13]) return
      wave = capture()
      onDusk?.()
      ticks -= left - 1
    }
    g.call(15, ticks)
  }

  function mark() {
    if (!g.s[13]) marker = { ...capture(), wave }
  }

  function rewind(kind) {
    const target = kind === 'wave' ? wave : kind === 'marker' ? marker : kind === 'undo' ? undo : null
    if (!target) return false
    undo = kind === 'undo' ? null : { ...capture(), wave, marker }
    if (kind !== 'wave') wave = target.wave
    if (kind === 'undo') marker = target.marker
    g.raw.set(target.data)
    g.s[19] = 0 // Already delivered effects must not fire a second time.
    g.call(89, 1)
    return true
  }

  return {
    advance,
    mark,
    rewind,
    get wave() {
      return wave?.info ?? null
    },
    get marker() {
      return marker?.info ?? null
    },
    get canUndo() {
      return !!undo
    },
  }
}
