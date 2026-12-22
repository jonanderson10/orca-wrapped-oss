// Loads a rider's file into the built site in a real browser and proves nothing leaves the page.
// Needs `npm run build` first. CHROME_PATH picks the browser; otherwise Playwright's own is used.
import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleCsv } from '../src/sample.js'
import { serve, open } from './site.js'

const CANARY = 'Zebra Canary Way & 99th St'

test('no request carries trip data', { timeout: 60000 }, async t => {
  const { url, hits, close } = await serve(), browser = await open()
  t.after(async () => { await browser.close(); close() })
  const page = await browser.newPage({ acceptDownloads: true }), sent = [], sockets = []
  page.on('request', q => { if (!/^(blob|data):/.test(q.url())) sent.push(q.url()) })
  page.on('websocket', w => sockets.push(w.url()))
  await page.goto(url, { waitUntil: 'networkidle' })
  const before = sent.length, hitsBefore = hits.length

  const csv = sampleCsv(2025, 99).replaceAll('3rd Ave & Pine St', CANARY)
  await page.locator('input[type=file]').first().setInputFiles({ name: 'orca_1234567890.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByText('Change file').waitFor()
  assert.ok(await page.locator(`.dot[aria-label*="${CANARY}"]`).count() > 50, 'the file is on screen')
  for (const v of await page.locator('.head [role=radio]').all()) await v.click()
  await page.locator('.dot').first().focus()
  await page.getByRole('radio', { name: 'Map', exact: true }).click()
  await page.locator('.map-stops .stop').first().waitFor()
  await page.locator('.gone summary').click()
  assert.match(await page.locator('.gone').innerText(), new RegExp(CANARY), 'a stop the map lacks is named, not guessed')
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Play the year' }).click()
  await page.waitForTimeout(600)
  await page.getByRole('radio', { name: 'Every tap', exact: true }).click()
  await page.locator('.on').click()
  const cards = await page.locator('.st-dot').count()
  for (let i = 1; i < cards; i++) { await page.getByRole('button', { name: 'Next card' }).click(); await page.waitForTimeout(250) }
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a picture' }).click()])
  assert.equal(file.suggestedFilename(), 'transit-year-2025.png')
  await page.waitForTimeout(500)

  assert.deepEqual(sent.slice(before), [], 'no requests after the file was chosen')
  assert.deepEqual(hits.slice(hitsBefore), [], 'the server saw nothing either')
  assert.deepEqual(sockets, [])
  assert.ok(sent.every(u => u.startsWith(url)), 'nothing loads from another site')
  assert.equal(page.url(), url + '#story', 'the address holds no trip data')
  const kept = await page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length])
  assert.deepEqual(kept, [0, 0, '', 0], 'nothing is stored')

  // The page itself refuses to talk to a server, even its own.
  const tries = await page.evaluate(async () => {
    const no = p => p.then(() => 'sent', () => 'blocked')
    return [await no(fetch('/x?leak=1')), await no(new Promise((ok, bad) => { const i = new Image(); i.onload = ok; i.onerror = bad; i.src = 'http://example.com/leak.png' }))]
  })
  assert.deepEqual(tries, ['blocked', 'blocked'])
  assert.ok(!hits.some(h => h.includes('leak')))
})
