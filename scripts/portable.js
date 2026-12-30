// Library mode inlines fonts. Embed remaining assets for direct file:// play.
import { audioClips } from '../src/sound.js'
import { scenarios, scenarioPath } from '../src/scenarios.js'
import { atlases } from '../src/art.js'
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
const [{ output }] = await build({
  build: { lib: { entry: 'src/main.js', formats: ['es'], fileName: 'game' }, write: false, minify: true },
})
const source = output.find((e) => e.type === 'chunk').code
let css = output.find((e) => e.fileName.endsWith('.css')).source
const uri = (path, type) => 'data:' + type + ';base64,' + readFileSync('public/' + path).toString('base64')
css = css.replaceAll('/art/regions.webp', uri('art/regions.webp', 'image/webp'))
const files = {
  '/models/valley.glb': uri('models/valley.glb', 'model/gltf-binary'),
  '/lastlight.wasm': uri('lastlight.wasm', 'application/wasm'),
}
for (const name of [...atlases, 'soil', 'ground']) {
  const path = 'art/' + name + '.webp'
  files['/' + path] = uri(path, 'image/webp')
}
for (const mission of scenarios) {
  const path = scenarioPath(mission)
  files[path] = uri(path.slice(1), 'application/json')
}
for (const name of audioClips) {
  const path = 'audio/' + name + '.mp3'
  files['/' + path] = uri(path, 'audio/mpeg')
}
const page = readFileSync('index.html', 'utf8')
  .replaceAll('/mark.svg', uri('mark.svg', 'image/svg+xml'))
  .replace(
    '</body>',
    () =>
      '<template id=third-party-notices>' +
      readFileSync('public/THIRD-PARTY.txt', 'utf8')
        .replaceAll('\x26', '\x26amp;')
        .replaceAll('<', '\x26lt;') +
      '</template></body>',
  )
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    "import('/src/main.js')",
    () => `globalThis.lastlightAssets=${JSON.stringify(files)}
 ;(async()=>{${source}})()`,
  )
writeFileSync('Lastlight.html', page)
