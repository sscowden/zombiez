// Run the packaged, local scenarios with the network disconnected. Keep a
// separately saved regular colony and verify both manual and automatic paths.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { scenarios } from '../src/scenarios.js'
const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)))
  page.on('requestfailed', (r) => {
    if (!r.url().startsWith('data:')) errors.push(r.url().slice(0, 100))
  })
  page.setDefaultTimeout(12000)
  const click = (s) => page.locator(s).click(),
    text = (s) => page.locator(s).innerText(),
    key = (k) => page.keyboard.press(k)
  const shot = async (n) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.mouse.move(35, 55)
    await page.screenshot({ path: join(process.env.SHOTS, n + '.png') })
  }
  await page.goto(url)
  await page.locator('#start').waitFor({ timeout: 20000 })
  await click('#menu')
  await click('[data-option="save"]')
  const stored = () => page.evaluate(() => localStorage.getItem('lastlight:outpost:v2'))
  const original = await stored()
  assert.ok(original)
  const cash = async () => parseInt(await text('.resource:first-child b'))
  await click('[data-kind="5"]')
  await page.mouse.click(550, 560)
  const gold = await cash()
  assert.equal(gold, 347)
  await click('#situations')
  await shot('situations')
  for (const m of scenarios) {
    await click('[data-scenario="' + m.id + '"]')
    await page.waitForFunction((n) => document.querySelector('#run span')?.textContent === n, m.name)
    assert.equal(await page.locator('#charted').isVisible(), m.fog)
    assert.equal(await page.locator('#start').isVisible(), true)
    assert.equal(+(await text('#dayNum')), Number(m.phase.split(' ')[1]))
    if (m.id === 'signal') await key('f')
    if (m.id === 'last-stand') assert.match(await text('#forecast'), /20,000/)
    if (m.id === 'eclipse') assert.match(await text('#forecast'), /22,500/)
    if (m.id === 'dust') assert.equal(await text('#clock'), 'NIGHT')
    await shot(m.id)
    if (m.id === 'dust') {
      await click('[data-speed="3"]')
      await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 9, null, {
        timeout: 45000,
      })
      await key('Space')
    }
    assert.equal(await stored(), original)
    await key('o')
  }
  await key('Escape')
  await click('#menu')
  await click('[data-option="return"]')
  assert.equal(await cash(), gold)
  assert.equal(+(await text('#dayNum')), 1)
  assert.equal(await stored(), original)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#run')
  await click('[data-option="scenarios"]')
  await shot('situations-portrait')
  await click('[data-scenario="last-stand"]')
  await page.waitForFunction(() => document.querySelector('#run span')?.textContent === 'Last stand')
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('#minus')
  await click('#start')
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await page.waitForTimeout(1700)
  await shot('encirclement')
  await page.waitForFunction(
    () => {
      const left = Number(document.querySelector('#timer').textContent.replaceAll(',', ''))
      return left < 17800 && left > 5000
    },
    null,
    { timeout: 35000 },
  )
  await key('Space')
  await page.locator('#start').waitFor()
  await shot('four-fronts')
  assert.equal(await page.locator('#actions button:disabled').count(), 6)
  await key('Space')
  const step = ((900 / 18.8) * 0.77) / 1.24
  // Launch both aircraft while the exposed flight deck is still standing.
  // No additional tactical pause between support orders.
  for (const [hotkey, x, z] of [
    ['x', -9, 9],
    ['v', 6, 6],
    ['q', -11, -11],
    ['c', 8, -8],
    ['e', -9, 9],
  ]) {
    const px = 720 + (x - z) * Math.SQRT1_2 * step,
      py = 450 + ((x + z) * Math.SQRT1_2 + 0.37) * step * 0.604
    await key(hotkey)
    await page.mouse.move(px, py)
    if (hotkey === 'e') {
      await page.waitForFunction(() =>
        document.querySelector('#target-count')?.textContent.includes('visible in area now'),
      )
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'barrage-order.png') })
    }
    await page.mouse.click(px, py)
  }
  assert.equal(await page.locator('#actions button:disabled').count(), 5)
  await click('[data-speed="1"]')
  await page.waitForTimeout(1160)
  await shot('crossfire')
  await click('[data-speed="3"]')
  await page.locator('section.end').waitFor({ timeout: 90000 })
  await shot('last-stand-result')
  assert.match(await text('#dialog'), /held through all 10 nights/)
  assert.equal(await stored(), original)
  console.log('Last stand via keyboard and pointer', (await text('#dialog')).slice(0, 136))
  await page.goto('about:blank')
  await page.goto(url + '#signal')
  await page.locator('#distress').waitFor({ timeout: 19000 })
  assert.equal(await text('#run span'), 'A faint signal')
  assert.deepEqual(errors, [])
  console.log('Offline scenarios, campaign return, late battle and separate autosaves verified')
} finally {
  await browser.close()
}
