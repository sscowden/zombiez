import assert from 'node:assert/strict'

// Read the camera outline that the player actually sees. No production
// debug hooks, and the same check works for WebGL and illustrated mode.
export async function checkEdgeScroll(page, { disabled = false } = {}) {
  const { width, height } = page.viewportSize()
  const middle = [width / 2, height / 2]
  const { mouse, keyboard } = page
  await page.evaluate(() => {
    const ctx = document.querySelector('#radar').getContext('2d')
    const stroke = ctx.strokeRect
    window.cameraDraws = 0
    ctx.strokeRect = function (...args) {
      const { e, f } = this.getTransform()
      window.cameraCenter = [e - this.canvas.width / 2, f - this.canvas.height / 2]
      window.cameraDraws++
      stroke.apply(this, args)
    }
  })
  async function position(draws = 1) {
    const count = await page.evaluate(() => window.cameraDraws)
    await page.waitForFunction((n) => window.cameraDraws >= n, count + draws)
    return page.evaluate(() => window.cameraCenter)
  }
  const home = [0, 0]
  const right = [width - 2, height / 2]
  await mouse.move(...middle)
  await keyboard.press('Home')
  assert.deepEqual(await position(), home)
  if (disabled) {
    await mouse.move(...right)
    assert.deepEqual(await position(4), home, 'disabled scrolling after reload')
    await mouse.move(...middle)
    return
  }
  await keyboard.press('r')
  for (const [x, y, dx, dy] of [
    [...right, 1, 0],
    [1, height / 2, -1, 0],
    [width / 2, 1, 0, -1], // above the resource buttons
    [width / 2, height - 2, 0, 1],
    [width - 2, 1, 1, -1],
  ]) {
    await mouse.move(x, y)
    const [u, v] = await position(3)
    assert.deepEqual([Math.sign(u), Math.sign(v)], [dx, dy], `edge at ${x}, ${y}`)
    await mouse.move(...middle)
    const settled = await position()
    assert.deepEqual(await position(2), settled, 'moving inward stops panning')
    await keyboard.press('Home')
    assert.deepEqual(await position(), home)
  }
  assert.match(await page.locator('#context').innerText(), /6 selected/i)
  await keyboard.press('Escape')
  await mouse.down()
  await mouse.move(...right)
  assert.ok(await page.locator('#marquee').isVisible())
  assert.deepEqual(await position(3), home, 'box selection must not drift')
  await keyboard.press('Escape')
  await mouse.up()
  assert.deepEqual(await position(3), home, 'releasing a drag must not start a pan')
  await mouse.move(...middle)
  await keyboard.press('h')
  await mouse.move(...right)
  assert.deepEqual(await position(3), home, 'menu blocks scrolling')
  await keyboard.press('Escape')
  assert.deepEqual(await position(3), home, 'closing a menu requires fresh mouse movement')
  await mouse.move(...middle)
  await mouse.move(...right)
  assert.ok((await position(3))[0] > 0)
  await keyboard.press('Home')
  assert.deepEqual(await position(3), home, 'Home cancels an active pan')
  for (const event of ['blur', 'pointerout', 'pointercancel', 'touch', 'pen']) {
    // Cancel a pending pan in the same turn, before a frame can advance.
    await page.evaluate((event) => {
      const canvas = document.querySelector('#game')
      const emit = (type, pointerType = 'mouse') =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerType,
            clientX: 1,
            clientY: innerHeight / 2,
          }),
        )
      emit('pointermove')
      if (event === 'blur') window.dispatchEvent(new Event('blur'))
      else if (event === 'pen' || event === 'touch') emit('pointermove', event)
      else emit(event)
    }, event)
    assert.deepEqual(await position(3), home, event + ' must disarm edge scrolling')
  }
  await mouse.move(...middle)
}
