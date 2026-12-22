// Draws the share card. It carries totals and the ring, never stops or times.
import { trips, S, year, length } from './data.js'
export async function savePass({ colors: [bg, ink, hot], name }) {
  const c = document.createElement('canvas'), W = (c.width = 1080), H = (c.height = 1350), g = c.getContext('2d')
  const D = "'Anybody Variable',sans-serif", B = "'Overpass Variable',sans-serif"
  await Promise.all([document.fonts.load(`800 60px ${D}`), document.fonts.load(`700 40px ${B}`)])
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  const per = new Map(); trips.forEach(t => per.set(t.d, (per.get(t.d) || 0) + 1))
  const most = Math.max(...per.values())
  g.save(); g.translate(W / 2, 480)
  for (let d = 0; d < length; d++) {
    const n = per.get(d) || 0
    g.save(); g.rotate(d / length * 2 * Math.PI); g.globalAlpha = n ? 1 : .45; g.fillStyle = n >= 4 ? hot : ink
    const len = n ? 22 + n / Math.max(most, 5) * 160 : 7; g.fillRect(-2.5, -220 - len, n ? 5 : 2, len); g.restore()
  }
  g.fillStyle = ink; g.textAlign = 'center'; g.font = `800 150px ${D}`; g.fillText(S.taps, 0, 34); g.font = `600 44px ${B}`; g.fillText(`taps in ${year}`, 0, 98); g.restore()
  g.fillStyle = ink; g.textAlign = 'left'; g.font = `800 62px ${D}`; g.fillText(`${name ? name + '’s' : 'My'} transit year`, 80, 1000, W - 160)
  ;[['Days out', S.days], ['Buses met', S.buses.length], ['Weekdays in a row', S.streak], ['Top ride', (S.first || '').replace('Route ', '')]].forEach(([k, v], i) => {
    const x = 80 + (i % 2) * 480, y = 1110 + (i >> 1) * 120
    g.font = `500 34px ${B}`; g.fillText(k, x, y); g.font = `800 54px ${D}`; g.fillText(v, x, y + 58, 430)
  })
  const blob = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no image'))), 'image/png'))
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `transit-year-${year}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
