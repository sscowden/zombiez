// Exercise storage via the actual archive buttons with Chrome offline.
// Use two tabs to verify that the save preview cannot silently become stale.
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await context.setOffline(true)
  const errors = []
  const open = async (href, blocked = false) => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
    if (blocked)
      await page.addInitScript(() => {
        Object.defineProperty(window, 'indexedDB', { value: undefined })
      })
    page.setDefaultTimeout(12000)
    await page.goto(href)
    await page.locator('#start').waitFor({ timeout: 20000 })
    return page
  }
  const page = await open(url)
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  const click = (s) => page.locator(s).click(),
    txt = (s) => page.locator(s).innerText()
  const slot = (id) => '[data-slot="' + id + '"]'
  const button = (id, order) => slot(id) + ' [data-archive="' + order + '"]'
  const archive = async (p) => {
    await p.locator('#menu').click()
    await p.locator('[data-option="archive"]').click()
  }
  const close = () => page.locator('section.archive .heading button').click()
  await archive(page)
  await click(button(1, 'save'))
  await page.locator(button(1, 'load')).waitFor()
  assert.match(await txt(slot(1)), /Blackpine · Day 1/i)
  await close()
  await page.keyboard.press('o')
  await click('[data-scenario="signal"]')
  await page.locator('#distress').waitFor()
  await archive(page)
  await click(button(2, 'save'))
  await page.locator(button(2, 'load')).waitFor()
  assert.match(await txt(slot(2)), /Old Quarter · Day 2/i)
  await click(button(1, 'save'))
  assert.match(await txt('.response'), /Confirm/)
  await close()
  await click('#menu')
  await page
    .locator('#import')
    .setInputFiles(fileURLToPath(new URL('../public/scenarios/dust.json', import.meta.url)))
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await click('[data-speed="3"]')
  await page.waitForFunction(() => +document.querySelector('#dayNum').textContent === 9, null, {
    timeout: 35000,
  })
  await page.keyboard.press('Space')
  await page.locator('#start').waitFor()
  await archive(page)
  await page.locator(button('dawn', 'load')).waitFor()
  assert.match(await txt(slot('dawn')), /Cinder Basin · Day 9/i)
  assert.match(await txt(slot(1)), /Blackpine · Day 1/i)
  await shot('saved-colonies')
  const download = page.waitForEvent('download')
  await click(button(2, 'export'))
  const file = await download
  assert.equal(file.suggestedFilename(), 'lastlight-42-day-2.json')
  const { s } = JSON.parse(readFileSync(await file.path(), 'utf8'))
  assert.equal(s[8], 2)
  assert.equal(s[33], 3)
  await close()
  await click('#run')
  await click('#scenario button')
  await page.reload()
  await page.locator('#start').waitFor({ timeout: 20000 })
  assert.equal(await page.locator('#continue').count(), 0)
  await archive(page)
  await click(button('dawn', 'load'))
  assert.equal(+(await txt('#dayNum')), 9)
  assert.match(await txt('#run span'), /Cinder Basin/i)
  assert.equal(await page.locator('#charted').isVisible(), true)
  await archive(page)
  await click(button(1, 'save'))
  const other = await open(url + '#ice')
  await other.waitForFunction(() => +document.querySelector('#dayNum').textContent === 6)
  await archive(other)
  await other.locator(button(1, 'save')).click()
  await other.locator(button(1, 'save')).click()
  await other.waitForFunction(() =>
    document.querySelector('.response')?.textContent.includes('saved in slot 1'),
  )
  await other.close()
  await click(button(1, 'save'))
  await page.waitForFunction(() => document.querySelector('.response')?.textContent.includes('another tab'))
  await page.waitForFunction(() =>
    document.querySelector('[data-slot="1"]')?.textContent.includes('Frostline'),
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('saved-colonies-phone')
  await click(button(1, 'load'))
  assert.equal(+(await txt('#dayNum')), 6)
  assert.match(await txt('#run span'), /Frostline/i)
  await page.close()
  const disabled = await open(url, true)
  await archive(disabled)
  await disabled.waitForFunction(() =>
    document.querySelector('#saved-slots')?.textContent.includes('Export save'),
  )
  await disabled.locator('[data-option="menu"]').click()
  assert.equal(await disabled.locator('[data-option="export"]').isVisible(), true)
  assert.deepEqual(errors, [])
  console.log('Dawn recovery, independent slots, export, conflict handling and unavailable storage verified')
} finally {
  await browser.close()
}
