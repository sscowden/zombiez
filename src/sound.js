import { prefs, changeSetting } from './preferences.js'
// Generated outdoor and artillery samples share the output with synthesized
// transients. Defer playback until the user interacts with the game.
import { stat as R } from './sim.js'
export const audioClips = [
  'wood',
  'horde',
  'rain',
  'impact',
  'launch',
  'burst',
  'arc',
  'rotor',
  'horn',
  'radio',
  'breach',
  'dispatch',
]
let audio, noise, master, musicBus, effectsBus, environmentBus, dispatchBus
const last = new Map()
const clips = new Map()
const loops = new Map()

async function loadClip(id) {
  const path = '/audio/' + id + '.mp3'
  const response = await fetch(globalThis.lastlightAssets?.[path] ?? path)
  if (!response.ok) throw Error(path)
  const buffer = await audio.decodeAudioData(await response.arrayBuffer())
  const score = id === 'radio' || id === 'breach'
  if (score || id === 'wood' || id === 'horde' || id === 'rain') {
    const source = audio.createBufferSource(),
      level = audio.createGain(),
      pan = audio.createStereoPanner()
    source.buffer = buffer
    source.loop = true
    level.gain.value = 0
    source
      .connect(level)
      .connect(pan)
      .connect(score ? musicBus : environmentBus)
    source.start()
    loops.set(id, { level: level.gain, pan: pan.pan })
  } else clips.set(id, buffer)
}

export function volume() {
  if (!audio) return
  const now = audio.currentTime
  for (const [node, value] of [
    [master, prefs.enabled && !document.hidden ? prefs.volume : 0],
    [effectsBus, prefs.effects],
    [environmentBus, prefs.environment],
    [musicBus, prefs.music],
    [dispatchBus, prefs.voice],
  ]) {
    node.gain.setTargetAtTime(value / 100, now, 0.009)
  }
}

// Sample at HUD refresh rate. Nearby moving infected dominate the mix, and
// sleepers stay quiet. The camera and the audio use the same isometric axes.
export function ambience(g, view, paused) {
  if (!audio || !prefs.enabled) return
  const now = audio.currentTime
  const rain = g.s[R.weather] === 3
  // Transition from the daytime drone into a pulse during the last
  // twelve seconds before an attack. The tactical pause ducks both.
  const tension = Math.max(0, 1 - g.s[9] / 240)
  const level = paused ? 0.32 : 1
  loops.get('radio')?.level.setTargetAtTime(0.46 * (1 - tension) * level, now, paused ? 0.36 : 1.4)
  loops.get('breach')?.level.setTargetAtTime(0.38 * tension * level, now, paused ? 0.36 : 0.97)
  loops.get('rain')?.level.setTargetAtTime(rain ? (paused ? 0.088 : 0.28) : 0, now, 0.53)
  loops
    .get('wood')
    ?.level.setTargetAtTime(paused ? 0.083 : rain ? 0.083 : g.s[R.weather] ? 0.23 : 0.19, now, 0.48)
  const horde = loops.get('horde')
  if (!horde) return
  let weight = 0,
    direction = 0
  // All-sides waves interleave four directions. An odd stride samples them all.
  const n = g.s[16],
    stride = Math.ceil(n / 512) | 1
  if (!paused)
    for (let i = 0; i < n; i += stride) {
      const j = i * 7
      if (!g.e[j + 6]) continue
      const x = g.ef[j],
        z = g.ef[j + 1]
      const dx = (x - z) * Math.SQRT1_2 - view.u,
        dz = (x + z) * Math.SQRT1_2 - view.v
      const proximity = 1 / (1 + (dx * dx + dz * dz) / 110)
      weight += proximity
      direction +=
        proximity * Math.max(-1, Math.min(1, (Math.cos(view.turn) * dx - Math.sin(view.turn) * dz) / 10))
    }
  const intensity = Math.min(1, Math.sqrt((weight * stride) / 65))
  horde.level.setTargetAtTime(0.29 * intensity, now, paused ? 0.12 : 0.53)
  horde.pan.setTargetAtTime(weight ? (0.69 * direction) / weight : 0, now, 0.38)
}

