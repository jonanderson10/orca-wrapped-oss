// Serves the built site for browser tests. CHROME_PATH picks the browser; otherwise Playwright's own is used.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const dist = new URL('../dist/', import.meta.url).pathname
export async function serve() {
  const hits = []
  const server = createServer(async (q, a) => {
    hits.push(q.url)
    const f = normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')
    try { const b = await readFile(join(dist, f)); a.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); a.end(b) } catch { a.writeHead(404); a.end() }
  }).listen(0)
  await new Promise(r => server.once('listening', r))
  return { url: `http://localhost:${server.address().port}/`, hits, close: () => server.close() }
}
export const open = () => chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] })
