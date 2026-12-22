// Turns an ORCA activity export into a year of taps. No DOM, no network.
export class FileProblem extends Error {}

export function parseCsv(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}

const METRO = 'King County Metro'
const RIDE = /^(Boarding|Transfer|ClientFare)\b/
const initials = a => a.split(/\s+/).map(w => w[0]).join('')

function modeOf(line, agency) {
  const s = `${line} ${agency}`
  if (/ferr(y|ies)|water taxi/i.test(s)) return 'ferry'
  if (/\blink\b|light rail|sounder|streetcar|monorail|^T Line/i.test(s)) return 'rail'
  return 'bus'
}
function routeOf(line, agency) {
  if (!line) return agency === 'Washington State Ferries' ? 'Ferry, crossing not named' : 'Route not named'
  if (/^\w+ Bus$/.test(line)) return 'Route not named'
  if (/^Link\b/.test(line)) return 'Link'
  if (/monorail/i.test(line)) return 'Monorail'
  let m
  if ((m = line.match(/^\((.+?)\)/))) return m[1]
  if ((m = line.match(/^([A-Z]) Line\b/))) return `${m[1]} Line`
  if ((m = line.match(/^(\d+[A-Z]?)\s/))) return agency === METRO ? `Route ${m[1]}` : `${initials(agency)} ${m[1]}`
  return line
}
function parseWhen(d, t) {
  const a = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), b = t.trim().match(/^(\d{1,2}):(\d{2})\s*([ap])m$/i)
  if (!a || !b) return null
  const [, mo, da, y] = a.map(Number)
  return { y, d: Math.round((Date.UTC(y, mo - 1, da) - Date.UTC(y, 0, 1)) / 864e5), m: (b[1] % 12 + (/p/i.test(b[3]) ? 12 : 0)) * 60 + +b[2] }
}

export function readTaps(text) {
  const [head, ...rows] = parseCsv(text)
  const at = n => (head || []).findIndex(h => h.trim().toLowerCase() === n)
  const [D, T, L, A, X] = ['date', 'time', 'location', 'agency', 'activity'].map(at)
  if ([D, T, L, A, X].some(i => i < 0)) throw new FileProblem('That file isn’t an ORCA activity export. It needs Date, Time, Location, Agency and Activity columns.')
  const taps = []
  for (const r of rows) {
    const act = r[X] || ''
    if (!RIDE.test(act)) continue
    const w = parseWhen(r[D] || '', r[T] || '')
    if (!w) continue
    const agency = r[A], loc = r[L].match(/^Line: ([^]*?)(?:, Stop: ([^]*))?$/), line = loc?.[1] || '', bus = act.match(/Bus number: (\d+)/)?.[1]
    const stop = loc?.[2] && loc[2] !== 'WSF' ? loc[2] : null
    taps.push({ ...w, r: routeOf(line, agency), s: stop, b: bus ? (agency === METRO ? bus : `${initials(agency)} ${bus}`) : null, x: /^Transfer/.test(act), k: modeOf(line, agency) })
  }
  if (!taps.length) throw new FileProblem('I read the file, but found no rides in it.')
  return taps.sort((p, q) => p.y - q.y || p.d - q.d || p.m - q.m)
}

export const count = (a, f) => {
  const o = new Map()
  for (const x of a) { const k = f(x); if (k != null) o.set(k, (o.get(k) || 0) + 1) }
  return [...o].sort((p, q) => q[1] - p[1])
}
export const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null }
export const dateIn = (y, d) => new Date(y, 0, 1 + d)
// King County Metro's trolleybuses, by fleet number.
export const isTrolley = b => /^\d+$/.test(b || '') && ((+b >= 4300 && +b <= 4409) || (+b >= 4500 && +b <= 4563))

export function buildYear(taps, wanted) {
  const years = count(taps, t => t.y), year = wanted ?? years[0][0]
  const mine = taps.filter(t => t.y === year)
  const named = r => !/not named$/.test(r)
  const routes = count(mine, t => t.r), [first, second] = routes.filter(([r]) => named(r)).map(x => x[0])
  const trips = mine.map((t, i) => ({ ...t, i, id: 't' + i, c: t.r === first ? 'first' : t.r === second ? 'second' : t.k === 'bus' && !named(t.r) ? 'none' : t.k }))
  const has = new Set(trips.map(t => t.c))
  const names = { first, second, bus: 'Other buses', rail: 'Rail', ferry: 'Ferry', none: 'Route not named' }
  const colors = { first: '--c4', second: '--c13', bus: '--cb', rail: '--cr', ferry: '--cf', none: '--cn' }
  const cats = Object.fromEntries(Object.keys(names).filter(k => has.has(k)).map(k => [k, { name: names[k], v: colors[k] }]))
  const length = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 864e5)
  const day = d => dateIn(year, d).getDay(), wk = d => day(d) > 0 && day(d) < 6
  const days = new Set(trips.map(t => t.d))
  let streak = 0, cur = 0
  for (let d = 0; d < length; d++) if (wk(d)) { cur = days.has(d) ? cur + 1 : 0; streak = Math.max(streak, cur) }
  const buses = count(trips, t => t.b), withBus = trips.filter(t => t.b)
  const part = (a, z) => { const m = trips.filter(t => wk(t.d) && !t.x && t.m >= a && t.m < z).map(t => t.m); return m.length >= 10 ? median(m) : null }
  const months = c => Array.from({ length: 12 }, (_, i) => trips.filter(t => t.c === c && dateIn(year, t.d).getMonth() === i).length)
  return {
    trips, cats, year, length, years: years.map(x => x[0]).sort(),
    S: {
      taps: trips.length, days: days.size, routes, first, second, firstN: routes.find(x => x[0] === first)?.[1] || 0, secondN: routes.find(x => x[0] === second)?.[1] || 0,
      firstMonths: months('first'), secondMonths: months('second'), buses, once: buses.filter(b => b[1] === 1).length,
      lucky: buses[0]?.[0], luckyTrips: trips.filter(t => t.b && t.b === buses[0]?.[0]), am: part(300, 660), pm: part(840, 1140),
      wire: withBus.filter(t => isTrolley(t.b)).length, withBus: withBus.length, streak, busiest: count(trips, t => t.d)[0][0],
      topMonth: count(trips, t => dateIn(year, t.d).getMonth())[0][0],
    },
  }
}
