import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const profile = await mkdtemp(join(tmpdir(), 'lastlight-test-'))
const executablePath = resolve(process.argv[2] || 'desktop/dist/Lastlight-linux-x64/Lastlight')
const app = await electron.launch({
  executablePath,
  args: ['--user-data-dir=' + profile, '--enable-unsafe-swiftshader'],
})
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 180))
  })
  page.setDefaultTimeout(15000)
  await page.locator('#start').waitFor()
  assert.equal(page.url(), 'lastlight://colony/')
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
  await page.keyboard.press('F3')
  await page.waitForFunction(() => document.querySelector('#performance')?.textContent.includes('WASM'))
  const renderer = await page.locator('#performance').innerText()
  if (renderer.includes('WebGL 2')) {
    assert.match(renderer, /Hybrid 3D/)
    await page.locator('#orbit').click()
    await page.locator('[data-view="right"]').click()
    await page.keyboard.press('0')
  }
  console.log('Desktop', renderer)
  await page.locator('#menu').click()
  await page.locator('[data-option="save"]').click()
  const read = () => page.evaluate(() => localStorage.getItem('lastlight:outpost:v2'))
  const original = await read()
  assert.ok(original)
  await page.reload()
  await page.locator('#start').waitFor()
  assert.equal(await read(), original)
  await page.locator('#continue').click()
  await page.keyboard.press('o')
  await page.locator('[data-scenario="eclipse"]').click()
  await page.waitForFunction(() => document.querySelector('#run span')?.textContent === 'Blackout line')
  assert.match(await page.locator('#forecast').innerText(), /22,500/)
  await page.locator('#start').click()
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'NIGHT')
  assert.deepEqual(errors, [])
  console.log('Packaged desktop launch, local save, reload and Eclipse siege passed')
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true })
}