export function enable() {
  if (audio || !window.AudioContext) return
  audio = new AudioContext()
  master = audio.createGain()
  master.gain.value = 0
  musicBus = audio.createGain()
  effectsBus = audio.createGain()
  environmentBus = audio.createGain()
  dispatchBus = audio.createGain()
  for (const bus of [musicBus, effectsBus, environmentBus, dispatchBus]) bus.connect(master)
  volume()
  const limit = audio.createDynamicsCompressor()
  limit.threshold.value = -12
  limit.ratio.value = 7
  limit.knee.value = 6
  limit.attack.value = 0.002
  limit.release.value = 0.14
  master.connect(limit).connect(audio.destination)
  document.addEventListener('visibilitychange', volume)
  for (const id of audioClips) {
    loadClip(id).catch((error) => console.warn('Sound unavailable', id, error))
  }
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
}
export function toggle() {
  changeSetting('enabled', !prefs.enabled)
  volume()
  return prefs.enabled
}
function envelope(start, duration, level) {
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  gain.connect(effectsBus)
  return gain
}
function rumble(start, duration, from, to, level) {
  const osc = audio.createOscillator()
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + duration)
  osc.connect(envelope(start, duration, level))
  osc.start(start)
  osc.stop(start + duration)
}
function burst(start, duration, freq, level) {
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter()
  source.buffer = noise
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(freq, start)
  filter.frequency.exponentialRampToValueAtTime(65, start + duration)
  source.connect(filter).connect(envelope(start, duration, level))
  source.start(start, Math.random() * 0.24)
  source.stop(start + duration)
}
const settings = {
  shot: [0.19, 1450, 0.17],
  tower: [0.33, 1800, 0.23],
  build: [0.21, 350, 0.27],
  blast: [1.5, 650, 0.57],
  click: [0.08, 2300, 0.06],
  horn: [0.92, 510, 0.13],
  rotor: [1.8, 210, 0.18],
  arc: [0.28, 3800, 0.18],
  burst: [0.25, 1920, 0.18],
  flame: [0.54, 580, 0.12],
  hiss: [0.22, 4200, 0.055],
  launch: [0.45, 460, 0.32],
  impact: [1.22, 810, 0.53],
}
const levels = { impact: 0.67, launch: 0.66, rotor: 0.44, burst: 0.33, arc: 0.18, horn: 0.28 }
const intervals = { arc: 0.18, burst: 0.15, flame: 0.15, hiss: 0.24, rotor: 1, horn: 2 }
export function sound(id, pan = 0) {
  if (!audio || !prefs.enabled) return
  const now = audio.currentTime
  if (now - (last.get(id) ?? -Infinity) < (intervals[id] ?? 0.067)) return
  last.set(id, now)
  if (clips.has(id)) {
    const source = audio.createBufferSource(),
      position = audio.createStereoPanner(),
      level = audio.createGain()
    source.buffer = clips.get(id)
    source.playbackRate.value = 0.96 + Math.random() * 0.08
    position.pan.value = Math.max(-0.85, Math.min(0.85, pan))
    level.gain.value = (levels[id] ?? 0.65) / Math.max(1, Math.abs(pan) * 0.81)
    source.connect(level).connect(position).connect(effectsBus)
    source.start()
  } else burst(now, ...settings[id])
  if (id === 'launch') rumble(now, 0.29, 210, 50, 0.115)
  if (id === 'tower') rumble(now, 0.15, 148, 49, 0.105)
  if (id === 'blast' || id === 'impact') {
    if (!clips.has(id)) burst(now, 0.14, 3200, 0.34)
    rumble(now, 0.83, 110, 28, id === 'impact' ? 0.14 : 0.28)
    burst(now + 0.13, 1.34, 230, 0.46)
    for (let i = 0; i < 7; i++) burst(now + 0.17 + i * 0.073, 0.066, 1620, 0.054 * (1 - i / 7))
  }
}

// Discrete reads from one dry performance. Keep the announcements short and
// never pitch-shift speech. Captions and sound share the same timing.
const calls = {
  east: [0.24, 2.3, 'Movement on the east side.'],
  south: [2.85, 5.06, 'Horde coming from the south.'],
  west: [5.8, 8, 'Watch the western approach.'],
  north: [8.57, 10.69, 'Contact to the north.'],
  all: [11.38, 14.59, "All posts, they're coming from every direction!"],
  rescue: [15.4, 19.48, 'Distress call. Two survivors need an escort before dark.'],
  home: [20.25, 23.46, 'Both survivors made it back. Good work.'],
  breach: [23.9, 26.7, "Breach! They're inside the perimeter!"],
  ammo: [27.28, 29.88, 'Ammunition running low.'],
}
let current = null
const cooldown = new Map()
export function clearRadio() {
  current?.source?.stop()
  current = null
  cooldown.clear()
}
export function dispatch(id) {
  const now = performance.now()
  if (current?.until > now || now < (cooldown.get(id) || 0)) return
  const [start, end, caption] = calls[id]
  const duration = end - start
  current = { caption, until: now + duration * 1000 }
  cooldown.set(id, now + (id === 'ammo' ? 40000 : id === 'breach' ? 18000 : 3000))
  if (!audio || !prefs.enabled || !prefs.voice || !clips.has('dispatch')) return
  const source = audio.createBufferSource()
  const level = audio.createGain()
  level.gain.value = 0.74
  source.buffer = clips.get('dispatch')
  source.connect(level).connect(dispatchBus)
  source.start(audio.currentTime, start, duration)
  current.source = source
}
export const caption = () => (current?.until > performance.now() ? current.caption : '')
