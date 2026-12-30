// Additional release smoke tests for the portable build. No local servers,
// HTTP resources, shared storage or existing browser profiles.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { firefox, webkit } from 'playwright-core'
import { entries } from '../src/records.js'
import { checkSelection } from './selection.js'
import { checkEdgeScroll } from './edge-scroll.js'
import { checkWalls } from './wall-controls.js'
const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
async function run(engine) {
  const name = engine.name()
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    page.setDefaultTimeout(25000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('Unexpected network request ' + r.url().slice(0, 140))
    })
    await page.context().setOffline(true)
    const key = (k) => page.keyboard.press(k),
      click = (s) => page.locator(s).click(),
      txt = (s) => page.locator(s).innerText()
    const capture = async (label) => {
      if (!process.env.SHOTS) return
      mkdirSync(process.env.SHOTS, { recursive: true })
      if (label !== 'selection' && !label.startsWith('join-')) await page.mouse.move(40, 32)
      await page.screenshot({ path: join(process.env.SHOTS, name + '-' + label + '.png') })
    }
    try {
      await page.goto(url)
      await page.locator('#start').waitFor()
      await checkSelection(page, capture)
      await checkEdgeScroll(page)
      await key('F3')
      await page.waitForFunction(() => document.querySelector('#performance')?.textContent.includes('WASM'))
      const info = await txt('#performance')
      assert.match(info, /WebGL 2 · Hybrid 3D|Canvas 2D/)
      await capture('day')
      await key('u')
      assert.match(await txt('#next-gap'), /8 exposed/i)
      await key('u')
      await checkWalls(page, capture, name)
      await key('k')
      assert.equal(await page.locator('#library [data-entry]').count(), entries.length)
      await page.locator('#find-item').fill('mortar')
      await click('[data-entry="b23"]')
      assert.match(await txt('#entry'), /Siege mortar/i)
      await key('Escape')
      await click('#start')
      await page.waitForFunction(() => document.querySelector('#timer')?.textContent !== '01:30')
      await key('Space')
      await page.locator('#start').waitFor()
      await key('o')
      await click('[data-scenario="last-stand"]')
      await page.waitForFunction(() => +document.querySelector('#dayNum')?.textContent === 10)
      await click('#start')
      await page.waitForFunction(() => document.querySelector('#clock')?.textContent === 'NIGHT')
      await key('Space')
      await page.locator('#start').waitFor()
      const total = +(await txt('#timer')).replace(/[^0-9]/g, '')
      assert.ok(total > 18000, 'large live assault')
      await key('e')
      assert.equal(await txt('#mortar em'), '')
      assert.ok(await page.locator('#mortar').isDisabled())
      await key('Space')
      await key('e')
      await page.mouse.move(815, 354)
      await capture('siege')
      await page.mouse.click(815, 354)
      assert.ok(await page.locator('#mortar').isDisabled(), 'the mortar order should be accepted')
      assert.equal(await txt('#mortar em'), '20s')
      await page.waitForFunction(
        (n) => +document.querySelector('#timer').textContent.replace(/[^0-9]/g, '') < n - 100,
        total,
      )
      await key('Space')
      await capture('salvo')
      assert.deepEqual(errors, [])
      console.log(
        name,
        browser.version(),
        info.match(/WebGL 2 · Hybrid 3D|Canvas 2D/)[0],
        '· edge scrolling, squad controls, catalog, day clock, defenses, mortar and final siege verified',
      )
    } catch (e) {
      console.error(name, errors, (await page.locator('#boot').allTextContents()).join(' ').slice(0, 170))
      await capture('failure').catch(() => {})
      throw e
    }
  } finally {
    await browser.close()
  }
}
for (const engine of [firefox, webkit]) {
  try {
    await run(engine)
  } catch (e) {
    console.error(engine.name(), e.message.slice(0, 360))
    process.exitCode = 1
  }
}
