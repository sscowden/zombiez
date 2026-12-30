// Verify the portable game, including persisted preferences and slot isolation,
// with the network disabled. Only the defeat fixture needs a prepared save.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createGame, stat as R } from '../src/sim.js'
import { serialize } from '../src/saves.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const url = new URL('../Lastlight.html', import.meta.url).href
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true })
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  page.setDefaultTimeout(12000)
  const el = (s) => page.locator(s)
  const click = (s) => el(s).click(),
    key = (k) => page.keyboard.press(k)
  const txt = (s) => el(s).textContent()
  const option = (id) => click('[data-option="' + id + '"]')
  const shot = async (id) => {
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, id + '.png') })
  }
  const save = async () => {
    await click('#menu')
    await option('save')
    return page.evaluate(() => JSON.parse(localStorage.getItem('lastlight:outpost:v2')))
  }
  const ready = async () => el('#start').waitFor({ timeout: 20000 })
  await page.goto(url)
  await ready()
  assert.match(await txt('#forecast'), /39 incoming/)
  await page.waitForFunction(() => /^[1-9]\d* FPS$/.test(document.querySelector('#fps').textContent))
  assert.ok(await el('#fps').isVisible())
  await key('F3')
  assert.match(await txt('#performance'), /FPS · Blood WASM/)
  assert.ok(await el('#fps').isHidden())
  await key('F3')
  await click('#menu')
  assert.match(await txt('.menu'), /Scout/)
  await option('options')
  await page.uncheck('#show-fps')
  await key('Escape')
  assert.ok(await el('#fps').isHidden())
  await click('#run')
  assert.equal(await el('[name="difficulty"]').inputValue(), '0')
  await page.selectOption('[name="difficulty"]', '2')
  await click('#scenario button')
  assert.match(await txt('#forecast'), /78 incoming/)
  await click('#run')
  assert.equal(await el('[name="difficulty"]').inputValue(), '0')
  await key('Escape')
  assert.match(await txt('#forecast'), /78 incoming/)
  await click('#menu')
  await option('confirm')
  await option('new')
  assert.match(await txt('#forecast'), /39 incoming/)

  // Paused hotkeys, direct taps and a held pointer cannot deploy or queue.
  assert.equal(await el('#actions button:disabled').count(), 6)
  for (const k of ['e', 'q', 'g', 'c', 'x', 'v']) {
    await key(k)
    assert.match(await txt('#notice'), /Resume.*support/)
    assert.equal(await el('#actions .active').count(), 0)
  }
  await key('i')
  for (const i of [0, 1, 2]) assert.ok(await el('[data-arm="' + i + '"]').isDisabled())
  await key('Escape')
  await click('#start')
  await key('e')
  await el('#mortar.active').waitFor()
  await page.mouse.move(1080, 400)
  await page.mouse.down()
  await key('Space')
  await page.mouse.up()
  await ready()
  assert.ok(await el('#mortar.active').isHidden())
  const before = await save()
  assert.equal(before.s[R.difficulty], 0)
  assert.equal(before.s[R.paused], 0)
  assert.equal(before.s[23], 0)
  assert.equal(before.s[14], 0)
  assert.equal(before.s[R.shells], 2)
  assert.ok(!before.s.slice(64, 76).some(Boolean))
  await click('#menu')
  await option('debug')
  assert.ok(!(await page.isChecked('#debug-mode')))
  await page.check('#debug-mode')
  await option('mark')
  await shot('debug-checkpoint')
  await key('F8')
  await key('6')
  await page.mouse.click(844, 534)
  const built = await save()
  assert.equal(built.s[0], before.s[0] - 80)
  await click('[data-speed="3"]')
  await click('#skip')
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await key('q')
  await page.mouse.click(1080, 400)
  await key('Space')
  await ready()
  const fired = await save()
  assert.ok(fired.s[14] > 0)
  await key('F8')
  assert.match(await txt('[data-option="wave"]'), /Replay night 1/)
  await shot('debug-wave')
  await option('wave')
  await ready()
  const dusk = await save()
  assert.equal(dusk.s[9], 1)
  assert.equal(dusk.s[14], 0)
  assert.equal(dusk.s[0], built.s[0])
  assert.equal(await txt('#timer'), '00:01')
  assert.equal(await el('#actions button:disabled').count(), 6)
  await key('F8')
  await option('undo')
  const undone = await save()
  assert.deepEqual(undone, fired)
  await key('F8')
  await option('marker')
  assert.deepEqual(await save(), before)

  // A separate last-wave slot survives reload. A scenario cannot replace it.
  await page.reload()
  await ready()
  assert.ok(await el('#fps').isHidden())
  await click('#menu')
  await option('options')
  await page.check('#show-fps')
  await key('Escape')
  assert.ok(await el('#fps').isVisible())
  await key('F8')
  assert.ok(await page.isChecked('#debug-mode'))
  await option('archive')
  const loadWave = '[data-slot="dusk"] [data-archive="load"]'
  await el(loadWave).waitFor()
  assert.match(await txt('[data-slot="dusk"]'), /Last wave .*Debug/)
  assert.match(await txt('[data-slot="dawn"]'), /No checkpoint yet/)
  await shot('debug-archive')
  await click(loadWave)
  const archive = await save()
  assert.equal(archive.s[9], 1)
  assert.equal(archive.s[21], dusk.s[21])
  assert.equal(archive.s[0], built.s[0])
  await key('F8')
  await option('mark')
  await key('Escape')
  await key('o')
  await click('[data-scenario="last-stand"]')
  await page.waitForFunction(() => document.querySelector('#run span').textContent === 'Last stand')
  await key('Space')
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  await key('F8')
  assert.match(await txt('[data-option="wave"]'), /Replay night 10/)
  assert.equal(await el('[data-option="marker"]').count(), 0)
  await option('wave')
  assert.equal(await txt('#timer'), '00:01')
  await click('#menu')
  await option('return')
  await key('F8')
  assert.equal(await el('[data-option="marker"]').count(), 1)
  await option('archive')
  await el(loadWave).waitFor()
  assert.match(await txt('[data-slot="dusk"] strong'), /Day 1$/)
  await key('Escape')

  // Approaching defeat with debug off, opt in from the debrief and retry.
  await key('F8')
  await page.uncheck('#debug-mode')
  await key('Escape')
  const g = await createGame(readFileSync(new URL('../public/lastlight.wasm', import.meta.url)), 93, {
    mode: 1,
    difficulty: 2,
  })
  g.s[9] = 2
  g.s[15] = 14
  g.s[16] = 0
  g.b[3] = 1
  g.call(14, 0, 0)
  g.e[2] = 999
  g.e[3] = 0
  g.e[6] = 1
  await el('#import').setInputFiles({
    name: 'last-bite.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(g)),
  })
  await page.waitForFunction(() => document.querySelector('#forecast').textContent.includes('78 incoming'))
  await click('#start')
  await el('section.end').waitFor()
  await option('debug')
  await page.check('#debug-mode')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await el('section.debug').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
  await shot('debug-mobile')
  await el('[data-option="wave"]').tap()
  assert.equal(await txt('#timer'), '00:01')
  assert.ok(await el('#start').isVisible())
  assert.ok(await el('#fps').isVisible())
  await shot('fps-mobile')
  await click('#start')
  await el('section.end').waitFor()
  assert.match(await txt('section.end'), /Last transmission/)
  assert.deepEqual(errors, [])
  console.log(
    'Scout, live FPS, pause lock, repeatable rewind, undo, campaign archive, scenarios and defeat passed',
  )
} finally {
  await browser.close()
}
