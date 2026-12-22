import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Carousel,CarouselViewport,CarouselContent,CarouselItem,CarouselPrevious,CarouselNext,CarouselIndicatorGroup,CarouselIndicator,createCarouselController} from '@ui-sdk/react/carousel'
import {Slider,SliderControl,SliderTrack,SliderIndicator,SliderThumb,SliderValue} from '@ui-sdk/react/slider'
import {SegmentedControl,SegmentedControlIndicator,SegmentedControlItem} from '@ui-sdk/react/segmented-control'
import {Timeline,TimelineItem,TimelineMarker,TimelineConnector,TimelineTime,TimelineTitle} from '@ui-sdk/react/timeline'
import {solveSpring,rubberBand} from '@ui-sdk/core/gesture'
import {trips,cats,S,MON,year,length,fmtD,fmtT,word,calm} from './data.js'
import {savePass} from './save.js'
const Cap=s=>s[0].toUpperCase()+s.slice(1)

function useSize(){const ref=useRef(),[s,set]=useState([0,0]);useLayoutEffect(()=>{const ro=new ResizeObserver(([e])=>set([e.contentRect.width,e.contentRect.height]));ro.observe(ref.current);return()=>ro.disconnect()},[]);return[ref,...s]}
const Bus=({c='#ffc93c',lit='#fff3c4',poles=true,...p})=><g {...p}>
  {poles&&<g stroke="#2a1230" strokeWidth="3" fill="none"><path d="M196 8L92 -62M206 8L108 -62"/></g>}
  <path d="M8 92V26Q8 6 28 6H262Q286 6 290 28L298 70V92Z" fill={c}/><path d="M8 66H297L298 92H8Z" fill="#2a1230" opacity=".22"/><path d="M28 6H262Q276 6 283 14H14Q19 6 28 6Z" fill="#fff" opacity=".35"/>
  {[22,66,110,176].map(x=><rect key={x} x={x} y="24" width="38" height="30" rx="4" fill={lit}/>)}
  <rect x="152" y="22" width="20" height="68" rx="3" fill={lit} opacity=".8"/><rect x="226" y="22" width="24" height="68" rx="3" fill={lit} opacity=".8"/><path d="M256 22H276Q281 22 283 30L290 58H256Z" fill={lit}/>
  <circle cx="292" cy="78" r="4" fill="#fff"/>{[60,226].map(x=><g key={x}><circle cx={x} cy="94" r="17" fill="#2a1230"/><circle cx={x} cy="94" r="7" fill="#b9a7bd"/></g>)}
</g>
const Art=({children,box='0 0 1000 700',fit='xMidYMax slice'})=><svg className="art" viewBox={box} preserveAspectRatio={fit} aria-hidden="true">{children}</svg>
const house=(x,y,c,r)=><g key={x} transform={`translate(${x} ${y})`}><path d="M0 0V-46L26 -70L52 -46V0Z" fill={c}/><path d="M26 -70L52 -46V0H30V-60Z" fill="#000" opacity=".12"/><path d="M-6 -44L26 -74L58 -44" fill="none" stroke={r} strokeWidth="7"/><rect x="10" y="-36" width="12" height="14" fill="#ffd98a"/><rect x="32" y="-36" width="12" height="14" fill="#ffd98a"/></g>

function Open(){return <>
  <Art><rect width="1000" height="700" fill="#ff7a59"/><circle cx="770" cy="300" r="120" fill="#ffb27a"/><circle cx="770" cy="300" r="82" fill="#ffd08a"/>
    <path d="M0 500L120 430L210 470L330 400L450 480L600 400L720 470L860 380L1000 440V700H0Z" fill="#d9536b"/>
    <path d="M0 700V640L1000 380V700Z" fill="#6d2a5c"/><path d="M0 700V676L1000 430V700Z" fill="#4a1b45"/>
    {[[40,628],[128,604],[216,582],[700,456],[788,434],[876,410]].map(([x,y],i)=>house(x,y,['#a33f6b','#b84d6d','#8d3566'][i%3],'#4a1b45'))}
    <path d="M0 522L1000 262" stroke="#2a1230" strokeWidth="3"/><path d="M620 540V330M610 362H650M60 684V476M50 508H92M960 450V240" stroke="#2a1230" strokeWidth="7" fill="none"/>
    <g className="drive"><Bus transform="translate(330 504) rotate(-14.6)"/></g></Art>
  <div className="copy"><h1>You tapped {S.taps} times.</h1><p>On {S.days} different days of {year}, someone opened a door and you got on.</p></div></>}

