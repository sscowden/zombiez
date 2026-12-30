// Exercise the shipped page, including the file:// asset path and camera
// controls. No test hooks in the renderer or the simulation.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { checkWalls } from './wall-controls.js'

const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180))
  })
  await page.context().setOffline(true)
  const press = (k) => page.keyboard.press(k)
  const click = (s) => page.locator(s).click()
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: resolve(process.env.SHOTS, name + '.png') })
  }
  const settled = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
  const cameraTray = async (name) => {
    const [angles, perf, zoom] = await Promise.all(
      ['#angles', '#performance', '.controls'].map((s) => page.locator(s).boundingBox()),
    )
    assert.ok(perf.y + perf.height <= angles.y && angles.y + angles.height <= zoom.y, name)
    await shot(name)
  }
  const options = async () => {
    await click('#menu')
    await click('[data-option="options"]')
  }
  const load = async (suffix = '') => {
    await page.goto(url + suffix)
    await page.locator('#start').waitFor()
    await press('F3')
    await page.waitForFunction(() => document.querySelector('#performance').textContent.includes('WebGL 2'))
    await settled()
  }
  const ok = async () => {
    assert.equal(
      await page.evaluate(() => document.querySelector('#game').getContext('webgl2').getError()),
      0,
    )
    assert.deepEqual(errors, [])
  }
  await load()
  assert.match(await page.locator('#performance').innerText(), /Hybrid 3D/)
  const orbit = page.locator('#orbit')
  await orbit.click()
  await click('[data-view=lower]')
  await click('[data-view=right]')
  await cameraTray('angles')
  await orbit.click()
  // Tile (4,0) remains buildable south of the command post. The camera
  // orbits about the original focus (u=0,v=-.37), not the map origin.
  const scale = 900 / 18.8,
    pitch = 0.604 - 0.08
  const at = (turn, h = 0) => {
    const angle = Math.PI / 4 + turn
    const x = 4 * Math.cos(angle) - 0.37 * Math.sin(turn)
    const z = 4 * Math.sin(angle) + 0.37 * Math.cos(turn)
    return [720 + x * scale, 450 + scale * (z * pitch - h * Math.sqrt(1 - pitch * pitch))]
  }
  await press('6')
  await page.mouse.move(...at(Math.PI / 8))
  await settled()
  await shot('placement')
  await ok()
  await press('F4')
  await page.locator('body.cinema').waitFor({ state: 'attached' })
  await page.mouse.click(...at(Math.PI / 8))
  assert.equal(await page.locator('body.cinema').count(), 0)
  assert.match(await page.locator('.resource:first-child b').innerText(), /350/)
  await page.mouse.click(...at(Math.PI / 8))
  await settled()
  assert.match(await page.locator('.resource:first-child b').innerText(), /270/)
  // Click high on the new structure after changing the view twice.
  await press('[')
  await press('[')
  await settled()
  await page.mouse.click(...at(-Math.PI / 8, 2.05))
  assert.match(await page.locator('#context').innerText(), /Watchtower/)
  await press('F4')
  await page.keyboard.down('Alt')
  await page.mouse.move(750, 470)
  await page.mouse.down()
  await page.mouse.move(530, 420, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  await page.mouse.wheel(0, -575)
  await settled()
  await shot('orbit')
  await press('Escape')
  assert.match(await page.locator('#context').innerText(), /Watchtower/)
  await press('0')
  await load()
  await checkWalls(page, shot, 'hybrid')
  await options()
  await click('[data-quality=full]')
  await shot('graphics')
  await click('.options .primary')
  assert.equal(await page.locator('#game').evaluate((canvas) => canvas.width), 2160)
  await settled()
  await shot('supersample')
  await ok()
  await options()
  await click('#hybrid')
  await click('.options .primary')
  await orbit.waitFor({ state: 'hidden' })
  await load()
  assert.ok(await orbit.isHidden())
  assert.doesNotMatch(await page.locator('#performance').innerText(), /Hybrid/)
  await shot('classic')
  await checkWalls(page, shot, 'illustrated')
  await options()
  assert.ok(!(await page.isChecked('#hybrid')))
  await click('[data-defaults]')
  await click('.options .primary')
  await orbit.waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await orbit.click()
  await click('[data-view=left]')
  await cameraTray('portrait-angles')
  await click('[data-view=hide]')
  await page.mouse.click(180, 420)
  await page.setViewportSize({ width: 844, height: 390 })
  await orbit.click()
  await click('[data-view=raise]')
  await cameraTray('landscape-angles')
  await ok()
  console.log(
    'Offline orbit, tilt, placement, mesh picking, cinematic controls, supersampling and classic view verified',
  )

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript(() => {
    if (location.hash === '#low-memory') {
      const gpu = WebGL2RenderingContext.prototype
      const check = gpu.checkFramebufferStatus
      let n = 0
      gpu.checkFramebufferStatus = function (target) {
        if (++n === 2) return this.FRAMEBUFFER_UNSUPPORTED
        return check.call(this, target)
      }
      return
    }
    const fetchAsset = globalThis.fetch
    globalThis.fetch = (input, options) => {
      if (typeof input === 'string' && input.startsWith('data:model/gltf-binary'))
        return Promise.resolve(new Response(null, { status: 503 }))
      return fetchAsset(input, options)
    }
  })
  await load()
  assert.ok(await orbit.isHidden())
  await options()
  assert.ok(await page.isDisabled('#hybrid'))
  assert.ok(!(await page.isChecked('#hybrid')))
  await click('.options .primary')
  await shot('recovery')
  await ok()
  console.log('Missing 3D assets recover to the illustrated battlefield')
  await load('?test=recovery#low-memory')
  await page.waitForFunction(() => document.querySelector('#performance').textContent.includes('Illustrated'))
  assert.ok(await orbit.isHidden())
  await press('6')
  await page.mouse.click(798, 462)
  await settled()
  assert.match(await page.locator('.resource:first-child b').innerText(), /270/)
  await ok()
  console.log('A rejected framebuffer falls back to a playable WebGL illustration pass')
} finally {
  await browser.close()
}
