import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { entries } from '../src/records.js'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  const root = page.locator('#library')
  const click = (s) => page.locator(s).click()
  const inspect = (id) => click('[data-entry="' + id + '"]')
  const key = (k) => page.keyboard.press(k)
  const get = (s) => page.locator(s).innerText()
  const search = (text) => page.locator('#find-item').fill(text)
  const capture = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.mouse.move(30, 30)
    await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
  }
  page.setDefaultTimeout(5500)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 150))
  })
  await page.context().setOffline(true)
  await page.goto(new URL('../Lastlight.html', import.meta.url).href)
  await page.locator('#start').waitFor({ timeout: 19000 })
  await click('[data-tab="5"]')
  await click('[data-kind="23"]')
  assert.match(await get('#entry h3'), /Siege mortar/)
  await key('Escape')
  await key('k')
  await root.waitFor()
  assert.equal(await root.locator('[data-entry]').count(), entries.length)
  assert.match(await get('#entry'), /Watchtower/)
  await capture('catalog')
  await click('[data-level="3"]')
  assert.match(await get('#entry'), /1320/)
  assert.match(await get('#entry'), /5.4 tiles/)
  await capture('watch-3')
  await search('Siege mortar')
  await inspect('b23')
  assert.match(await get('#entry'), /Ballistics/)
  await capture('siege-mortar')
  await click('[data-ref="r15"]')
  assert.match(await get('#entry h3'), /Ballistics/)
  await search('zzz')
  assert.match(await get('#entry'), /No matches/)
  await search('')
  await click('[data-category="Infected"]')
  await inspect('e1')
  await capture('threat')
  await click('[data-ref="b30"]')
  assert.match(await get('#entry h3'), /Sharpshooter/)
  await inspect('a5')
  await capture('firebreak')
  await inspect('s26')
  assert.match(await get('#entry'), /Storage/i)
  await inspect('r1')
  await click('#entry [data-place="11"]')
  assert.match(await get('#context'), /Signal lab/)
  await page.mouse.click(793, 381)
  await key('k')
  await inspect('r1')
  await click('[data-learn="1"]')
  assert.match(await get('section.catalog .response'), /queued/)
  await key('Escape')
  await click('#catalog')
  await inspect('b7')
  await click('#entry [data-place="7"]')
  assert.match(await get('#context'), /Ranger/)
  await key('Escape')
  await key('h')
  await click('[data-option="catalog"]')
  await inspect('a0')
  assert.ok(await page.locator('#entry [data-arm="0"]').isDisabled())
  assert.match(await get('#entry [data-arm="0"]'), /Resume to fire/)
  await key('Escape')
  await key('Space')
  await key('k')
  await inspect('a0')
  await click('#entry [data-arm="0"]')
  assert.match(await get('#context'), /Mortar/)
  await key('Escape')
  await key('k')
  const checked = await page.evaluate(() => {
    const fails = []
    for (const b of document.querySelectorAll('[data-entry]')) {
      b.click()
      const title = document.querySelector('#entry h3')?.textContent
      const text = document.querySelector('#entry')?.textContent
      if (!title || !b.textContent.startsWith(title) || !text || /undefined|NaN/i.test(text))
        fails.push(b.dataset.entry)
    }
    return fails
  })
  assert.deepEqual(checked, [])
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await key('Escape')
    await key('k')
    await root.waitFor()
    await capture('catalog-' + width)
    assert.ok(await root.evaluate((n) => n.scrollWidth <= n.clientWidth + 1), 'catalog fits at ' + width)
  }
  assert.deepEqual(errors, [])
  console.log('Field catalog, unlocks, support and all ' + entries.length + ' entries verified')
} finally {
  await browser.close()
}
