import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {definePrimitive,createChange,createViewport,createRovingFocus,spatialMove,createController,css} from '@ui-sdk/core'
import {createParts} from '@ui-sdk/react/primitive'
import {Slider,SliderControl,SliderTrack,SliderIndicator,SliderThumb} from '@ui-sdk/react/slider'
import {trips,cats,count,fmtT,fmtD,median,MON,monthStart,length,calm} from './data.js'
import {indexPlaces,placeTaps,frameOf} from './map.js'
import {project} from './geo.js'

// Fetched with the page, before any file is chosen, so opening the Map asks for nothing.
const ground=import('./places.json').then(m=>{
  const g=m.default,path=(list,close)=>{const p=new Path2D();for(const l of list){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1]);if(close)p.closePath()}return p}
  const dots=[...g.dots];for(const l of g.stops.split('\n')){const s=l.split('|');dots.push(+s[1],+s[2])}
  return {index:indexPlaces(g),water:path(g.water,true),rail:path(g.rail),ferry:path(g.ferry),dots}
})
ground.catch(()=>{})

// A map to drag, pinch and zoom. Arrow keys walk to the nearest stop on screen.
const map=definePrimitive({
  name:'year-map',
  options:{controller:'value',onViewportChange:'callback',at:'value'},
  state:()=>({viewport:{x:0,y:0,zoom:.05},focused:null}),
  live:['viewport'],
  api:context=>{
    const change=createChange(context)
    const viewport=createViewport(context,{key:'viewport',surface:()=>context.element('frame'),set:(v,d)=>change('viewport',v,d),minZoom:()=>.012,maxZoom:()=>1.6,message:()=>'Zoomed'})
    return {
      viewport,fit:(r,padding={top:44,left:44,right:44,bottom:92})=>viewport.fit(r,{padding,maxZoom:.5}),zoomBy:f=>viewport.zoomBy(f),
      roving:createRovingFocus(context,{slot:'stop',key:'focused',move:spatialMove({rect:(_el,key)=>{const [x,y]=context.options().at(key);return{left:x,right:x,top:y,bottom:y}}})}),
    }
  },
  slots:slot=>({
    root:slot({}),
    frame:slot({
      attrs:()=>({style:css({position:'relative',overflow:'clip','touch-action':'none'})}),
      on:{
        wheel:(e,{api})=>{if(e.ctrlKey||e.metaKey)api.viewport.wheel(e)},
        pointerdown:(e,{api})=>api.viewport.pointerdown(e),
        keydown:(e,{api})=>{api.viewport.keydown(e)},
      },
    }),
    stop:slot({
      props:{value:'string'},
      attrs:(s,part)=>({type:'button',tabindex:part.api.roving.tabIndex(s,part)}),
      on:{
        keydown:(e,{el,api})=>api.roving.keydown(e,el),
        focus:(_e,{el,key,api,context})=>{if(el.matches(':focus-visible')){const [x,y]=context.options().at(key);api.viewport.reveal({left:x,right:x,top:y,bottom:y},{padding:60})}},
      },
      bind:(el,part)=>part.api.roving.bind(el,part),
    }),
  }),
})
const {Root,Frame,Stop}=createParts(map,{root:'div',frame:'div',stop:'button'})

const NAMES=[ // name, longitude, latitude, how close to zoom before it shows, kind
  ['Seattle',-122.333,47.606,0,'city'],['Tacoma',-122.45,47.25,0,'city'],['Everett',-122.2,47.979,0,'city'],['Bellevue',-122.19,47.61,.022,'city'],['Bremerton',-122.64,47.567,.022,'city'],['Lynnwood',-122.31,47.82,.03,'city'],['Redmond',-122.12,47.675,.03,'city'],['Renton',-122.21,47.48,.03,'city'],['Kent',-122.235,47.381,.03,'city'],['Federal Way',-122.32,47.31,.03,'city'],
  ['Puget Sound',-122.44,47.72,.018,'sea'],['Elliott Bay',-122.375,47.605,.06,'sea'],['Lake Washington',-122.262,47.62,.05,'sea'],['Lake Union',-122.334,47.639,.1,'sea'],
  ['Ballard',-122.384,47.672,.09,'hood'],['Fremont',-122.35,47.654,.12,'hood'],['Queen Anne',-122.358,47.637,.12,'hood'],['Capitol Hill',-122.315,47.625,.12,'hood'],['U District',-122.31,47.663,.12,'hood'],['West Seattle',-122.387,47.565,.09,'hood'],['Beacon Hill',-122.31,47.568,.12,'hood'],['Columbia City',-122.287,47.56,.12,'hood'],['Northgate',-122.327,47.708,.09,'hood'],['Bainbridge Island',-122.54,47.65,.045,'hood'],['Vashon Island',-122.47,47.43,.045,'hood'],['Mercer Island',-122.225,47.565,.06,'hood'],
].map(([n,a,b,z,k])=>[n,...project(a,b),z,k])
const PAINT=['land','water','grain','rail','ferry','sea','hood','ink','thread'],FONT="'Overpass Variable',Overpass,system-ui,sans-serif"
const radius=n=>n?Math.min(30,5+2.1*Math.sqrt(n)):0
const last=()=>trips.at(-1).d

