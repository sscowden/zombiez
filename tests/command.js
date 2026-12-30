import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { tabs } from '../src/catalog.js'
import { regionNames } from '../src/sim.js'
import { mkdirSync } from 'node:fs'
import { checkSelection } from './selection.js'
import { checkEdgeScroll } from './edge-scroll.js'
const dir = process.env.SHOTS
if (dir) mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
    errors = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 190))
  })
  page.on('requestfailed', (r) => {
    if (!r.url().startsWith('data:')) errors.push(r.url().slice(0, 140))
  })
  const click = (s) => page.locator(s).click(),
    key = (k) => page.keyboard.press(k),
    get = (s) => page.locator(s).innerText()
  const shot = async (name) => {
    if (!dir) return
    if (name !== 'selection') await page.mouse.move(35, 55)
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  await page.locator('#start').waitFor({ timeout: 19000 })
  await checkSelection(page, shot)
  await checkEdgeScroll(page)
  // Build four walls beside the east gate, leaving the squad's route open.
  await key('5')
  await page.mouse.move(822, 552)
  await page.mouse.down()
  await page.mouse.move(720, 614, { steps: 6 })
  await page.mouse.up()
  assert.ok(await page.locator('#marquee').isHidden())
  assert.equal(parseInt(await get('.resource:first-child b')), 338)
  await key('Escape')
  // Watch a stationary box over the previous order's destination as troops arrive.
  await page.mouse.move(926, 553)
  await page.mouse.down()
  await page.mouse.move(986, 604)
  assert.equal(await page.getAttribute('#marquee', 'data-count'), '0')
  await key('Space')
  await page.locator('#marquee[data-count="3"]').waitFor({ timeout: 10000 })
  assert.ok(await page.locator('#context').isHidden())
  await page.mouse.up()
  assert.match(await get('#context'), /3 selected/)
  await page.reload()
  await page.locator('#start').waitFor({ timeout: 19000 })
  // Use actual map clicks to close the starting perimeter while paused.
  // One ranger starts inside and five outside, so the group cannot rally.
  const ground = (x, z) => [
    720 + ((x - z) * Math.SQRT1_2 * 900) / 18.8,
    450 + ((x + z) * Math.SQRT1_2 + 0.37) * (900 / 18.8) * 0.604,
  ]
  await key('5')
  await page.mouse.click(...ground(4, -2))
  assert.match(await get('#notice'), /Troops in the way/i)
  for (const [x, z] of [
    [0, 5],
    [0, -5],
    [5, 0],
    [5, 1],
    [-5, 0],
  ])
    await page.mouse.click(...ground(x, z))
  assert.equal(parseInt(await get('.resource:first-child b')), 335)
  await key('r')
  await page.mouse.click(...ground(3, 0), { button: 'right' })
  assert.match(await get('#notice'), /No route.*gate/i)
  await shot('sealed-perimeter')
  await key('Escape')

  const buttons = new Set()
  for (const [i, [name, items]] of tabs.entries()) {
    await click('[data-tab="' + i + '"]')
    const ids = await page
      .locator('#build [data-kind]')
      .evaluateAll((a) => a.map((n) => Number(n.dataset.kind)))
    assert.deepEqual(ids, items)
    ids.forEach((id) => buttons.add(id))
    if (name === 'Troops') await shot('roster')
  }
  assert.equal(buttons.size, 44)
  for (const [letter, mode, count, selector] of [
    ['t', 'research', 24, '[data-tech]'],
    ['i', 'armory', 6, '[data-arm]'],
    ['m', 'market', 5, '[data-sell]'],
    ['h', 'guide'],
  ]) {
    await key(letter)
    await page.locator('section.' + mode).waitFor()
    if (count) assert.equal(await page.locator(selector).count(), count)
    await shot(mode)
    await key('Escape')
  }
  for (const [region, name] of regionNames.entries()) {
    await click('#run')
    if (!region) await shot('setup')
    await click('input[name="mode"][value="' + (region === 0 ? 3 : 1) + '"]')
    await click('input[name="region"][value="' + region + '"]')
    await page.locator('input[name=seed]').fill('67')
    await click('#scenario button[type=submit]')
    assert.ok((await get('#run')).includes(name))
    if (region === 0) assert.match(await get('#run'), /Eclipse/)
    await shot('region-' + region)
  }
  // The western edge of an abandoned block on Old Quarter, seed 67.
  await key('b')
  await page.mouse.move(381, 338)
  await shot('work-preview')
  await page.mouse.click(381, 338)
  await page.locator('[data-crew="0"]').waitFor()
  assert.match(await get('.resource:first-child b'), /315/)
  await click('[data-crew="0"]')
  assert.match(await get('.resource:first-child b'), /350/)
  await click('#clearland')
  await page.mouse.click(381, 338)
  await key('n')
  await click('[data-speed="3"]')
  await page.waitForFunction(() => document.querySelector('#noise-status').textContent.match(/Noise [1-9]/))
  await shot('noise')
  await page.locator('[data-crew="0"]').waitFor({ state: 'detached', timeout: 9000 })
  await key('Space')
  await key('n')
  await key('r')
  await click('[data-team="1"]')
  await key('Escape')
  await click('[data-team="1"]')
  await shot('group')
  assert.match(await get('#context'), /6 selected/i)
  await key('Escape')
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [850, 630],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await key('t')
    if (width === 390 || width === 1280) await shot('research-' + width)
    await key('Escape')
    await shot('hud-' + width)
    const overflow = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'header, #stock, #actions, #tabs, #build, #groups, #transport, #links, #commands, #mini',
        ),
      ]
        .filter((n) => {
          const r = n.getBoundingClientRect()
          return (
            r.x < -0.5 ||
            r.right > innerWidth + 0.5 ||
            r.y < -0.5 ||
            r.bottom > innerHeight + 0.5 ||
            (n.id !== 'mini' && n.scrollWidth > n.clientWidth + 1)
          )
        })
        .map((n) => n.id || n.tagName),
    )
    assert.deepEqual(overflow, [], 'HUD overflow at ' + width + 'px · ' + overflow)
  }
  assert.deepEqual(errors, [])
  console.log('Squad selection, camera, wall drawing and command screens verified')
} finally {
  await browser.close()
}
