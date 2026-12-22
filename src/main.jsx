import '@ui-sdk/core/layer.css'
import '@fontsource-variable/anybody/standard.css'
import '@fontsource-variable/overpass/wght.css'
import './style.css'
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { FileInput, FileInputDropzone, FileInputTrigger } from '@ui-sdk/react/file-input'
import { Story } from './Story.jsx'
import { Taps } from './Taps.jsx'
import { MapView } from './MapView.jsx'
import { load, setYear, FileProblem, years, year } from './data.js'
import { sampleCsv } from './sample.js'

load(sampleCsv())
const here = () => ({ '#story': 'story', '#map': 'map' })[location.hash] || 'taps'
export const Pick = ({ label, value, onPick, items, cls = '' }) =>
  <SegmentedControl className={'seg ' + cls} aria-label={label} value={value} onValueChange={v => v && onPick(v)}>
    <SegmentedControlIndicator className="seg-ind" />
    {items.map(([k, n]) => <SegmentedControlItem className="seg-item" key={k} value={k}>{n}</SegmentedControlItem>)}
  </SegmentedControl>

function App() {
  const [tab, setTab] = useState(here), [mine, setMine] = useState(false), [ver, setVer] = useState(0), [oops, setOops] = useState('')
  useEffect(() => { const f = () => setTab(here()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const go = t => { location.hash = t; setTab(t); scrollTo(0, 0) }
  const read = async ([file]) => {
    if (!file) return
    try { load(await file.text()); setMine(true); setOops(''); setVer(v => v + 1); go('taps') }
    catch (e) { setOops(e instanceof FileProblem ? e.message : 'I couldn’t read that file. Try downloading it again.') }
  }
  const View = { story: Story, map: MapView, taps: Taps }[tab]
  return <FileInput accept=".csv" maxSize={2e7} value={[]} onValueChange={read} onReject={() => setOops('That needs to be a .csv file, up to 20 MB.')}>
    <header className="top">
      <Pick label="View" value={tab} onPick={go} items={[['taps', 'Every tap'], ['map', 'Map'], ['story', 'Story']]} />
      {years.length > 1 && <Pick label="Year" value={String(year)} onPick={y => { setYear(+y); setVer(v => v + 1) }} items={years.map(y => [String(y), y])} />}
      {mine && <FileInputTrigger className="btn quiet">Change file</FileInputTrigger>}
    </header>
    {tab === 'taps' && !mine && <FileInputDropzone className="drop">
      <div><h1>Drop in your ORCA year. Every tap becomes a dot.</h1><p>Use the activity CSV from your ORCA account. It’s read on this page and never uploaded. Until then, meet a made-up rider.</p></div>
      <FileInputTrigger className="btn">Choose your CSV</FileInputTrigger>
    </FileInputDropzone>}
    <p className="oops" role="alert">{oops}</p>
    <main><View key={ver} go={go} mine={mine} /></main>
    <footer className="wrap note">An unofficial fan project, not connected to ORCA or any transit agency.</footer>
  </FileInput>
}
createRoot(document.getElementById('root')).render(<App />)
