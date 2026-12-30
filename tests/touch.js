import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { tile } from '../src/sim.js'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const cdp = await page.context().newCDPSession(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
  const tap = (sel) => page.locator(sel).tap()
  const get = (sel) => page.locator(sel).innerText()
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
  }
  const finger = (id, x, y) => ({ id, x, y, radiusX: 2, radiusY: 2 })
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  page.setDefaultTimeout(6000)
  await page.locator('#start').waitFor({ timeout: 18000 })
  // Drag the map with the eastern ranger selected, then tap the shifted
  // location of (3, 0). No mouse selection box should consume the gesture.
  await page.touchscreen.tap(278, 435)
  assert.match(await get('#context'), /1 selected/)
  assert.match(await get('#context'), /Tap to move/i)
  await touch('touchStart', finger(1, 140, 377))
  await touch('touchMove', finger(1, 180, 408))
  assert.ok(await page.locator('#marquee').isHidden())
  await touch('touchEnd')
  assert.match(await get('#context'), /1 selected/)
  await page.touchscreen.tap(276, 482)
  assert.ok(await page.locator('#context').isHidden())
  await tap('#menu')
  await tap('[data-option="save"]')
  const goals = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lastlight:outpost:v2')).roster.filter((_, i) => i % 5 === 3),
  )
  assert.deepEqual(goals, [tile(3, 0) + 1, 0, 0, 0, 0, 0])
  await page.reload()
  await page.locator('#start').waitFor({ timeout: 18000 })
  await tap('[data-kind="5"]')
  const gold = () => get('.resource:first-child b')
  assert.equal(await gold(), '350')
  // First finger is over the empty south gate. A camera gesture can't spend gold.
  await touch('touchStart', finger(1, 126, 468), finger(2, 264, 376))
  await touch('touchMove', finger(1, 57, 514), finger(2, 333, 330))
  await touch('touchEnd')
  await page.waitForTimeout(350)
  await shot('pinch')
  assert.equal(await gold(), '350')
  await page.touchscreen.tap(57, 514)
  assert.equal(await gold(), '347')
  await tap('#context [data-close]')
  await page.touchscreen.tap(57, 500)
  assert.match(await get('#context'), /Wall · Lv 1/)
  await tap('#context [data-action="9"]')
  assert.match(await get('#context'), /Wall · Lv 2/)
  await tap('#context [data-close]')
  await tap('#rally')
  assert.match(await get('#context'), /6 selected/)
  await shot('squad-portrait')
  await tap('#context [data-order="44"]')
  assert.match(await get('#context'), /Fire at will/i)
  await tap('#context [data-close]')
  await tap('#menu')
  await tap('[data-option="options"]')
  await shot('preferences-portrait')
  await tap('.options .primary')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(350)
  await tap('#rally')
  await shot('squad-landscape')
  await tap('#context [data-close]')
  await tap('#start')
  await tap('#skip')
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await tap('#mortar')
  await page.touchscreen.tap(596, 190)
  assert.ok(await page.locator('#mortar').isDisabled())
  await shot('target-landscape')
  assert.deepEqual(errors, [])
  console.log('Touch pan, tap to move, pinch, wall placement, upgrades, squad controls and mortar passed')
} finally {
  await browser.close()
}
