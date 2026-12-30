// Preferences belong to the local device. Importing a colony from another
// machine should not change resolution, motion or sound.
const key = 'lastlight:preferences:v1'
export const qualityLabels = { auto: 'Automatic', full: 'Full detail', fast: 'Performance' }
export const volumeLabels = {
  volume: 'Master',
  effects: 'Effects',
  environment: 'Ambience',
  music: 'Score',
  voice: 'Radio',
}
const defaults = {
  quality: 'auto',
  hybrid: true,
  fps: true,
  edgeScroll: true,
  edgeSpeed: 50,
  debug: false,
  volume: 90,
  effects: 100,
  environment: 100,
  music: 46,
  voice: 86,
  enabled: true,
  gentle: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
}
function read() {
  const prefs = { ...defaults }
  try {
    const data = JSON.parse(localStorage.getItem(key))
    for (const id of Object.keys(prefs)) {
      const value = data?.[id]
      if (id === 'quality' && Object.hasOwn(qualityLabels, value)) prefs.quality = value
      if (typeof prefs[id] === 'boolean' && typeof value === 'boolean') prefs[id] = value
      if (
        typeof prefs[id] === 'number' &&
        Number.isInteger(value) &&
        value >= (id === 'edgeSpeed' ? 10 : 0) &&
        value <= 100
      )
        prefs[id] = value
    }
  } catch {}
  return prefs
}
export const prefs = read()
export function changeSetting(id, value) {
  if (id === 'reset') Object.assign(prefs, defaults, { debug: prefs.debug })
  else if (Object.hasOwn(defaults, id)) prefs[id] = value
  try {
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch {}
}
export function optionsPanel({ available = true } = {}) {
  return `<div class="tuning"><div><h3>Graphics</h3>
  <label><input type="checkbox" id="hybrid" ${available ? (prefs.hybrid ? 'checked' : '') : 'disabled'}> 3D buildings and scenery</label>
  <p>${available ? 'Turn off for the original illustrations and a fixed viewing angle.' : '3D is unavailable on this device. The original illustrations are active.'}</p>
  <div class="modeset">${Object.entries(qualityLabels)
    .map(
      ([q, label]) => `<button data-quality="${q}" aria-pressed="${prefs.quality === q}">${label}</button>`,
    )
    .join('')}</div>
  <p>Automatic adjusts resolution during heavy fighting. Full detail keeps edges smooth as you move.</p>
  <label><input type="checkbox" id="show-fps" ${prefs.fps ? 'checked' : ''}> Show FPS on the minimap</label>
  <label><input type="checkbox" id="gentle" ${prefs.gentle ? 'checked' : ''}> Reduce flashes and moving weather</label>
  </div><div class="mixer"><h3>Sound</h3>
  ${Object.entries(volumeLabels)
    .map(
      ([id, label]) =>
        `<label>${label} <input type="range" min="0" max="100" data-volume="${id}" value="${prefs[id]}"><output>${prefs[id]}%</output></label>`,
    )
    .join('')}
  <label><input type="checkbox" id="mute-all" ${prefs.enabled ? '' : 'checked'}> Mute all sound</label>
  </div><div class="camera-settings"><h3>Camera</h3>
  <label><input type="checkbox" id="edge-scroll" ${prefs.edgeScroll ? 'checked' : ''}> Pan at screen edges with the mouse</label>
  <label>Edge speed <input type="range" min="10" max="100" id="edge-speed" value="${prefs.edgeSpeed}" ${prefs.edgeScroll ? '' : 'disabled'}><output>${prefs.edgeSpeed}%</output></label>
  <p>Move closer to an edge to pan faster. At 50%, top speed matches WASD.</p>
  </div></div>
  <div class="pair"><button class="btn" data-defaults>Restore defaults</button><button class="btn primary" data-option="close">Return to colony</button></div>`
}