function Guess(){
  const [g,setG]=useState(40),[done,setDone]=useState(false),n=S.buses.length,off=Math.abs(g-n)
  return <><div className="garage" data-done={done||undefined} aria-hidden="true">{S.buses.map(([b,k],i)=><i key={b} style={{transitionDelay:i*6+'ms'}} data-many={k>5||undefined}><em>{b}</em></i>)}</div>
  <div className="copy"><h1>{done?`${n} different buses.`:'How many different buses did you ride?'}</h1>
    {done?<p>{off===0?'You got it exactly.':off<=Math.max(3,n*.1)?`So close. You said ${g}.`:`You said ${g}.`} {S.once>0&&`${S.once} of them you met only once.`}</p>:
    <div className="guess-form" data-carousel-no-drag=""><Slider className="sl" value={g} onValueChange={setG} min={1} max={Math.max(100,Math.ceil(S.buses.length*1.6/50)*50)}><SliderValue className="guess-n"/><SliderControl className="sl-c"><SliderTrack className="sl-t"><SliderIndicator className="sl-i"/><SliderThumb className="sl-h" aria-label="Your guess"/></SliderTrack></SliderControl></Slider><button className="btn" onClick={()=>setDone(true)}>Lock it in</button></div>}
  </div></>}

function pairOf(){const L=S.luckyTrips,i=L.findIndex((t,j)=>j&&L[j-1].d===t.d)
  return i>0?`On ${fmtD(L[i].d,{month:'long',day:'numeric'})} you caught it at ${fmtT(L[i-1].m)}, and the same bus came back for you at ${fmtT(L[i].m)}.`:`First on ${fmtD(L[0].d,{month:'long',day:'numeric'})}, most recently on ${fmtD(L.at(-1).d,{month:'long',day:'numeric'})}.`}
function Lucky(){return <>
  <Art fit="xMaxYMax slice"><rect width="1000" height="700" fill="#7fd6c2"/><path d="M0 610H1000V700H0Z" fill="#123b3a"/><path d="M0 610H1000V620H0Z" fill="#f4fff9"/><path d="M632 610V352M620 384H1010" stroke="#123b3a" strokeWidth="7"/><g className="drift"><g transform="translate(640 466) scale(1.16)"><Bus c="#f0502a" lit="#e9fff8" transform="scale(1)"/><text x="82" y="85" fontSize="21" fontWeight="800" fill="#fff" className="disp">{S.lucky}</text></g></g></Art>
  <div className="copy"><h1>Bus {S.lucky} found you {word(S.luckyTrips.length)} times.</h1><p>{pairOf()}</p>
  <ol className="punch">{S.luckyTrips.slice(0,14).map(t=><li key={t.id}>{fmtD(t.d)}</li>)}</ol></div></>}

function Four(){
  const a=S.firstMonths,b=S.secondMonths,mx=Math.max(...a,...b),won=b.filter((n,i)=>n>a[i]).length,short=S.first.replace(/^Route | Line$/g,'')
  return <>{short.length<=3&&<div className="four" style={short.length>1?{fontSize:`min(${[0,0,70,52][short.length]}cqh,${[0,0,46,32][short.length]}cqw)`,top:0}:undefined} aria-hidden="true">{short}</div>}<div className="copy"><h1>{S.first} carried your year.</h1><p>{S.firstN} rides, {Math.round(S.firstN/S.taps*100)}% of everything.{S.second&&` ${S.second} came second with ${S.secondN}, ${won?`and won ${word(won)} ${won===1?'month':'months'}`:'and never won a month'}.`}</p></div>
  <div className="race" role="img" aria-label={MON.map((m,i)=>`${m}: ${S.first} ${a[i]}, ${S.second||'none'} ${b[i]}`).join('; ')}>{MON.map((m,i)=><div key={m}><div className="pair"><i style={{height:a[i]/mx*100+'%'}}>{a[i]>0&&i===a.indexOf(Math.max(...a))&&<b>{a[i]}</b>}</i><i style={{height:b[i]/mx*100+'%'}}>{b[i]>0&&i===b.indexOf(Math.max(...b))&&<b>{b[i]}</b>}</i></div><span>{m[0]}</span></div>)}<p className="key"><i/>{S.first} {S.second&&<><i/>{S.second}</>}</p></div></>}

