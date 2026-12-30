import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  // Tap the output without changing playback. Verify that the portable build
  // actually decodes, starts and mutes its embedded tracks in Chrome.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect,
      start = AudioBufferSourceNode.prototype.start
    window.clips = []
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        window.peak = () => {
          const samples = new Float32Array(meter.fftSize)
          meter.getFloatTimeDomainData(samples)
          return Math.max(...samples.map(Math.abs))
        }
      }
      return connect.call(this, target, ...rest)
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.numberOfChannels === 2) window.clips.push(Math.round(this.buffer.duration * 10))
      return start.apply(this, args)
    }
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  const url = new URL('../Lastlight.html', import.meta.url).href
  const click = (selector) => page.locator(selector).click({ timeout: 4000 })
  const press = (key) => page.keyboard.press(key)
  const text = (selector) => page.locator(selector).innerText({ timeout: 3500 })
  async function open(suffix = '') {
    await page.goto(url + suffix)
    await page.locator('#start').waitFor({ timeout: 10000 })
    await page.waitForTimeout(600)
  }
  await open()
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/outpost.png' })
  assert.match(await text('.resource:first-child b'), /350/)
  await press('6')
  await page.mouse.click(844, 534) // empty tile inside the southern gap
  await page.waitForTimeout(220)
  assert.match(await text('.resource:first-child b'), /270/)
  await page.mouse.click(844, 492)
  assert.match(await text('#context'), /Watchtower/)
  await click('[data-action="9"]')
  assert.match(await text('#context'), /Lv 2/)
  await page.selectOption('#priority', '2')
  assert.equal(await page.inputValue('#priority'), '2')
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/targeting.png' })
  await click('#context [data-open="catalog"]')
  assert.match(await text('#entry h3'), /Watchtower/)
  assert.equal(await page.locator('[data-level="2"]').getAttribute('aria-pressed'), 'true')
  await press('Escape')
  await click('[data-action="11"]')
  await press('r')
  await press('p')
  assert.match(await text('#context'), /Choose patrol endpoint/i)
  await page.mouse.click(820, 544)
  assert.match(await text('#context'), /on patrol/)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/patrol.png' })
  await click('[data-order="43"]')
  assert.doesNotMatch(await text('#context'), /on patrol/)
  await press('Shift+a')
  assert.match(await text('#context'), /Advance and fire/i)
  await page.mouse.click(820, 544)
  assert.match(await text('#context'), /advancing/i)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/attack-move.png' })
  await click('[data-order="44"]')
  assert.doesNotMatch(await text('#context'), /advancing/i)
  await click('[data-order="44"]')
  await page.mouse.click(820, 544, { button: 'right' })
  assert.match(await text('#context'), /6 selected/)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/formation.png' })
  await press('Escape')
  assert.equal(await page.locator('#context').isVisible(), false)
  await page.waitForFunction(
    () =>
      clips.includes(225) &&
      clips.includes(155) &&
      clips.includes(280) &&
      clips.includes(220) &&
      peak() > 0.0001,
    null,
    {
      timeout: 4000,
    },
  )
  await click('#sound')
  await page.waitForTimeout(270)
  assert.ok(await page.evaluate(() => peak() < 0.00001))
  await click('#sound')
  await page.waitForFunction(() => peak() > 0.0001, null, { timeout: 2000 })
  await click('#start')
  await click('[data-speed="3"]')
  await click('#skip')
  await page.waitForTimeout(2800)
  assert.match(await text('#clock'), /NIGHT/)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/night.png' })
  await press('Space')
  await press('q')
  assert.equal(await text('#strike em'), '')
  assert.match(await text('#notice'), /Resume.*support/i)
  await click('[data-speed="1"]')
  await press('q')
  await page.mouse.click(1240, 434)
  assert.match(await text('#strike em'), /^3[45]s$/)
  assert.equal(await page.locator('#strike').isDisabled(), true)
  await press('e')
  await page.mouse.move(1190, 490)
  assert.match(await text('#context'), /Mortar/)
  await page.waitForFunction(() =>
    document.querySelector('#target-count')?.textContent.includes('visible in area now'),
  )
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/mortar-plan.png' })
  await page.mouse.click(1190, 490)
  assert.equal(await page.locator('#mortar').isDisabled(), true)
  assert.equal(await text('#mortar em'), '20s')
  await page.waitForTimeout(470)
  await press('Space')
  assert.ok(await page.evaluate(() => clips.includes(10)), 'generated mortar launch')
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/flight.png' })
  await click('#menu')
  await click('[data-option="save"]')
  const saved = await text('#timer')
  await page.reload()
  await click('#continue')
  assert.equal(await text('#timer'), saved)
  assert.equal(await page.locator('#mortar').isDisabled(), true)
  await press('Space')
  await page.waitForTimeout(890)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/impact.png' })
  await page.waitForTimeout(950)
  await press('Space')
  assert.ok(parseInt(await text('#mortar em')) < 20)
  assert.equal(
    await page.evaluate(() => clips.filter((n) => n === 24).length),
    3,
    'generated impacts after reload',
  )
  await click('#guide')
  await press('Escape')
  await click('#menu')
  await click('[data-option="confirm"]')
  await click('[data-option="new"]')
  assert.equal(await text('#timer'), '01:30')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(450)
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/narrow.png' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open('?swarm=20000')
  assert.match(await text('#performance'), /20,000/)
  await click('#start')
  await page.waitForTimeout(3200)
  console.log('Chrome sample', await text('#performance'))
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/swarm.png' })
  assert.deepEqual(errors, [])
  console.log('Portable browser smoke test passed')
} finally {
  await browser.close()
}
