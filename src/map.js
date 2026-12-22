// Puts a rider's taps on the map, and says which ones couldn't go there. No DOM, no network.
import { keyOf, tidy } from './names.js'
import { project } from './geo.js'

// The monorail's two stops aren't in the state's list, and one Link station was renamed.
const EXTRA = { 'Seattle Center': project(-122.35, 47.621), 'Westlake Center': project(-122.3372, 47.6115) }
const RENAMED = { 'university street': 'symphony', "int'l district/chinatown": "int'l dist/chinatown", 'international district/chinatown': "int'l dist/chinatown" }

export function indexPlaces({ stops, docks }) {
  const at = new Map(stops.split('\n').map(l => { const [k, x, y] = l.split('|'); return [k, [+x, +y]] }))
  for (const [n, p] of Object.entries(EXTRA)) if (!at.has(keyOf(n))) at.set(keyOf(n), p)
  const dock = new Map(docks.map(([n, x, y]) => [n.replace(/^Seattle Pier 52$/, 'Seattle'), [x, y]]))
  return {
    stop(name) {
      const bare = tidy(name).replace(/ station$/i, ''), old = RENAMED[bare.toLowerCase()]
      for (const n of [name, bare, old, bare + ' Station']) { const k = n && keyOf(n); if (k && at.has(k)) return [k, at.get(k)] }
    },
    // Ferry rows name a crossing. Riders on foot pay at the dock named first.
    dock(crossing) { const n = crossing.split(' - ')[0].trim(); return dock.has(n) ? [`dock ${n}`, dock.get(n), `${n} ferry dock`] : undefined },
  }
}

const tally = names => { const o = new Map(); for (const n of names) o.set(n, (o.get(n) || 0) + 1); return [...o].sort((a, b) => b[1] - a[1]) }
export function placeTaps(trips, places) {
  const at = new Map(), taps = [], noStop = [], unknown = []
  for (const t of trips) {
    const hit = t.s ? places.stop(t.s) : t.k === 'ferry' ? places.dock(t.r) : undefined
    if (!hit) { (t.s ? unknown : noStop).push(t.s || t.r); continue }
    const [key, [x, y], name] = hit
    if (!at.has(key)) at.set(key, { key, x, y, names: [], n: 0 })
    const p = at.get(key)
    p.names.push(name || tidy(t.s)); p.n++
    taps.push({ ...t, p: key })
  }
  for (const p of at.values()) { p.name = tally(p.names)[0][0]; delete p.names }
  return { taps, stops: [...at.values()].sort((a, b) => b.n - a.n), noStop: tally(noStop), unknown: tally(unknown), missing: trips.length - taps.length }
}

// The box that holds a share of the taps, so one far-off trip doesn't shrink the rest.
export function frameOf(stops, share = 1) {
  const cut = (1 - share) / 2, all = stops.reduce((a, s) => a + s.n, 0)
  const edge = (axis, q) => { let seen = 0; for (const s of [...stops].sort((a, b) => a[axis] - b[axis])) { seen += s.n; if (seen >= q * all) return s[axis] } return 0 }
  const span = (axis, least) => { const a = edge(axis, cut || 1e-9), b = edge(axis, 1 - cut), m = (a + b) / 2, half = Math.max(b - a, least) / 2; return [m - half, m + half] }
  const [left, right] = span('x', 400), [top, bottom] = span('y', 400)
  return { left, right, top, bottom }
}
