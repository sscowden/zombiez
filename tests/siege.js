import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdtempSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { trial } from '../scripts/trial.js'
import { regionNames } from '../src/sim.js'

// Drive a real, fully funded late colony, including its save file, through
// browser controls. The trial that produces the saves uses player orders only.
const dir = process.env.SHOTS,
  region = Number(process.env.REGION || 0)
const out = process.env.FROM || mkdtempSync(join(tmpdir(), 'lastlight-'))
if (!process.env.FROM) await trial({ out, region, seed: 42 })
if (dir) mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 140))
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 170))
  })
  const key = (k) => page.keyboard.press(k),
    click = (s) => page.locator(s).click(),
    get = (s) => page.locator(s).innerText()
  const shot = async (name) => {
    if (dir) await page.screenshot({ path: join(dir, name + '.png') })
  }
  const load = async (name) => {
    const path = join(out, name + '.json'),
      state = JSON.parse(readFileSync(path, 'utf8'))
    await page.locator('#import').setInputFiles(path)
    await page.waitForFunction(
      ([d, p]) =>
        +document.querySelector('#dayNum').textContent === d &&
        (document.querySelector('#clock').textContent === 'NIGHT') === p,
      [state.s[8], !state.s[9]],
    )
    await page.mouse.move(30, 50)
    await page.waitForTimeout(280)
  }
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  await page.locator('#start').waitFor({ timeout: 19000 })
  await load('dawn10')
  assert.ok((await get('#run')).includes(regionNames[region]))
  await shot('fortress')
  await key('t')
  assert.equal(await page.locator('.project.done').count(), 24)
  await shot('research-done')
  await key('Escape')
  await key('m')
  await click('[data-sell="0"]')
  assert.match(await get('.response'), /Trade complete/)
  await click('[data-buy="0"]')
  assert.match(await get('.response'), /Trade complete/)
  await key('Escape')
  await key('i')
  await click('[data-recipe="0"]')
  assert.match(await get('.response'), /Armory updated/)
  await click('[data-recipe="2"]')
  assert.match(await get('.response'), /Armory updated/)
  await shot('armory-active')
  await key('Escape')
  await key('Escape')
  const download = page.waitForEvent('download')
  await click('[data-option="export"]')
  const backup = await download
  const path = await backup.path()
  const state = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(state.s[8], 10)
  assert.equal(state.s[39], 1)
  assert.equal(state.s[40], 3)
  await key('Escape')
  await load('dusk10')
  await key('F3')
  await click('#minus')
  await click('#minus')
  const top = page.locator('header')
  assert.ok(
    await top.evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
    'resource bar fits on a full stockpile',
  )
  await key('Space')
  for (const [keyName, point] of [
    ['c', [1090, 451]],
    ['x', [760, 303]],
    ['v', [400, 410]],
    ['g', [870, 424]],
  ]) {
    await key(keyName)
    await page.mouse.move(...point)
    await page.waitForTimeout(190)
    await shot('support-' + keyName)
    await page.mouse.click(...point)
  }
  assert.equal(await page.locator('#actions button:disabled').count(), 4)
  await page.waitForTimeout(760)
  await shot('flyover')
  await page.waitForTimeout(850)
  await shot('fire-zone')
  await key('Space')
  await load('siege10')
  await click('#minus')
  await click('#minus')
  await shot('final-night')
  await key('Space')
  await page.waitForTimeout(1800)
  console.log('Siege', await get('#performance'))
  await shot('siege')
  await click('[data-speed="3"]')
  await page.locator('#dialog section.end').waitFor({ timeout: 90000 })
  await shot('ending')
  if (region === 0) assert.match(await get('#dialog'), /held through all 10 nights/)
  console.log('Debrief', (await get('#dialog')).slice(0, 120))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