function Sky(){
  const [ref,w,h]=useSize(),step=30,from=Math.min(300,Math.floor(trips.reduce((a,t)=>Math.min(a,t.m),1440)/60)*60),N=(1440-from)/30,bins=Array.from({length:N},(_,i)=>trips.filter(t=>t.m>=from+i*step&&t.m<from+(i+1)*step)),mx=Math.max(15,...bins.map(b=>b.length))
  const cols=3,bw=w/N,ws=Math.max(1.5,(bw-2)/cols-1.4),hh=(h*.56)/Math.ceil(mx/cols),base=h-34,shift=x=>w*(x-from)/(N*step)
  return <><div className="sky" ref={ref} aria-hidden="true">{w>0&&<svg width={w} height={h}>
    <circle cx={w*.8} cy={h*.36} r={Math.min(w,h)*.13} fill="#fff1d6"/>
    {bins.map((b,i)=>{const f=Math.ceil(b.length/cols),H=f?f*hh+8:3;return <g key={i}><rect x={i*bw+.5} y={base-H} width={bw-1} height={H+40} fill={i%2?'#17403a':'#0f332e'}/>
      {b.map((t,j)=><rect key={t.id} x={i*bw+2+(j%cols)*((bw-3)/cols)} y={base-(Math.floor(j/cols)+1)*hh} width={ws} height={Math.max(2,hh*.58)} fill="#ffe27a"/>)}</g>})}
    <rect y={base} width={w} height="40" fill="#0f332e"/>{[[360,'6 AM'],[540,'9 AM'],[720,'Noon'],[900,'3 PM'],[1080,'6 PM'],[1260,'9 PM']].map(([m,l])=><text key={m} x={shift(m)} y={h-12} fill="#e9fff5" fontSize="14" textAnchor="middle">{l}</text>)}
  </svg>}</div><div className="copy"><h1>Your year, as a skyline.</h1><p>One lit window for every tap.{S.am!=null&&S.pm!=null&&` Weekday mornings centered on ${fmtT(S.am)} and afternoons on ${fmtT(S.pm)}.`}</p></div></>}

function Wire(){
  const [ref,w,h]=useSize(),path=useRef(),st=useRef({off:0,x:.5,f:0}),drag=useRef(null),y0=h*.5
  const draw=()=>{const s=st.current,x=s.x*w;path.current?.setAttribute('d',`M0 ${y0}Q${x*.5} ${y0+s.off*.35} ${x} ${y0+s.off}T${w} ${y0}`)}
  useEffect(()=>{draw();return()=>cancelAnimationFrame(st.current.f)})
  const let_=()=>{const s=st.current;cancelAnimationFrame(s.f);if(calm()){s.off=0;return draw()}const sp=solveSpring(.16,.055,s.off,0),t0=performance.now();const k=()=>{const t=performance.now()-t0;s.off=sp.position(t);draw();if(t<3200)s.f=requestAnimationFrame(k);else{s.off=0;draw()}};k()}
  const move=e=>{if(!drag.current)return;const r=ref.current.getBoundingClientRect(),s=st.current,dy=e.clientY-drag.current;s.x=Math.min(.95,Math.max(.05,(e.clientX-r.left)/r.width));s.off=Math.sign(dy)*rubberBand(Math.abs(dy),h*.5);draw()}
  const pct=Math.round(S.wire/S.withBus*100)
  return <><Art><rect width="1000" height="700" fill="#79c9f5"/><path d="M600 300Q630 240 700 268Q760 210 830 270Q890 262 900 306H590ZM860 190Q900 140 960 176Q1000 160 1040 200H850Z" fill="#c9ecff"/><path d="M0 560Q240 490 520 540T1000 500V700H0Z" fill="#3b86cf"/></Art><div className="road"/>
  <div className="copy"><h1>{pct}% of your buses ran on a wire.</h1><p>{S.wire} of {S.withBus} rides with a bus number were on an electric trolleybus. Pull the wire and let go.</p><button className="btn" onClick={()=>{st.current.x=.5;st.current.off=70;let_()}}>Pluck it</button></div>
  <svg className="wbus" viewBox="0 -62 300 175" aria-hidden="true"><Bus/></svg>
  <div className="pluck" data-carousel-no-drag="" ref={ref} aria-hidden="true" onPointerDown={e=>{e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);cancelAnimationFrame(st.current.f);drag.current=e.clientY;move(e)}} onPointerMove={move} onPointerUp={()=>{if(drag.current){drag.current=null;let_()}}} onPointerCancel={()=>{drag.current=null;let_()}}><svg width="100%" height="100%"><path ref={path} fill="none" stroke="#0d2748" strokeWidth="5" strokeLinecap="round"/></svg></div></>}

