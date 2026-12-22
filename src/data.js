// The year on screen. Views remount after load(), so they read these live bindings.
import { readTaps, buildYear, dateIn, count, median } from './model.js'
export { count, median, FileProblem } from './model.js'
export let trips, cats, S, year, years, length
let taps
const show = y => ({ trips, cats, S, year, years, length } = buildYear(taps, y))
export function load(text) { const next = readTaps(text); taps = next; show() }
export const setYear = show
export const date = d => dateIn(year, d)
export const fmtD = (d, o = { month: 'short', day: 'numeric' }) => date(d).toLocaleDateString('en-US', o)
export const fmtT = m => { m = Math.round(m); const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
export const describe = t => `${fmtD(t.d, { weekday: 'short', month: 'short', day: 'numeric' })}, ${fmtT(t.m)}. ${t.r}${t.s ? ', ' + t.s : ''}${t.b ? ', bus ' + t.b : ''}`
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH = i => new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })
export const monthStart = i => Math.round((Date.UTC(year, i, 1) - Date.UTC(year, 0, 1)) / 864e5)
const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
export const word = n => words[n] || String(n)
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
