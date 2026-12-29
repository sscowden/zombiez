// Library mode inlines fonts. Embed remaining assets for direct file:// play.
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
const [{ output }] = await build({
  build: { lib: { entry: 'src/main.js', formats: ['es'], fileName: 'game' }, write: false, minify: true },
})
const source = output.find((e) => e.type === 'chunk').code
const css = output.find((e) => e.fileName.endsWith('.css')).source
const uri = (path, type) => 'data:' + type + ';base64,' + readFileSync('public/' + path).toString('base64')
const files = { '/lastlight.wasm': uri('lastlight.wasm', 'application/wasm') }
for (const name of ['outpost', 'infected', 'woods', 'soil']) {
  const path = 'art/' + name + '.png'
  files['/' + path] = uri(path, 'image/png')
}
for (const name of ['wood', 'horde', 'impact', 'launch']) {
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