function Day(){const ts=trips.filter(t=>t.d===S.busiest);return <>
  <Art><rect width="1000" height="700" fill="#cbb8ff"/><path d="M620 700Q560 420 800 330T1000 0V700Z" fill="#b19af5"/><path d="M760 700Q700 480 900 400L1000 340V700Z" fill="#8f73e6"/></Art>
  <div className="copy"><h1>{fmtD(S.busiest,{weekday:'long'})}, {fmtD(S.busiest,{month:'long',day:'numeric'})}. {Cap(word(ts.length))} taps.</h1><p>Your busiest day of the year, {(n=>n>1?`spread over ${word(n)} different routes`:'all on one route')(new Set(ts.map(t=>t.r)).size)}.</p></div>
  <Timeline className="day" aria-label="Taps that day">{ts.slice(0,8).map(t=><TimelineItem key={t.id} className="ev"><TimelineMarker className="mk" style={{background:`var(${cats[t.c].v})`}}/><TimelineConnector className="cn"/><TimelineTime dateTime={`${String(t.m/60|0).padStart(2,'0')}:${String(t.m%60).padStart(2,'0')}`}>{fmtT(t.m)}</TimelineTime><TimelineTitle>{t.r}<small>{t.s}</small></TimelineTitle></TimelineItem>)}</Timeline></>}

function Sea(){const f=trips.filter(t=>t.k==='ferry'),sail=[...new Set(f.map(t=>t.d))],orcas=f.find(t=>/Orcas/.test(t.r)),n=sail.length,days=`${word(n)} ferry ${n===1?'day':'days'}`;return <>
  <Art><rect width="1000" height="700" fill="#ffd9a8"/><circle cx="690" cy="220" r="76" fill="#fff3dc"/><path d="M0 440Q90 400 210 400T430 340T640 370T850 310L1000 350V460H0Z" fill="#5a9c93"/><path d="M0 420Q160 380 330 410T700 395T1000 410V470H0Z" fill="#2f7d7a"/>
    <path d="M0 450H1000V700H0Z" fill="#0f5f6b"/><g className="sail"><g transform="translate(330 318)"><path d="M0 120L22 168H438L464 120Z" fill="#fff"/><path d="M8 134L14 148H450L457 134Z" fill="#1f7a55"/><rect x="60" y="78" width="344" height="42" fill="#fff"/><rect x="110" y="44" width="244" height="34" fill="#f1f7f5"/><rect x="196" y="6" width="54" height="38" fill="#1f7a55"/><rect x="196" y="16" width="54" height="9" fill="#fff"/>{Array.from({length:13},(_,i)=><rect key={i} x={72+i*25} y="90" width="15" height="16" rx="2" fill="#0f5f6b"/>)}{Array.from({length:9},(_,i)=><rect key={i} x={120+i*25} y="54" width="15" height="13" rx="2" fill="#0f5f6b"/>)}<path d="M330 44V26H358V44" fill="#fff"/></g></g>
    <path d="M0 486Q60 470 120 486T240 486T360 486T480 486T600 486T720 486T840 486T960 486T1080 486V700H0Z" fill="#0b4c58"/><path d="M0 560Q70 545 140 560T280 560T420 560T560 560T700 560T840 560T980 560T1120 560V700H0Z" fill="#083c47"/></Art>
  <div className="copy"><h1>{orcas?'You took your ORCA to Orcas.':`${Cap(days)} on the water.`}</h1><p>{orcas?`${fmtD(orcas.d,{month:'long',day:'numeric'})}, ${fmtT(orcas.m)}, ${orcas.r.replace(' - ',' to ')}. ${n>1?`One of ${days} this year.`:'Your one ferry day this year.'}`:`The first was ${fmtD(f[0].d,{month:'long',day:'numeric'})} at ${fmtT(f[0].m)}.`}</p></div>
  <ul className="sails">{sail.slice(0,8).map(d=><li key={d}><b>{fmtD(d)}</b>{f.filter(t=>t.d===d).map(t=>t.r).sort((p,q)=>/not named/.test(p)-/not named/.test(q))[0].replace('Ferry, crossing not named','Crossing not named')}</li>)}</ul></>}

