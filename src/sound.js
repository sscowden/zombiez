// Synthesized short sound effects. Audio starts after the first user gesture.
let audio,
  noise,
  enabled = true,
  last = 0
export function enable() {
  if (audio || !window.AudioContext) return
  audio = new AudioContext()
  noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
}
export function toggle() {
  return (enabled = !enabled)
}
export function sound(id) {
  if (!audio || !enabled) return
  const now = audio.currentTime
  if (id === 'shot' && now - last < 0.072) return
  if (id === 'shot') last = now
  const [dur, freq, level] = {
    shot: [0.19, 930, 0.16],
    build: [0.21, 350, 0.27],
    blast: [0.97, 165, 0.64],
    click: [0.08, 2300, 0.06],
    alert: [0.92, 510, 0.13],
  }[id]
  const src = audio.createBufferSource(),
    gain = audio.createGain(),
    filter = audio.createBiquadFilter()
  src.buffer = noise
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(freq, now)
  filter.frequency.exponentialRampToValueAtTime(55, now + dur)
  gain.gain.setValueAtTime(level, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  src.connect(filter).connect(gain).connect(audio.destination)
  src.start(now)
  src.stop(now + dur)
}
