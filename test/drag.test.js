// Dragging a control inside a story card must move the control, not the card. Then the lasso and the Map.
import test from 'node:test'
import assert from 'node:assert/strict'
import { serve, open } from './site.js'

for (const touch of [false, true]) test(`dragging with ${touch ? 'touch' : 'a mouse'}`, { timeout: 60000 }, async t => {
  const { url, close } = await serve(), browser = await open()
  t.after(async () => { await browser.close(); close() })
  const context = await browser.newContext({ viewport: touch ? { width: 390, height: 780 } : { width: 1280, height: 800 }, hasTouch: touch })
  const page = await context.newPage(), cdp = await context.newCDPSession(page)
  const left = () => page.evaluate(() => document.querySelector('.st-v')?.scrollLeft)
  const send = (type, x, y) => touch
    ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : type === 'move' ? page.mouse.move(x, y) : type === 'down' ? page.mouse.move(x, y).then(() => page.mouse.down()) : page.mouse.up()
  // Returns how far the cards strayed at any moment of the drag.
  const drag = async (selector, dx, dy) => {
    const at = page.locator(selector).first()
    await at.scrollIntoViewIfNeeded()
    const q = await at.boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2, from = await left()
    let stray = 0
    await send('down', x, y)
    for (let i = 1; i <= 12; i++) { await send('move', x + dx * i / 12, y + dy * i / 12); await page.waitForTimeout(16); stray = Math.max(stray, Math.abs(await left() - from)) }
    await send('up', x + dx, y + dy)
    return stray || 0
  }
  // Opens a card and waits until the cards have come to rest on it.
  const card = async name => {
    await page.getByRole('tab', { name }).click()
    await page.waitForFunction(n => {
      const x = document.querySelector(`.card[aria-label="${n}"]`).getBoundingClientRect().left, w = window
      if (Math.abs(x) >= 1 || x !== w.restX) { w.restX = x; w.restAt = performance.now() }
      return performance.now() - w.restAt > 300
    }, name, { timeout: 8000 })
  }
  await page.goto(url + '#story')

  await card('Guess your buses')
  const guess = () => page.locator('.guess-n').innerText().then(Number), first = await guess()
  assert.equal(await drag('.guess-form .sl-h', 110, 0), 0, 'the card stays put while the slider moves')
  const dragged = await guess()
  assert.ok(dragged > first + 10, 'the slider followed the drag')
  assert.equal(await drag('.guess-form .sl-t', -60, 5), 0, 'the same from the track')
  await page.locator('.guess-form [role=slider], .guess-form input').first().focus()
  const before = await guess(), spot = await left()
  await page.keyboard.press('ArrowRight')
  assert.equal(await guess(), before + 1, 'arrow keys move the slider')
  assert.equal(await left(), spot, 'and not the card')

  await card('The wire')
  assert.equal(await drag('.pluck', 90, 60), 0, 'the card stays put while the wire is pulled')
  await card('Your ring')
  assert.equal(await drag('.pass-card .seg', -90, 0), 0, 'the card stays put on the color picker')

  await card('Skyline')
  assert.ok(await drag('.sky-card h1', touch ? -260 : -800, 0) > 100, 'swiping the card itself still works')
  await page.waitForFunction(() => document.querySelector('.card[data-on]').getAttribute('aria-label') === 'The wire')

  await page.goto(url + '#taps')
  await page.waitForTimeout(900)
  await page.locator('.board').scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('.board').scrollIntoView({ block: 'center' }))
  const scroll = () => page.evaluate(() => [scrollX, scrollY]), still = await scroll()
  await drag('.board', 120, 120)
  assert.deepEqual(await scroll(), still, 'the page stays put during a lasso')
  assert.equal(await page.locator('.facts dt').first().innerText(), 'Picked')

  await page.getByRole('radio', { name: 'Map', exact: true }).click()
  const stop = page.locator('.map-stops .stop:not([hidden])'), mid = i => stop.nth(i).boundingBox().then(b => [b.x + b.width / 2, b.y + b.height / 2])
  await stop.first().waitFor()
  await page.evaluate(() => document.querySelector('.map-frame').scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(500)
  const at = await mid(0), rest = await scroll()
  await drag('.map-frame canvas', 40, 40)
  await page.waitForTimeout(600)
  const now = await mid(0)
  assert.ok(Math.abs(now[0] - at[0] - 40) < 4 && Math.abs(now[1] - at[1] - 40) < 4, `the map follows the drag: ${at} to ${now}`)
  assert.deepEqual(await scroll(), rest, 'and the page stays put')
  // A dragged stop moves the map; a pressed one is picked.
  const other = page.locator('.map-stops .stop[data-stop^="California Ave"]'), name = () => page.locator('.side h2').innerText()
  const was = await name()
  await drag('.map-stops .stop[data-stop^="California Ave"]', 50, -30)
  assert.equal(await name(), was, 'dragging a stop picks nothing')
  await page.waitForTimeout(600)
  const [x, y] = await other.boundingBox().then(b => [b.x + b.width / 2, b.y + b.height / 2])
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y)
  assert.match(await name(), /California Ave/)
  await other.focus()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.evaluate(() => document.activeElement.className), /stop/)
  assert.doesNotMatch(await page.evaluate(() => document.activeElement.dataset.stop), /California/, 'arrow keys walk to another stop')
  const days = () => page.locator('.scrub output').innerText(), end = await days()
  await drag('.scrub .sl-h', touch ? -150 : -400, 0)
  assert.notEqual(await days(), end, 'the year slider moves')
  if (touch) {
    const span = async () => { const a = await mid(0), b = await other.boundingBox(); return Math.hypot(a[0] - b.x, a[1] - b.y) }
    await page.getByRole('button', { name: 'Most taps' }).click(); await page.waitForTimeout(500)
    const before = await span(), f = await page.locator('.map-frame').boundingBox(), cx = f.x + f.width / 2, cy = f.y + f.height / 2
    const two = d => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(30) })
    for (let d = 32; d <= 60; d += 4) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(d) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(500)
    assert.ok(await span() > before * 1.5, 'pinching zooms the map')
  }
})
