import assert from 'node:assert/strict'

// Start with the standard camera and the game paused. A 2x2 loop outside
// the east wall puts a gate on the near bend, with another wall behind it.
export async function checkWalls(page, shot, backend) {
  const { width, height } = page.viewportSize()
  const scale = height / 18.8
  const at = (x, z, h = 0) => [
    width / 2 + (x - z) * Math.SQRT1_2 * scale,
    height / 2 + ((x + z) * Math.SQRT1_2 + 0.37) * 0.604 * scale - h * scale * Math.sqrt(1 - 0.604 ** 2),
  ]
  const gold = async () => parseInt(await page.locator('.resource:first-child b').innerText())
  const settled = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  const start = await gold()
  await page.locator('[data-tab="4"]').click()
  await page.locator('[data-kind="5"]').click()
  await page.mouse.move(...at(6, 1))
  await page.mouse.down()
  await page.mouse.move(...at(6, 0), { steps: 3 })
  await page.mouse.move(...at(7, 0), { steps: 3 })
  await page.mouse.up()
  assert.equal(await gold(), start - 9)
  await page.locator('[data-kind="17"]').click()
  await page.mouse.move(...at(7, 1))
  await settled()
  await shot('join-preview-' + backend)
  assert.equal(await gold(), start - 9)
  await page.mouse.click(...at(7, 1))
  await page.keyboard.press('Escape')
  await settled()
  assert.equal(await gold(), start - 21)
  await shot('join-built-' + backend)
  // Hit the face of the diagonal shutter above the rear wall's ground tile.
  await page.mouse.click(...at(7 - 0.21, 1 - 0.21, 0.45))
  assert.match(await page.locator('#context').innerText(), /Gate · Lv 1/)
  await page.locator('#context [data-action="11"]').click()
  await settled()
  await shot('join-salvaged-' + backend)
  await page.mouse.click(...at(7, 0, 0.3))
  assert.match(await page.locator('#context').innerText(), /Wall · Lv 1/)
  await page.locator('#context [data-close]').click()
  // The short corner under a watchtower is part of that one building.
  await page.mouse.click(...at(-5, 5, 0.25))
  assert.match(await page.locator('#context').innerText(), /Watchtower · Lv 1/)
  await page.locator('#context [data-close]').click()
  await page.locator('[data-tab="0"]').click()
  console.log('Wall drag, corner preview, gate picking and salvage verified in ' + backend)
}
