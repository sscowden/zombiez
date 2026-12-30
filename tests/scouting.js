import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: [process.env.NO_GL ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 144)))
  const text = (sel) => page.locator(sel).innerText(),
    click = (sel) => page.locator(sel).click(),
    key = (k) => page.keyboard.press(k)
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  page.setDefaultTimeout(12000)
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  await page.locator('#start').waitFor({ timeout: 18000 })
  assert.ok(await page.locator('#charted').isHidden())
  await click('#run')
  await page.fill('input[name="seed"]', '42')
  await page.check('input[name="fog"]')
  await shot('fog-setup')
  await click('#scenario button')
  assert.equal(await text('#charted'), '17%')
  await click('#minus')
  await click('#minus')
  await page.mouse.move(90, 50)
  await shot('unexplored')
  const mark = (i) => [Math.round(720 + (i * Math.SQRT2 * (900 / 18.8)) / 1.24 ** 2), 457]
  await key('Space')
  await key('e')
  await page.mouse.move(...mark(14))
  await page.waitForFunction(() => document.querySelector('#target-count')?.textContent.includes('Uncharted'))
  await page.mouse.click(...mark(14))
  assert.match(await text('#notice'), /Uncharted/i)
  assert.ok(await page.locator('#mortar').isEnabled())
  await key('Escape')
  await click('#charted')
  assert.match(await text('#dialog'), /17% charted/i)
  await click('[data-place="34"]')
  await page.mouse.move(...mark(6))
  await shot('scout-sight')
  await key('k')
  assert.match(await text('#dialog'), /11 tiles/i)
  await key('Escape')
  await page.mouse.click(...mark(6))
  await page.mouse.move(35, 50)
  assert.ok(parseInt(await text('#charted')) > 17)
  const before = await text('#charted')
  await shot('forward-observer')
  await key('e')
  await page.mouse.move(...mark(12))
  await page.waitForFunction(() =>
    document.querySelector('#target-count')?.textContent.includes('visible in area now'),
  )
  assert.ok(await page.locator('#notice').isHidden())
  await shot('mortar-sight')
  await page.mouse.click(...mark(12))
  assert.ok(await page.locator('#mortar').isDisabled())
  await key('Escape')
  await click('[data-option="save"]')
  await page.reload()
  await click('#continue')
  assert.equal(await text('#charted'), before)
  await click('#run')
  assert.ok(await page.isChecked('input[name="fog"]'))
  await page.uncheck('input[name="fog"]')
  await click('#scenario button')
  assert.ok(await page.locator('#charted').isHidden())
  assert.deepEqual(errors, [])
  console.log('Optional fog, scouting, charted support targets and reload verified')
} finally {
  await browser.close()
}