const inks={night:['#102f2c','#f4ffe9','#ffd23f'],coral:['#f0502a','#fff4e6','#2a1230'],sky:['#8fd4f7','#0d2748','#f0502a']}
function Ring({ink,hot}){const per=new Map();trips.forEach(t=>{(per.get(t.d)||per.set(t.d,[]).get(t.d)).push(t)});return <svg viewBox="-182 -182 364 364" role="img" aria-label="A ring with one ray per day of the year, longer on days with more taps">
  {Array.from({length},(_,d)=>{const n=per.get(d)?.length||0,a=d/length*360;return <line key={d} x1="0" x2="0" y1="-92" y2={-92-(n?10+n*11:3)} stroke={n>=4?hot:ink} strokeWidth={n?2.1:1} opacity={n?1:.45} transform={`rotate(${a})`}/>})}
  <text textAnchor="middle" y="14" fontSize="60" className="disp" fontWeight="850" fill={ink}>{S.taps}</text><text textAnchor="middle" y="40" fontSize="18" fill={ink}>taps in {year}</text></svg>}
function Pass({go}){const [k,setK]=useState('night'),[name,setName]=useState(''),[said,setSaid]=useState(''),[bg,ink,hot]=inks[k];return <>
  <div className="pass" style={{background:bg,color:ink}}><Ring ink={ink} hot={hot}/><div className="stub"><h2>{name?`${name}’s`:'My'} transit year</h2><dl><div><dt>Days out</dt><dd>{S.days}</dd></div><div><dt>Buses met</dt><dd>{S.buses.length}</dd></div><div><dt>Weekdays in a row</dt><dd>{S.streak}</dd></div><div><dt>Top ride</dt><dd>{S.first?.replace('Route ','')}</dd></div></dl></div></div>
  <div className="copy"><h1>No one else has this ring.</h1><p>One ray per day, longer when you tapped more. It names no stops and no times, so it’s made for sharing.</p>
  <SegmentedControl className="seg paper" data-carousel-no-drag="" aria-label="Card color" value={k} onValueChange={v=>v&&setK(v)}><SegmentedControlIndicator className="seg-ind"/>{Object.keys(inks).map(n=><SegmentedControlItem key={n} className="seg-item" value={n}>{n[0].toUpperCase()+n.slice(1)}</SegmentedControlItem>)}</SegmentedControl>
  <label className="name" htmlFor="card-name">Name on the card<input id="card-name" value={name} maxLength={18} autoComplete="off" onChange={e=>setName(e.target.value)}/></label>
  <button className="btn" onClick={()=>import.meta.env.MODE==='single'?setSaid('Saving works on the real site, not in this preview.'):savePass({colors:inks[k],name}).then(()=>setSaid('Saved to your downloads.'),()=>setSaid('That didn’t save. Try once more.'))}>Save as a picture</button><p className="said" role="status">{said}</p></div></>}

// Anything draggable inside a card carries data-carousel-no-drag, or a mouse drag on it moves the card too.
const all=[['open','Start',Open],['guess','Guess your buses',Guess,()=>S.buses.length>=5],['lucky','Your bus',Lucky,()=>S.luckyTrips.length>=3],['four-card','Top route',Four,()=>S.first&&S.firstN>=5],['sky-card','Skyline',Sky],['wire','The wire',Wire,()=>S.wire>=5],['day-card','Busiest day',Day,()=>trips.filter(t=>t.d===S.busiest).length>=3],['sea','Ferries',Sea,()=>trips.some(t=>t.k==='ferry')],['pass-card','Your ring',Pass]]
export function Story({go}){
  const [cards]=useState(()=>all.filter(c=>!c[3]||c[3]()))
  const [page,setPage]=useState(1),[ctl]=useState(()=>createCarouselController())
  return <Carousel className="story" aria-label="Your year in transit" page={page} onPageChange={setPage} controller={ctl}>
    <CarouselViewport className="st-v"><CarouselContent className="st-c">{cards.map(([c,n,C],i)=><CarouselItem key={c} className={'card '+c} aria-label={n} data-on={page===i+1||undefined}><C go={go}/></CarouselItem>)}</CarouselContent></CarouselViewport>
    <div className="st-nav"><CarouselPrevious className="arrow" aria-label="Previous card">←</CarouselPrevious><CarouselIndicatorGroup className="stops" aria-label="Choose a card">{cards.map(([c,n],i)=><CarouselIndicator key={c} className="st-dot" page={i+1} aria-label={n}/>)}</CarouselIndicatorGroup><CarouselNext className="arrow" aria-label="Next card">→</CarouselNext></div>
  </Carousel>
}
