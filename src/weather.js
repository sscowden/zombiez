import { prefs } from './preferences.js'
import { random, stat as R } from './sim.js'
import { gradient } from './terrain.js'

// Screen-space mist and weather remain cheap when the player zooms out
// far enough to see 20,000 moving infected.
export function weather(g, c) {
  const roll = random(457),
    dust = Array.from({ length: 440 }, () => [roll(), roll(), roll()])
  const cloud = document.createElement('canvas')
  cloud.width = 384
  cloud.height = 144
  const mist = cloud.getContext('2d')
  mist.scale(1, 0.42)
  for (let i = 0; i < 23; i++)
    gradient(mist, 100 + roll() * 184, 149 + roll() * 45, 38 + roll() * 53, '#bccece1e')
  const wrap = (n) => n - Math.floor(n)
  return function atmosphere(t, daylight, width, height) {
    const region = g.s[R.region],
      storm = g.s[R.weather],
      ice = region === 1,
      sand = region === 2,
      rain = storm === 3,
      fog = 1 - daylight
    c.save()
    c.globalAlpha = 0.022 + fog * 0.08 + (storm === 1 ? 0.175 : 0)
    c.fillStyle = storm === 1 ? '#e2904d' : sand ? '#b06746' : '#112536'
    c.fillRect(0, 0, width, height)
    // A low orange sun catches rooftops just before the electricity balance changes.
    if (daylight > 0.04 && daylight < 0.96) {
      c.globalAlpha = 0.36 * Math.sin(daylight * Math.PI)
      const amber = c.createLinearGradient(width * 0.08, 0, width * 0.71, height)
      amber.addColorStop(0, '#ff9141')
      amber.addColorStop(0.46, '#ff762845')
      amber.addColorStop(1, '#811e2500')
      c.fillStyle = amber
      c.fillRect(0, 0, width, height)
    }
    if (prefs.gentle) {
      c.restore()
      return
    }
    const wind = storm === 1 ? 0.09 : rain ? 0.025 : 0.009
    for (let j = 0; j < 17; j++) {
      const [a, b, s] = dust[j]
      const x = (wrap(a + t * wind * (0.6 + s)) * 1.8 - 0.4) * width,
        y = (b + Math.sin(j + t * 0.09) * 0.06) * height
      c.globalAlpha = (0.09 + 0.21 * s) * (storm === 1 ? 1.56 : 1)
      c.drawImage(cloud, x - 0.33 * width, y - 0.11 * width, 0.68 * width, 0.2 * width)
    }
    if (rain || storm === 1) {
      c.globalAlpha = 1
      for (let j = 0; j < 2; j++) {
        c.strokeStyle = rain ? (j ? '#cde1fa52' : '#98c8fa34') : j ? '#eeb58a71' : '#f7cd9e44'
        c.lineWidth = j ? 0.88 : 1.28
        c.beginPath()
        for (let i = j; i < dust.length; i += 2) {
          const [a, b, s] = dust[i]
          const x = wrap(a + t * (rain ? -0.24 : 0.59) * (0.7 + s)) * width
          const y = wrap(b + t * (rain ? 1.48 : 0.05) * (0.7 + s)) * height
          c.moveTo(x, y)
          c.lineTo(x + (rain ? -4 * s : 32 * s), y + (rain ? 21 : 4) * s)
        }
        c.stroke()
      }
      if (rain) {
        // A short double flash, seeded by simulation time.
        const beat = g.s[15] % 253
        if (beat === 52 || beat === 56 || beat === 57) {
          c.fillStyle = beat === 56 ? '#d4ebfd43' : '#d4ebfd22'
          c.fillRect(0, 0, width, height)
        }
      }
    } else {
      const n = ice ? (storm === 2 ? 418 : 201) : 130
      c.globalAlpha = 1
      for (let j = 0; j < n; j++) {
        const [a, b, s] = dust[j]
        c.fillStyle = ice ? (s > 0.72 ? '#fffefaaf' : '#e4f0ffa3') : s > 0.87 ? '#ffb75b99' : '#ccdfdd63'
        const x =
          wrap(a + t * (ice ? 0.041 : sand ? 0.065 : 0.015) * s + (ice ? 0.008 * Math.cos(j + t) : 0)) * width
        const y = wrap(b + t * (ice ? 0.096 : -0.017) * s) * height
        const extent = ice ? 0.8 + 2.15 * s : 1.95 * s
        c.fillRect(x, y, extent, extent)
      }
    }
    c.restore()
  }
}
