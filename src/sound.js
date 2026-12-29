// Local synthesized transients. No downloads, audio context starts on a user gesture.
let audio,
  noise,
  enabled = true
const last = new Map()
export function enable() {
  if (audio || !window.AudioContext) return
  audio = new AudioContext()
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
}
export function toggle() {
  return (enabled = !enabled)
}
function envelope(start, duration, level) {
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  gain.connect(audio.destination)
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
  alert: [0.92, 510, 0.13],
  launch: [0.45, 460, 0.32],
  impact: [1.22, 810, 0.53],
}
export function sound(id) {
  if (!audio || !enabled) return
  const now = audio.currentTime
  if (now - (last.get(id) ?? -1) < 0.067) return
  last.set(id, now)
  burst(now, ...settings[id])
  if (id === 'launch') rumble(now, 0.29, 210, 50, 0.22)
  if (id === 'tower') rumble(now, 0.15, 148, 49, 0.105)
  if (id === 'blast' || id === 'impact') {
    burst(now, 0.14, 3200, 0.34)
    rumble(now, 0.83, 110, 28, 0.28)
    burst(now + 0.13, 1.34, 230, 0.46)
    for (let i = 0; i < 7; i++) burst(now + 0.17 + i * 0.073, 0.066, 1620, 0.054 * (1 - i / 7))
  }
}