export function MapView(props){
  const [g,setG]=useState(null),[bad,setBad]=useState(false)
  useEffect(()=>{let on=true;ground.then(x=>on&&setG(x),()=>on&&setBad(true));return()=>{on=false}},[])
  const placed=useMemo(()=>g&&placeTaps(trips,g.index),[g])
  if(!placed)return <div className="wrap mapv"><p className="read" role="status">{bad?'The map didn’t load. Reload the page to try again.':'Unfolding the map…'}</p></div>
  if(!placed.taps.length)return <div className="wrap mapv"><div className="head"><h1>No stops to map</h1></div><Missing {...placed} mine={props.mine}/></div>
  return <Sound g={g} {...props} placed={placed}/>
}

function Missing({noStop,unknown,missing,mine}){
  if(!missing)return <p className="note">All {trips.length} taps are on the map.</p>
  const sum=l=>l.reduce((a,x)=>a+x[1],0),list=l=>l.map(([n,k])=>`${n} (${k})`).join(', ')
  return <details className="gone"><summary>{missing} of {trips.length} taps {missing===1?'isn’t':'aren’t'} on the map</summary>
    {noStop.length>0&&<p><b>{sum(noStop)} came with no stop in {mine?'your':'the'} file:</b> {list(noStop)}</p>}
    {unknown.length>0&&<p><b>{sum(unknown)} named a stop the state’s list doesn’t have:</b> {list(unknown)}</p>}
  </details>
}

