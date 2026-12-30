// Smoke test an offline machine without WebGL, then a GL session through
// a simulated driver reset. Exercise the portable build in both cases.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { checkWalls } from './wall-controls.js'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkEdgeScroll } from './edge-scroll.js'
const executablePath = process.env.CHROME || '/usr/bin/google-chrome'
const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
for (const webgl of process.env.GL_ONLY ? [true] : [false, true]) {
  const browser = await chromium.launch({
    executablePath,
    args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    await page.context().setOffline(true)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message.slice(0, 180))
    })
    page.on('requestfailed', (r) => {
      if (!r.url().startsWith('data:')) errors.push(r.url().slice(0, 130))
    })
    page.setDefaultTimeout(8000)
    const visible = (sel) => page.locator(sel).waitFor({ timeout: 20000 })
    const shot = async (name) => {
      if (!process.env.SHOTS) return
      mkdirSync(process.env.SHOTS, { recursive: true })
      await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
    }
    const key = (k) => page.keyboard.press(k),
      click = (s) => page.locator(s).click()
    const get = (s) => page.locator(s).innerText()
    const play = () => page.waitForFunction(() => document.querySelector('#timer')?.textContent === '01:29')
    await page.goto(url)
    await visible('#start')
    await key('F3')
    await page.waitForFunction(() => document.querySelector('#performance')?.textContent.includes('WASM'))
    assert.match(await get('#performance'), webgl ? /WebGL 2/ : /Canvas 2D/)
    const glOK = async () =>
      assert.equal(
        await page.evaluate(() => document.querySelector('#game').getContext('webgl2').getError()),
        0,
        'WebGL texture uploads and draws must be valid',
      )
    if (webgl) await glOK()
    if (!webgl) {
      await checkEdgeScroll(page)
      await checkWalls(page, shot, 'canvas')
      await shot('fallback')
      assert.ok(
        await page.evaluate(() => {
          const c = document.getElementById('game').getContext('2d')
          return c.getImageData(650, 350, 70, 60).data.some((v, i) => i % 4 === 3 && v > 50)
        }),
        'visible headquarters on a 2D canvas',
      )
      await click('#start')
      await play()
      await click('#skip')
      await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
      await key('e')
      await page.mouse.click(1030, 365)
      assert.ok(await page.locator('#mortar').isDisabled())
      await page.waitForTimeout(1220)
      await shot('fallback-salvo')
      await key('Space')
      await key('Escape')
      await click('[data-option="save"]')
      await page.reload()
      await visible('#continue')
      await click('#continue')
      assert.equal(await get('#clock'), 'NIGHT')
      await page.goto(url + '?swarm=20000')
      await visible('#start')
      await click('#start')
      await page.waitForTimeout(3200)
      console.log('Canvas stress', await get('#performance'))
      await shot('fallback-swarm')
    } else {
      await click('#menu')
      await click('[data-option="options"]')
      assert.ok(
        await page
          .locator('section.options')
          .evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth),
        'settings fit a laptop screen',
      )
      await click('[data-quality="fast"]')
      await click('#gentle')
      assert.ok(await page.locator('#edge-scroll').isChecked())
      assert.equal(await page.locator('#edge-speed').inputValue(), '50')
      await page.locator('#edge-speed').fill('75')
      assert.equal(await get('#edge-speed + output'), '75%')
      await click('#edge-scroll')
      assert.ok(await page.locator('#edge-speed').isDisabled())
      await page.locator('[data-volume="music"]').fill('22')
      await page.locator('[data-volume="effects"]').fill('58')
      await click('#mute-all')
      await shot('preferences')
      assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
      await page.reload()
      await visible('#start')
      assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
      assert.ok(await page.evaluate(() => document.querySelector('#game').width < innerWidth * 0.8))
      await checkEdgeScroll(page, { disabled: true })
      await click('#menu')
      await click('[data-option="options"]')
      assert.ok(!(await page.locator('#edge-scroll').isChecked()))
      assert.equal(await page.locator('#edge-speed').inputValue(), '75')
      assert.equal(await page.locator('[data-volume="music"]').inputValue(), '22')
      assert.equal(await page.locator('[data-volume="effects"]').inputValue(), '58')
      await click('[data-defaults]')
      assert.ok(await page.locator('#edge-scroll').isChecked())
      assert.equal(await page.locator('#edge-speed').inputValue(), '50')
      await click('.options .primary')
      assert.ok(await page.evaluate(() => document.querySelector('#game').width === innerWidth))
      await click('#start')
      await play()
      const available = await page.evaluate(() => {
        window.loss = document.querySelector('#game').getContext('webgl2').getExtension('WEBGL_lose_context')
        if (!window.loss) return false
        window.loss.loseContext()
        return true
      })
      if (available) {
        await visible('section.menu')
        assert.match(await get('.response'), /interrupted/)
        await visible('[data-option="export"]')
        await page.evaluate(() => window.loss.restoreContext())
        await page.waitForFunction(() =>
          document.querySelector('.response')?.textContent.includes('restored'),
        )
        await click('.menu .primary')
        await visible('#start')
        const pause = await get('#timer')
        await page.waitForTimeout(310)
        assert.equal(await get('#timer'), pause)
        await glOK()
        await shot('restored')
        await click('#start')
        await page.waitForFunction((t) => document.querySelector('#timer').textContent !== t, pause)
      } else console.log('Driver interruption test unavailable')
    }
    assert.deepEqual(errors, [])
    console.log(
      webgl ? 'Display and mix preferences verified' : 'Canvas 2D offline save, load and mortar verified',
    )
  } finally {
    await browser.close()
  }
}
