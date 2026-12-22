import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv, readTaps, buildYear, isTrolley, FileProblem } from '../src/model.js'
import { sampleCsv } from '../src/sample.js'
const head = '"Date","Time","Location","Agency","Activity","+/-","Balance"\n'
const row = (d, t, l, a, x) => `"${d}","${t}","${l}","${a}","${x}","$0.00","$0.00"\n`
const M = 'King County Metro'

test('keeps line breaks and doubled quotes inside a cell', () => {
  assert.deepEqual(parseCsv('\uFEFFa,"b\nc ""d"""\r\n1,2'), [['a', 'b\nc "d"'], ['1', '2']])
})
test('reads rides, skips loads, and handles noon and midnight', () => {
  const t = readTaps(head
    + row('3/2/2026', '12:05am', 'Line: 7 Rainier Beach - Downtown Seattle, Stop: 3rd Ave & Pine St', M, 'Boarding, PugetPass $3.00, Pass valid until 4/1/26\nBus number: 4311')
    + row('3/1/2026', '12:10pm', 'Line: KCM Bus', M, 'Transfer, Bus number: 7001')
    + row('3/1/2026', '3:00am', 'Autoload', 'Regional', 'Pass autoload, PugetPass $3.00'))
  assert.equal(t.length, 2)
  assert.deepEqual([t[0].m, t[0].r, t[0].x], [730, 'Route not named', true])
  assert.deepEqual([t[1].m, t[1].r, t[1].s, t[1].b], [5, 'Route 7', '3rd Ave & Pine St', '4311'])
})
test('names routes and modes across agencies', () => {
  const t = readTaps(head
    + row('1/1/2026', '1:00am', 'Line: Link Light Rail, Stop: Westlake Station', 'Sound Transit', 'Boarding\nDevice number: 1')
    + row('1/1/2026', '2:00am', 'Line: 1 6th Ave-Pacific Ave, Stop: A St', 'Pierce Transit', 'Boarding\nBus number: 4311')
    + row('1/1/2026', '3:00am', 'Line: (Swift Blue) Everett - Shoreline North', 'Community Transit', 'Boarding')
    + row('1/1/2026', '4:00am', 'Washington State Ferry (WSF)', 'Washington State Ferries', 'ClientFare, WSF ORCA Fare, Bus number: ')
    + row('1/1/2026', '5:00am', 'Line: E Line Aurora Village Transit Center - Downtown Seattle', M, 'Boarding'))
  assert.deepEqual(t.map(x => [x.r, x.k]), [['Link', 'rail'], ['PT 1', 'bus'], ['Swift Blue', 'bus'], ['Ferry, crossing not named', 'ferry'], ['E Line', 'bus']])
  assert.equal(t[1].b, 'PT 4311'); assert.equal(isTrolley(t[1].b), false); assert.equal(isTrolley('4311'), true)
})
test('picks the fullest year, and leap days land right', () => {
  const t = readTaps(head + row('12/31/2024', '9:00am', 'Line: KCM Bus', M, 'Boarding') + row('2/29/2024', '9:00am', 'Line: KCM Bus', M, 'Boarding') + row('1/1/2025', '9:00am', 'Line: KCM Bus', M, 'Boarding'))
  const y = buildYear(t)
  assert.deepEqual([y.year, y.length, y.trips.map(x => x.d), y.years], [2024, 366, [59, 365], [2024, 2025]])
  assert.equal(buildYear(t, 2025).S.taps, 1)
})
test('explains files it can’t use', () => {
  assert.throws(() => readTaps('a,b\n1,2'), FileProblem)
  assert.throws(() => readTaps(''), FileProblem)
  assert.throws(() => readTaps(head), /no rides/)
})
test('the made-up rider takes the same path', () => {
  const y = buildYear(readTaps(sampleCsv()))
  assert.ok(y.S.taps > 250); assert.equal(y.S.first, 'Route 7'); assert.ok(y.S.am < 660 && y.S.pm > 840)
})