function Sound({g,placed,mine}){
  const {taps,stops}=placed,LAST=last(),START=taps[0].d
  const [ctl]=useState(()=>createController()),[day,setDay]=useState(LAST),[play,setPlay]=useState(false),[pick,setPick]=useState(stops[0].key)
  const box=useRef(),canvas=useRef(),layer=useRef(),view=useRef({x:0,y:0,zoom:.05}),raf=useRef(0),scene=useRef({}),paint=useRef(null)
  const where=useMemo(()=>new Map(stops.map(s=>[s.key,s])),[stops])
  const seen=useMemo(()=>taps.filter(t=>t.d<=day),[taps,day]),n=useMemo(()=>new Map(count(seen,t=>t.p)),[seen])
  const tint=useMemo(()=>new Map(stops.map(s=>[s.key,count(taps.filter(t=>t.p===s.key),t=>t.c)[0][0]])),[stops,taps])
  // One tap to the next on the same day.
  const threads=useMemo(()=>{const o=[];taps.forEach((t,i)=>{const q=taps[i-1];if(q&&q.d===t.d&&q.p!==t.p)o.push([t.d,where.get(q.p),where.get(t.p)])});return o},[taps,where])
  const here=seen.filter(t=>t.p===pick),spot=where.get(pick)
  scene.current={n,day,play,threads,pick,stops}

  const draw=useCallback(()=>{
    raf.current=0
    const c=canvas.current;if(!c)return
    const {x,y,zoom:z}=view.current,w=c.clientWidth,h=c.clientHeight,k=Math.min(2,devicePixelRatio||1),q=c.getContext('2d'),s=scene.current
    if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}
    if(!paint.current){const p=document.createElement('i');box.current.append(p);paint.current=Object.fromEntries(PAINT.map(n=>{p.style.color=`var(--${n})`;return[n,getComputedStyle(p).color]}));p.remove()}
    const P=paint.current
    layer.current.style.setProperty('--x',x+'px');layer.current.style.setProperty('--y',y+'px');layer.current.style.setProperty('--z',z)
    q.setTransform(k,0,0,k,0,0);q.fillStyle=P.land;q.fillRect(0,0,w,h)
    q.setTransform(k*z,0,0,k*z,k*x,k*y);q.fillStyle=P.water;q.fill(g.water,'evenodd')
    q.lineJoin=q.lineCap='round';q.strokeStyle=P.ferry;q.lineWidth=1.6/z;q.setLineDash([1/z,6/z]);q.stroke(g.ferry);q.setLineDash([])
    q.strokeStyle=P.rail;q.lineWidth=2.4/z;q.stroke(g.rail)
    q.setTransform(k,0,0,k,0,0);q.fillStyle=P.grain
    const d=Math.max(1.1,Math.min(4,z*22));for(let i=0;i<g.dots.length;i+=2){const a=g.dots[i]*z+x,b=g.dots[i+1]*z+y;if(a>-4&&b>-4&&a<w+4&&b<h+4)q.fillRect(a-d/2,b-d/2,d,d)}
    q.strokeStyle=P.thread
    for(const [when,a,b] of s.threads){if(when>s.day)break;const fresh=s.play&&when>s.day-6,ax=a.x*z+x,ay=a.y*z+y,bx=b.x*z+x,by=b.y*z+y
      q.globalAlpha=fresh?.95:.16;q.lineWidth=fresh?2.6:1.5;q.beginPath();q.moveTo(ax,ay);q.quadraticCurveTo((ax+bx)/2-(by-ay)*.16,(ay+by)/2+(bx-ax)*.16,bx,by);q.stroke()}
    q.globalAlpha=1
    // Names go where nothing else is: busy stops first, then places.
    const used=[[w-265,h-60,w,h]],free=r=>!used.some(o=>r[0]<o[2]&&r[2]>o[0]&&r[1]<o[3]&&r[3]>o[1])
    const on=s.stops.map(t=>[t,t.x*z+x,t.y*z+y,radius(s.n.get(t.key))]).filter(([,a,b,r])=>r&&a>-30&&b>-30&&a<w+30&&b<h+30)
    on.forEach(([,a,b,r])=>used.push([a-r,b-r,a+r,b+r]))
    q.textBaseline='middle';q.lineWidth=4;q.lineJoin='round'
    q.font=`650 15px ${FONT}`
    on.sort((a,b)=>(b[0].key===s.pick)-(a[0].key===s.pick)).slice(0,60).forEach(([t,a,b,r])=>{const m=q.measureText(t.name).width+4
      for(const left of[a+r+6,a-r-6-m]){const rect=[left-2,b-11,left+m,b+11];if(rect[0]<4||rect[2]>w-4||!free(rect))continue;used.push(rect);q.strokeStyle=P.land;q.strokeText(t.name,left,b);q.fillStyle=P.ink;q.fillText(t.name,left,b);break}})
    for(const [name,ux,uy,least,kind] of NAMES){if(z<least||(kind==='hood'&&z>.7))continue;q.font=kind==='sea'?`italic 500 15px ${FONT}`:kind==='city'?`750 17px ${FONT}`:`650 15px ${FONT}`
      const a=ux*z+x,b=uy*z+y,m=q.measureText(name).width/2+3,rect=[a-m,b-10,a+m,b+10];if(!free(rect)||rect[2]<0||rect[0]>w)continue;used.push(rect)
      if(kind!=='sea'){q.strokeStyle=P.land;q.strokeText(name,a-m+3,b)}q.fillStyle=P[kind==='sea'?'sea':'hood'];q.fillText(name,a-m+3,b)}
  },[g])
  const queue=useCallback(()=>{raf.current||=requestAnimationFrame(draw)},[draw])
  const move=useCallback(v=>{view.current=v;queue()},[queue])
  const home=useCallback(()=>ctl.fit(frameOf(stops,.92)),[ctl,stops]),all=()=>ctl.fit(frameOf(stops))
  useLayoutEffect(()=>{let w=0;const ro=new ResizeObserver(()=>{const c=canvas.current.clientWidth;if(c!==w){w=c;home()}queue()});ro.observe(canvas.current);return()=>ro.disconnect()},[home,queue])
  useEffect(()=>{const again=()=>{paint.current=null;queue()},m=matchMedia('(prefers-color-scheme: dark)');m.addEventListener('change',again);const mo=new MutationObserver(again);mo.observe(document.documentElement,{attributeFilter:['data-theme']});document.fonts?.ready.then(queue);return()=>{m.removeEventListener('change',again);mo.disconnect();cancelAnimationFrame(raf.current);raf.current=0}},[queue])
  useEffect(queue)
  useEffect(()=>{if(!play)return;const id=setInterval(()=>setDay(d=>Math.min(LAST,d+2)),60);return()=>clearInterval(id)},[play,LAST])
  useEffect(()=>{if(play&&day>=LAST)setPlay(false)},[play,day,LAST])
  const fresh=new Set(play&&!calm()?seen.filter(t=>t.d>day-4).map(t=>t.p):[])
  const title=`${mine?'You':'They'} got on at ${n.size} ${n.size===1?'place':'places'}${day<LAST?` by ${fmtD(day)}`:''}.`
  return <div className="wrap mapv">
    <div className="head">{mine?<h1>{title}</h1>:<h2 className="h">{title}</h2>}<p>Bigger circle, more taps. A line joins one tap to the next on the same day. ORCA records where you get on, not where you get off.</p></div>
    <ul className="legend">{Object.entries(cats).filter(([k])=>[...tint.values()].includes(k)).map(([k,c])=><li key={k}><i style={{background:`var(${c.v})`}}/>{c.name}</li>)}<li><i className="speck"/>Every other stop</li></ul>
    <div className="map-grid">
      {/* A press may turn into a drag, so the frame hears the click and finds the stop under it. */}
      <Root className="map-root" controller={ctl} at={k=>{const s=where.get(k);return s?[s.x,s.y]:[0,0]}} onViewportChange={move}>
        <Frame className="map-frame" ref={box} onClick={e=>{const el=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.dataset.at);if(el)setPick(el.dataset.at)}} aria-label="Map of the stops. Drag to move. Plus and minus zoom, arrow keys go from stop to stop." role="group">
          <canvas ref={canvas} aria-hidden="true"/>
          <div className="map-stops" ref={layer}>{stops.map((s,i)=>{const c=n.get(s.key)||0,r=radius(c);return <Stop key={s.key} value={s.key} data-stop={s.name} data-at={s.key} hidden={!c} aria-pressed={pick===s.key} aria-label={`${s.name}, ${c} ${c===1?'tap':'taps'}`} onClick={()=>setPick(s.key)}
            className={'stop'+(fresh.has(s.key)?' fresh':'')} style={{'--sx':s.x,'--sy':s.y,width:2*r,height:2*r,zIndex:pick===s.key?999:i+1,background:`var(${cats[tint.get(s.key)].v})`}}/>})}</div>
        </Frame>
        <div className="zoom"><button aria-label="Zoom in" onClick={()=>ctl.zoomBy(1.5)}>+</button><button aria-label="Zoom out" onClick={()=>ctl.zoomBy(1/1.5)}>−</button><button className="txt" onClick={home}>Most taps</button><button className="txt" onClick={all}>All</button></div>
      </Root>
      <aside className="side" aria-live={play?'off':'polite'}>
        <h2>{spot.name}</h2>
        {here.length?<><p className="num">{here.length}</p><p>{here.length===1?'tap':'taps'} by {fmtD(day)}</p>
        <dl><dt>Usual time</dt><dd>{fmtT(median(here.map(t=>t.m)))}</dd><dt>First tap</dt><dd>{fmtD(here[0].d)}</dd><dt>Routes</dt><dd>{count(here,t=>t.r).map(([r,k])=>`${r} (${k})`).join(', ')}</dd></dl></>:<p>No taps here by {fmtD(day)}.</p>}
      </aside>
    </div>
    <div className="scrub">
      <button className="btn" onClick={()=>{if(!play&&day>=LAST)setDay(Math.max(0,START-1));setPlay(!play)}}>{play?'Pause':'Play the year'}</button>
      <Slider className="sl" value={day} min={0} max={length-1} step={1} largeStep={7} format={v=>fmtD(v)} onValueChange={v=>{setPlay(false);setDay(v)}}>
        <SliderControl className="sl-c"><SliderTrack className="sl-t"><SliderIndicator className="sl-i"/><SliderThumb className="sl-h" aria-label="Day of the year"/></SliderTrack></SliderControl>
        <div className="months" aria-hidden="true">{MON.map((m,i)=><span key={m} style={{left:monthStart(i)/(length-1)*100+'%'}}>{m[0]}</span>)}</div>
      </Slider>
      <output>{fmtD(day)}<br/><b>{seen.length}</b> {seen.length===1?'tap':'taps'}</output>
    </div>
    <Missing {...placed} mine={mine}/>
    <p className="note">Stops, shoreline, rail and ferry lines: Washington State Department of Transportation. The map came with this page, so nothing about {mine?'your':'a rider’s'} trips is looked up anywhere.</p>
  </div>
}
