// Reach the last morning, buy all nine troops and take the squad into
// the field. Import the campaign snapshot without rewriting any counters.
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { trial } from '../scripts/trial.js'
import { createGame } from '../src/sim.js'
import { serialize, restore } from '../src/saves.js'

const url = process.env.PORTABLE
  ? pathToFileURL(resolve(process.env.PORTABLE)).href
  : new URL('../Lastlight.html', import.meta.url).href
const wasm = readFileSync(new URL('../public/lastlight.wasm', import.meta.url))
let dawn
await trial({
  days: 9,
  region: 0,
  seed: 42,
  onSnapshot(tag, g) {
    if (tag === 'dawn10') dawn = serialize(g)
  },
})
const g = await createGame(wasm)
restore(g, dawn)
const count = g.s[18]
const site = g.owner.findIndex((_, p) => !g.call(-43, (p % 59) - 29, Math.floor(p / 59) - 29))
assert.ok(site >= 0)
assert.equal(g.call(143, (site % 59) - 29, Math.floor(site / 59) - 29), 0)
const units = [
  [30, 6, 7],
  [35, 6, 9],
  [31, 8, 6],
  [32, 8, 8],
  [34, 8, 10],
  [7, 10, 4],
  [33, 10, 6],
  [36, 10, 8],
  [44, 9, 7],
]
for (const [kind, x, z] of units) {
  assert.equal(g.call(100 + kind, x, z), 0, kind + ' at ' + x + ',' + z)
  // Issue a separate destination for each soldier to keep a staggered line.
  assert.equal(g.call(40, g.s[18] - 1), 0)
  assert.equal(g.call(44, 1), 0)
  assert.equal(g.call(17, Math.max(5, x - 3), z + 3), 0)
}
for (let i = 0; i < units.length; i++) assert.equal(g.call(40, count + i, +!!i), 0)
assert.equal(g.call(41, 2), 0)
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.setDefaultTimeout(15000)
  const click = (s) => page.locator(s).click(),
    txt = (s) => page.locator(s).innerText(),
    key = (k) => page.keyboard.press(k)
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.mouse.move(30, 50)
    await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  await page.goto(url)
  await click('#menu')
  await page
    .locator('#import')
    .setInputFiles({ name: 'field.json', mimeType: 'application/json', buffer: Buffer.from(serialize(g)) })
  await page.locator('[data-role="36"]').waitFor()
  assert.equal(await page.locator('[data-role]').count(), 9)
  await key('l')
  await page.mouse.move(720, 450)
  await page.mouse.wheel(0, -960)
  await page.waitForTimeout(760)
  await shot('company')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('company-portrait')
  assert.ok(
    await page.locator('[data-role]').evaluateAll((rows) =>
      rows.every((n) => {
        const r = n.getBoundingClientRect()
        return r.left >= 0 && r.right <= innerWidth && r.top > 0 && r.bottom < innerHeight
      }),
    ),
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('[data-role="32"]').click({ modifiers: ['Shift'] })
  assert.match(await txt('#context'), /8 selected/)
  await click('[data-role="7"]')
  assert.match(await txt('#context'), /1 selected/)
  assert.equal(await page.locator('.role').getAttribute('data-hp'), '75')
  await click('.role')
  assert.match(await txt('#entry h3'), /Ranger/i)
  await key('Escape')
  await key('Alt+2')
  assert.match(await txt('#context'), /9 selected/)
  await click('[data-find]')
  await click('#start')
  await page.waitForTimeout(540)
  await shot('marching')
  await key('Escape')
  await shot('specialists')
  await key('Space')
  await page.locator('#start').waitFor()
  await key('Alt+2')
  await key('Shift+a')
  await page.mouse.click(960, 510)
  assert.match(await txt('#context'), /9 advancing/)
  await shot('advance')
  await key('Escape')
  await key('Space')
  await page.locator('#skip').click()
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await page.waitForTimeout(1050)
  await shot('intercept')
  await page.waitForTimeout(1860)
  await shot('roadblock')
  assert.equal(await page.evaluate(() => document.querySelector('#game').getContext('webgl2').getError()), 0)
  assert.deepEqual(errors, [])
  console.log('All roles deployed. Portrait filtering, camera, advance and vehicle fire passed')
} finally {
  await browser.close()
}
