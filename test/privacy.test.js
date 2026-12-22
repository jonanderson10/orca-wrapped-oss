// Loads a rider's file into the built site in a real browser and proves nothing leaves the page.
// Needs `npm run build` first. CHROME_PATH picks the browser; otherwise Playwright's own is used.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright'
import { sampleCsv } from '../src/sample.js'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const dist = new URL('../dist/', import.meta.url).pathname
const CANARY = 'Zebra Canary Way & 99th St'

test('no request carries trip data', { timeout: 60000 }, async t => {
  const hits = []
  const server = createServer(async (q, a) => {
    hits.push(q.url)
    const f = normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')
    try { const b = await readFile(join(dist, f)); a.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); a.end(b) } catch { a.writeHead(404); a.end() }
  }).listen(0)
  await new Promise(r => server.once('listening', r))
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] })
  t.after(async () => { await browser.close(); server.close() })
  const page = await browser.newPage({ acceptDownloads: true }), sent = [], sockets = []
  page.on('request', q => { if (!/^(blob|data):/.test(q.url())) sent.push(q.url()) })
  page.on('websocket', w => sockets.push(w.url()))
  const url = `http://localhost:${server.address().port}/`
  await page.goto(url, { waitUntil: 'networkidle' })
  const before = sent.length, hitsBefore = hits.length

  const csv = sampleCsv(2025, 99).replaceAll('3rd Ave & Pine St', CANARY)
  await page.locator('input[type=file]').first().setInputFiles({ name: 'orca_1234567890.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByText('Change file').waitFor()
  assert.ok(await page.locator(`.dot[aria-label*="${CANARY}"]`).count() > 50, 'the file is on screen')
  for (const v of await page.locator('.head [role=radio]').all()) await v.click()
  await page.locator('.dot').first().focus()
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
