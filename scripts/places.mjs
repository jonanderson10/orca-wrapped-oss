// Rebuilds src/places.json from the Washington State Department of Transportation's public map service.
// Run by hand with `npm run places`. The site itself never contacts it.
import { writeFile } from 'node:fs/promises'
import { keyOf } from '../src/names.js'
import { project, BOX } from '../src/geo.js'

const HOST = 'https://data.wsdot.wa.gov/arcgis/rest/services/Shared/'
const [W, S, E, N] = BOX
async function layer(path, extra) {
  const out = []
  for (;;) {
    const q = new URLSearchParams({ where: '1=1', geometry: BOX.join(), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, geometryPrecision: 5, outFields: '*', resultOffset: out.length, f: 'geojson', ...extra })
    const r = await (await fetch(`${HOST}${path}/query?${q}`)).json()
    if (!r.features) throw new Error(`${path}: ${JSON.stringify(r).slice(0, 300)}`)
    out.push(...r.features)
    if (!r.features.length || !(r.exceededTransferLimit || r.properties?.exceededTransferLimit)) return out
  }
}
const flat = ring => { const o = []; for (const c of ring) { const [x, y] = project(...c); if (o.length < 2 || o.at(-2) !== x || o.at(-1) !== y) o.push(x, y) } return o }
const linesOf = f => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).map(flat).filter(l => l.length > 3)
// Trims a ring to the box, one edge at a time.
function clip(ring) {
  for (const [i, v, keep] of [[0, W, 1], [0, E, -1], [1, S, 1], [1, N, -1]]) {
    const out = [], inside = p => (p[i] - v) * keep >= 0
    ring.forEach((b, n) => {
      const a = ring.at(n - 1)
      if (inside(a) !== inside(b)) { const t = (v - a[i]) / (b[i] - a[i]); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]) }
      if (inside(b)) out.push(b)
    })
    ring = out
    if (!ring.length) break
  }
  return ring
}

// Stops of the agencies that take ORCA sit inside this smaller box.
const near = p => p.stop_lon > -122.8 && p.stop_lat > 47.05 && p.stop_lat < 48.3
const groups = new Map()
for (const { properties: p } of await layer('TransitData/MapServer/2', { outFields: 'stop_name,stop_lat,stop_lon', orderByFields: 'OBJECTID', returnGeometry: false })) {
  if (!near(p) || !p.stop_name) continue
  const k = keyOf(p.stop_name)
  groups.set(k, [...(groups.get(k) || []), project(p.stop_lon, p.stop_lat)])
}
const stops = [], dots = []
for (const [k, at] of [...groups].sort()) {
  const mean = i => Math.round(at.reduce((a, p) => a + p[i], 0) / at.length), [x, y] = [mean(0), mean(1)]
  // The same name more than a kilometer apart could be either place, so it names neither.
  if (at.some(p => Math.hypot(p[0] - at[0][0], p[1] - at[0][1]) > 200)) dots.push(...at.flat())
  else stops.push(`${k}|${x}|${y}`)
}
const water = (await layer('MajorShorelinesData/MapServer/0', { maxAllowableOffset: .0002 })).concat(await layer('MajorLakesData/MapServer/0', { maxAllowableOffset: .0002 }))
  .flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).flat().map(r => flat(clip(r))).filter(r => r.length > 7)
const rail = (await layer('TransitData/MapServer/3', { where: "route_type='0' OR (agency_name='Sound Transit' AND route_type='2')", maxAllowableOffset: .0001 })).flatMap(linesOf)
const ferry = (await layer('FerryRoutes/MapServer/1', { where: "Owner IN ('State','County','Transit Dist')", maxAllowableOffset: .0002 })).flatMap(linesOf)
const docks = (await layer('FerryRoutes/MapServer/0', { where: "Owner='WSF'" })).map(f => [f.properties.Display, ...project(...f.geometry.coordinates)])
const json = JSON.stringify({ made: new Date().toISOString().slice(0, 10), stops: stops.join('\n'), dots, water, rail, ferry, docks })
await writeFile(new URL('../src/places.json', import.meta.url), json + '\n')
console.log({ stops: stops.length, water: water.length, rail: rail.length, ferry: ferry.length, docks: docks.map(d => d[0]).join(), kb: Math.round(json.length / 1024) })
