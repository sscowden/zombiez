import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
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
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.setDefaultTimeout(17000)
  const click = (s) => page.locator(s).click(),
    txt = (s) => page.locator(s).innerText(),
    key = (k) => page.keyboard.press(k)
  // The map shows per-tile coverage under the pointer. Move to the HUD
  // before reading the colony total, even when screenshots are disabled.
  const fixedGuns = async (total) => {
    await page.mouse.move(30, 45)
    await page.waitForFunction(
      (n) => document.querySelector('#cover-status').textContent.startsWith(n + ' fixed gun'),
      total,
    )
  }
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.mouse.move(30, 45)
    await page.waitForTimeout(185)
    await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  await page.goto(url)
  await page.locator('#start').waitFor()
  await key('u')
  await fixedGuns(5)
  assert.match(await txt('#next-gap'), /8 exposed/i)
  await shot('coverage')
  await click('#next-gap')
  await page.mouse.move(720, 450)
  await page.waitForFunction(() => document.querySelector('#cover-status').textContent === 'Exposed approach')
  await click('#noise')
  assert.ok(await page.locator('#cover-panel').isHidden())
  await click('#cover')
  assert.ok(await page.locator('#noise-status').isHidden())
  await key('Home')
  await click('[data-kind="6"]')
  await page.mouse.click(844, 534)
  await page.waitForFunction(() => document.querySelector('#cover-status').textContent === '2 guns in range')
  await fixedGuns(6)
  await shot('coverage-built')
  assert.match(await txt('#next-gap'), /6 exposed/i)
  await page.mouse.click(844, 492)
  await page.selectOption('#priority', '5')
  await shot('coverage-silent')
  await click('#fire-control')
  assert.equal(await txt('[data-battery="6"] option:checked'), 'Mixed orders')
  await click('[data-inspect="6"]')
  assert.equal(await page.locator('[data-bank="6"] [data-gun]').count(), 5)
  await shot('mixed-orders')
  await page.selectOption('[data-battery="6"]', '5')
  await fixedGuns(1)
  assert.equal(
    await page.locator('[data-bank="6"] [data-gun] strong').filter({ hasText: 'Hold fire' }).count(),
    5,
  )
  assert.equal(await page.locator('[data-battery="0"]').inputValue(), '0')
  await page.selectOption('[data-battery="6"]', '2')
  await page.locator('[data-bank="6"] [data-gun]').last().click()
  assert.equal(await page.locator('#priority').inputValue(), '2')
  await page.selectOption('#priority', '5')
  await fixedGuns(5)
  assert.match(await txt('#next-gap'), /8 exposed/i)
  await key('Escape')
  await key('o')
  await click('[data-scenario="last-stand"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 10)
  assert.equal(await page.locator('#next-gap').isDisabled(), true)
  await shot('coverage-late')
  await key('i')
  await click('.manage-guns')
  assert.equal(await page.locator('.battery').count(), 8)
  await page.selectOption('[data-battery="23"]', '2')
  await page.selectOption('[data-battery="6"]', '2')
  await shot('fire-control')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('[data-inspect="23"]')
  assert.equal(await page.locator('[data-bank="23"] [data-gun]').count(), 10)
  assert.equal(
    await page.locator('[data-bank="23"] [data-gun] strong').filter({ hasText: 'Crowds' }).count(),
    10,
  )
  assert.ok(await page.locator('.batteries').evaluate((el) => el.scrollWidth === el.clientWidth))
  await shot('fire-control-mobile')
  await key('Escape')
  await page.setViewportSize({ width: 1440, height: 900 })
  await key('u')
  await key('o')
  await click('[data-scenario="dust"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 8)
  await click('[data-speed="3"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 9, null, {
    timeout: 45000,
  })
  await key('Space')
  assert.match(await txt('#losses'), /2 sites/)
  await shot('breach')
  await key('F8')
  await page.check('#debug-mode')
  await click('[data-option="mark"]')
  await key('Escape')
  await click('#losses')
  await shot('repairs')
  assert.equal(await page.locator('.repairs [data-site]').count(), 2)
  await page.locator('[data-locate]').first().click()
  await shot('repair-site')
  await key('j')
  await page.locator('[data-rebuild]').first().click()
  assert.equal(await page.locator('.repairs [data-site]').count(), 1)
  await key('Escape')
  await key('F8')
  await click('[data-option="marker"]')
  await key('j')
  assert.equal(await page.locator('.repairs [data-site]').count(), 2)
  await click('[data-line]')
  assert.equal(await page.locator('.repairs [data-site]').count(), 0)
  if (await page.locator('[data-option="fix"]').isVisible()) await click('[data-option="fix"]')
  assert.equal(await page.locator('#losses').isHidden(), true)
  await shot('repaired')
  await key('o')
  await click('[data-scenario="ice"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 6)
  assert.equal(await txt('.resource[data-id="26"] i'), '+6')
  assert.equal(await txt('.resource[data-id="28"] i'), '+21')
  await click('.resource[data-id="26"]')
  assert.match(await txt('.ledger [data-stock="26"]'), /480\s+8\s+2\s+\+6/)
  assert.match(await txt('.ledger [data-stock="28"]'), /2,819\s+21\s+–\s+\+21/)
  await shot('production')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('supplies-mobile')
  assert.ok(await page.locator('section.supplies').evaluate((el) => el.scrollWidth === el.clientWidth))
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('.supply-links [data-option="armory"]')
  await click('button[data-recipe="0"]')
  await key('Escape')
  await key('y')
  assert.match(await txt('.ledger [data-stock="40"]'), /\+3/)
  assert.match(await txt('.ledger [data-stock="26"]'), /480\s+8\s+12\s+-4/)
  await key('Escape')
  await key('o')
  await click('[data-scenario="last-stand"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 10)
  await key('y')
  assert.match(await txt('.readings .drain'), /-20/)
  await shot('power')
  assert.deepEqual(errors, [])
  console.log(
    'Gun coverage, fire control, paid reconstruction, supply flows and grid reserves verified in Chrome',
  )
} finally {
  await browser.close()
}
