import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { keyOf } from '../src/names.js'
import { indexPlaces, placeTaps, frameOf } from '../src/map.js'
import { project, BOX } from '../src/geo.js'
import { readTaps, buildYear } from '../src/model.js'
import { sampleCsv } from '../src/sample.js'

const data = JSON.parse(await readFile(new URL('../src/places.json', import.meta.url))), places = indexPlaces(data)
const head = '"Date","Time","Location","Agency","Activity","+/-","Balance"\n'
const row = (loc, agency = 'King County Metro') => `"3/4/2026","8:00am","${loc}","${agency}","Boarding","$0.00","$1.00"`
const place = (...rows) => placeTaps(buildYear(readTaps(head + rows.join('\n'))).trips, places)
const km = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / 200

test('one stop, however it is written', () => {
  for (const s of ['Pine St & 3rd Ave', '3rd Avenue & Pine Street', '3rd Ave  & Pine St - Bay 2', '3RD AVE at PINE ST [nb]']) assert.equal(keyOf(s), keyOf('3rd Ave & Pine St'))
  assert.notEqual(keyOf('3rd Ave & Pine St'), keyOf('3rd Ave S & Pine St'))
})
test('stops land where they are', () => {
  for (const [n, lon, lat] of [['Westlake Station', -122.3365, 47.6116], ['University Street Station', -122.336, 47.6077], ['Seattle Center', -122.35, 47.621], ['SeaTac/Airport Station', -122.297, 47.445], ['Lynnwood City Center Station', -122.295, 47.816]]) {
    const hit = places.stop(n)
    assert.ok(hit, n); assert.ok(km(hit[1], project(lon, lat)) < .5, n)
  }
})
test('ferries go to the dock named first', () => {
  const r = place(row('Line: Seattle - Bainbridge Island, Stop: WSF', 'Washington State Ferries'), row('Line: Edmonds - Kingston, Stop: WSF', 'Washington State Ferries'))
  assert.deepEqual(r.stops.map(s => s.name).sort(), ['Edmonds ferry dock', 'Seattle ferry dock'])
})
test('what can’t be placed is counted, never guessed', () => {
  const r = place(row('Line: 7 A - B, Stop: 3rd Ave & Pine St'), row('Line: 7 A - B, Stop: Pine St & 3rd Ave'), row('Line: KCM Bus'), row('Line: 7 A - B, Stop: Nowhere Ln & 999th Ave'))
  assert.equal(r.taps.length, 2); assert.equal(r.stops.length, 1); assert.equal(r.missing, 2)
  assert.deepEqual(r.noStop, [['Route not named', 1]]); assert.deepEqual(r.unknown, [['Nowhere Ln & 999th Ave', 1]])
  assert.equal(place(row('Line: X, Stop: Fred Meyer')).missing, 1, 'a name used in several towns names none of them')
})
test('the opening view holds most taps, not every stray trip', () => {
  const s = [{ x: 0, y: 0, n: 60 }, { x: 600, y: 600, n: 60 }, { x: 20000, y: 9000, n: 1 }]
  assert.equal(frameOf(s, .92).right, 600); assert.equal(frameOf(s).right, 20000)
})
test('the made-up rider fits on the map', () => {
  const y = buildYear(readTaps(sampleCsv())), r = placeTaps(y.trips, places)
  assert.equal(r.taps.length + r.missing, y.S.taps); assert.deepEqual(r.unknown, []); assert.ok(r.stops.length > 9)
  const [x1, y0] = project(BOX[2], BOX[3])
  for (const p of r.stops) assert.ok(p.x > 0 && p.x < x1 && p.y > y0)
})
