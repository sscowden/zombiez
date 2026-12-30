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
  assert.match(await txt('#cover-status'), /5 fixed guns/i)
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
  await shot('coverage-built')
  assert.match(await txt('#cover-status'), /6 fixed guns/i)
  assert.match(await txt('#next-gap'), /6 exposed/i)
  await page.mouse.click(844, 492)
  await page.selectOption('#priority', '5')
  await shot('coverage-silent')
  assert.match(await txt('#cover-status'), /5 fixed guns/i)
  assert.match(await txt('#next-gap'), /8 exposed/i)
  await key('Escape')
  await key('o')
  await click('[data-scenario="last-stand"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 10)
  assert.equal(await page.locator('#next-gap').isDisabled(), true)
  await shot('coverage-late')
  assert.deepEqual(errors, [])
  console.log('Fixed gun coverage, gaps and hold fire verified in Chrome')
} finally {
  await browser.close()
}
