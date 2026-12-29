import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { trial } from '../scripts/trial.js'
const out = process.env.RESCUE_SAVE || mkdtempSync(join(tmpdir(), 'lastlight-'))
if (!process.env.RESCUE_SAVE) await trial({ days: 1, out })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 130)))
  page.setDefaultTimeout(13000)
  await page.addInitScript(() => {
    const play = AudioBufferSourceNode.prototype.start
    window.radio = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.round(this.buffer?.duration) === 30) window.radio.push(args[1])
      return play.apply(this, args)
    }
  })
  const get = (sel) => page.locator(sel).innerText()
  const click = (sel) => page.locator(sel).click()
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  await page.locator('#start').waitFor({ timeout: 18000 })
  await page.locator('#import').setInputFiles(join(out, 'dawn2.json'))
  await page.locator('#distress').waitFor()
  assert.match(await get('#locate'), /Distress call/i)
  await page.keyboard.press('f')
  await click('#assign')
  assert.match(await get('#assign'), /Send 6/i)
  await click('#assign')
  await page.mouse.move(44, 55)
  await shot('distress')
  await click('[data-speed="3"]')
  await page.waitForFunction(() => document.querySelector('#assign').textContent.includes('Guide home'))
  await page.keyboard.press('Space')
  await shot('rendezvous')
  await click('#menu')
  await click('[data-option="save"]')
  await page.reload()
  await click('#continue')
  await click('#locate')
  assert.match(await get('#assign'), /Guide home/i)
  await click('#assign')
  assert.match(await get('#context'), /6 selected/)
  await shot('return')
  await click('[data-speed="3"]')
  await page.locator('#distress').waitFor({ state: 'hidden' })
  await page.keyboard.press('Home')
  await page.waitForFunction(() =>
    document.querySelector('#radio-call span').textContent.includes('Good work'),
  )
  assert.ok(await page.evaluate(() => radio.includes(20.25)))
  const overlaps = async (a, b) => {
    const [r, t] = await Promise.all([a, b].map((id) => page.locator(id).boundingBox()))
    return Boolean(
      r && t && r.y < t.y + t.height && r.y + r.height > t.y && r.x < t.x + t.width && r.x + r.width > t.x,
    )
  }
  assert.equal(await overlaps('#radio-call', '#skip'), false)
  assert.equal(await overlaps('#radio-call', '#notice'), false)
  await shot('rescued')
  await click('#forecast')
  assert.match(await get('#dialog'), /2 people escorted home/i)
  await page.keyboard.press('Escape')
  await click('#menu')
  await click('[data-option="options"]')
  await page.locator('[data-volume="voice"]').fill('0')
  await click('.options .primary')
  await page.waitForFunction(() => document.querySelector('#radio-call').hidden)
  await click('#skip')
  await page.waitForFunction(() =>
    document.querySelector('#radio-call span').textContent.toLowerCase().includes('south'),
  )
  await shot('callout')
  assert.deepEqual(await page.evaluate(() => radio), [20.25])
  assert.deepEqual(errors, [])
  console.log('Field rescue, paused transfer, homecoming and radio captions verified')
} finally {
  await browser.close()
}
