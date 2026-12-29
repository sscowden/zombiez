import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  const url = new URL('../Lastlight.html', import.meta.url).href
  const click = (selector) => page.locator(selector).click({ timeout: 4000 })
  const press = (key) => page.keyboard.press(key)
  const text = (selector) => page.locator(selector).innerText({ timeout: 3500 })
  async function open(suffix = '') {
    await page.goto(url + suffix)
    await page.locator('#start').waitFor({ timeout: 10000 })
    await page.waitForTimeout(600)
  }
  await open()
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/outpost.png' })
  assert.match(await text('.resource:first-child b'), /350/)
  await press('6')
  await page.mouse.click(844, 534) // empty tile inside the southern gap
  await page.waitForTimeout(220)
  assert.match(await text('.resource:first-child b'), /270/)
  await page.mouse.click(844, 492)
  assert.match(await text('#context'), /Watchtower/)
  await click('[data-action="9"]')
  assert.match(await text('#context'), /Lv 2/)
  await click('[data-action="11"]')
  await press('r')
  await page.mouse.click(820, 544, { button: 'right' })
  assert.equal(await page.locator('#context').isVisible(), false)
  await click('#start')
  await click('[data-speed="3"]')
  await click('#skip')
  await page.waitForTimeout(2800)
  assert.match(await text('#clock'), /NIGHT/)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/night.png' })
  await press('Space')
  await press('q')
  await page.mouse.click(1240, 434)
  assert.equal(await page.locator('#strike').isDisabled(), true)
  await click('#menu')
  await click('[data-option="save"]')
  const saved = await text('#timer')
  await page.reload()
  await click('#continue')
  assert.equal(await text('#timer'), saved)
  await click('#guide')
  await press('Escape')
  await click('#menu')
  await click('[data-option="confirm"]')
  await click('[data-option="new"]')
  assert.equal(await text('#timer'), '01:30')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(450)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/narrow.png' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open('?swarm=20000')
  assert.match(await text('#performance'), /20,000/)
  await click('#start')
  await page.waitForTimeout(3200)
  console.log('Chrome sample', await text('#performance'))
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/swarm.png' })
  assert.deepEqual(errors, [])
  console.log('Portable browser smoke test passed')
} finally {
  await browser.close()
}
