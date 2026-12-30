// Use the starting camera and real map input in all three browser engines.
// Pausing keeps the rangers still so a stray pan or move order is observable.
import assert from 'node:assert/strict'
import { tile } from '../src/sim.js'

export async function checkSelection(page, shot) {
  const { width, height } = page.viewportSize()
  const at = (x, y) => [width / 2 + ((x - 720) * height) / 900, (y * height) / 900]
  const mouse = page.mouse,
    keyboard = page.keyboard,
    box = page.locator('#marquee')
  const selected = async (n) => {
    assert.deepEqual(
      await page.locator('#context [data-find] strong').allTextContents(),
      n ? [n + ' selected'] : [],
    )
  }
  async function draw(from, to, preview, cancel = false) {
    const shift = preview.startsWith('+')
    if (shift) await keyboard.down('Shift')
    await mouse.move(...at(...from))
    await mouse.down()
    await mouse.move(...at(...to), { steps: 3 })
    assert.ok(await box.isVisible())
    assert.equal(await box.getAttribute('data-count'), preview)
    if (preview === '3') await shot('selection')
    if (cancel) await keyboard.press('Escape')
    await mouse.up()
    if (shift) await keyboard.up('Shift')
    assert.ok(await box.isHidden())
  }
  await draw([863, 435], [1080, 578], '3')
  await selected(3)
  assert.match(await page.locator('#context').textContent(), /Right-click/)
  await keyboard.press('Control+1')
  // A reverse drag overlaps the same three rangers and adds just one.
  await draw([1080, 578], [850, 260], '+1')
  await selected(4)
  await draw([850, 260], [1080, 578], '+0')
  await selected(4)
  await draw([475, 282], [556, 352], '1', true)
  await selected(4)
  assert.ok(await page.locator('#dialog').isHidden())
  await draw([556, 352], [475, 282], '1')
  await selected(1)
  await keyboard.down('Shift')
  await mouse.click(...at(923, 482))
  await selected(2)
  await mouse.click(...at(517, 318))
  await selected(1)
  await keyboard.up('Shift')
  await draw([1080, 568], [1140, 601], '0')
  await selected(0)
  await mouse.click(...at(923, 482))
  await selected(1)
  await keyboard.press('r')
  await selected(6)
  await keyboard.press('r')
  await selected(0)
  await keyboard.press('Alt+1')
  await selected(3)
  await mouse.click(...at(957, 604), { button: 'right' })
  await selected(3)
  await mouse.click(...at(517, 318))
  await selected(1)
  await mouse.click(...at(991, 624))
  await selected(0)
  // A plain click must never reroute either the marching squad or its replacement.
  await page.locator('#menu').click()
  await page.locator('[data-option="save"]').click()
  const goals = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lastlight:outpost:v2')).roster.filter((_, i) => i % 5 === 3),
  )
  const destination = tile(7, 0) + 1
  assert.deepEqual(goals, [destination, destination, destination, 0, 0, 0])
  // Middle-drag pans without selecting or sending a squad. Pick at the new location.
  await mouse.move(...at(750, 440))
  await mouse.down({ button: 'middle' })
  await mouse.move(...at(625, 363), { steps: 3 })
  assert.ok(await box.isHidden())
  await mouse.up({ button: 'middle' })
  await mouse.click(...at(923 - 125, 482 - 77))
  await selected(1)
  await keyboard.press('Escape')
  await keyboard.press('Home')
  await keyboard.press('h')
  const guide = await page.locator('section.guide').textContent()
  for (const term of [
    'Left-drag',
    'Shift-drag',
    'Right-click',
    'screen edge',
    'middle mouse',
    'touchscreens',
  ])
    assert.ok(guide.includes(term), term)
  await keyboard.press('Escape')
}
