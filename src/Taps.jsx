import React,{useLayoutEffect,useMemo,useRef,useState} from 'react'
import {definePrimitive,createChange,createLasso,createRovingFocus,spatialMove,live,css,selects} from '@ui-sdk/core'
import {solveSpring} from '@ui-sdk/core/gesture'
import {createParts} from '@ui-sdk/react/primitive'
import {SegmentedControl,SegmentedControlIndicator,SegmentedControlItem} from '@ui-sdk/react/segmented-control'
import {trips,cats,S,MON,MONTH,monthStart,date,count,fmtT,fmtD,median,describe,length} from './data.js'

// A board of taps: drag to lasso, arrows walk to the nearest dot on screen.
const board=definePrimitive({
  name:'tap-board',
  options:{onSelectedChange:'callback',onFocusedChange:'callback',at:'value'},
  state:()=>({selected:[],focused:null,lasso:null}),
  live:['lasso'],
  api:context=>{
    const change=createChange(context)
    const set=(keys,details)=>change('selected',keys,details)
    return {
      lasso:createLasso(context,{slot:'dot',draft:'lasso',selected:()=>context.store.get().selected,set,message:n=>`${n} taps selected`}),
      roving:createRovingFocus(context,{slot:'dot',key:'focused',move:spatialMove({rect:(el,key)=>{const p=context.options().at(key);return{left:p[0],right:p[0],top:p[1],bottom:p[1]}}})}),
      toggle(key){const s=context.store.get().selected;set(s.length===1&&s[0]===key?[]:[key],{reason:'item-press'})},
    }
  },
  slots:slot=>({
    root:slot({
      attrs:()=>({style:css({position:'relative','touch-action':'none','user-select':'none'})}),
      on:{pointerdown:(e,{el,api})=>{if(e.button===0)api.lasso.pointerdown(e,el)}},
    }),
    lasso:slot({attrs:()=>({'aria-hidden':'true'}),live:live((s,{api})=>({style:api.lasso.style(s)}))}),
    dot:slot({
      props:{value:'string'},
      attrs:(s,part)=>({type:'button',tabindex:part.api.roving.tabIndex(s,part),'aria-pressed':String(s.selected.includes(part.key))}),
      live:live((s,{key,api})=>({'data-lassoed':api.lasso.touches(s,key)?'':undefined})),
      press:({api,key})=>api.toggle(key),
      on:{keydown:(e,{el,api})=>api.roving.keydown(e,el)},
      bind:(el,part)=>part.api.roving.bind(el,part),
    }),
  }),
})
const {Root,Lasso,Dot}=createParts(board,{root:'div',lasso:'div',dot:'button'})

// The spring every dot travels on, sampled into a CSS easing.
const spring=solveSpring(.42,.74,-1,0)
const ease=`linear(${Array.from({length:41},(_,i)=>(1+spring.position(i*22)).toFixed(3)).join(',')})`

const views={
  week:['Calendar',()=>`${S.days} days had a tap. ${MONTH(S.topMonth)} was the busiest month.`],
  clock:['Clock',()=>S.am!=null&&S.pm!=null?`Two rushes: around ${fmtT(S.am)} and around ${fmtT(S.pm)}.`:`Your middle tap of the day was at ${fmtT(median(trips.map(t=>t.m)))}.`],
  route:['Route',()=>`${S.routes[0][0]} took ${S.routes[0][1]} of ${S.taps} taps.`],
  coach:['Bus',()=>`${S.buses.length} different buses. ${S.once} of them only once.`],
}
function layout(view,w,h){
  const at={},labels=[],small=w<620
  let dot=small?6:9
  if(view==='week'){
    const seen={},off=(date(0).getDay()+6)%7,most=count(trips,t=>t.d)[0][1]
    if(!small){
      const L=40,top=26,cw=(w-L)/54,rh=(h-top-8)/7;dot=Math.min(9,cw-3);const st=Math.min(dot+1,(rh-dot)/most+1)
      trips.forEach(t=>{const wd=(date(t.d).getDay()+6)%7,wk=Math.floor((t.d+off)/7),n=seen[t.d]=(seen[t.d]??-1)+1
        at[t.id]=[L+cw*(wk+.5),top+rh*(wd+1)-dot/2-4-n*st]})
      ;['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach((n,i)=>labels.push([n,0,top+rh*(i+1)-10,'l'],['',L,top+rh*(i+1),'rule']))
      MON.forEach((n,i)=>labels.push([n,L+cw*Math.floor((monthStart(i)+off)/7),8,'l']))
    }else{
      const L=34,cw=(w-L)/31,rh=(h-20)/12,st=Math.min(dot+.5,(rh-dot)/most+1)
      trips.forEach(t=>{const D=date(t.d),n=seen[t.d]=(seen[t.d]??-1)+1
        at[t.id]=[L+cw*(D.getDate()-.5),20+rh*(D.getMonth()+1)-dot/2-3-n*st]})
      MON.forEach((n,i)=>labels.push([n,0,20+rh*(i+1)-9,'l'],['',L,20+rh*(i+1),'rule']))
      ;[1,10,20,31].forEach(n=>labels.push([n,L+cw*(n-.5),8,'c']))
    }
  }
  if(view==='clock'){
    const cx=w/2,cy=h/2,R=Math.min(small?w-96:w,h-54)/2,r=d=>R*(.2+.8*d/(length-1))
    trips.forEach(t=>{const a=t.m/1440*2*Math.PI-Math.PI/2;at[t.id]=[cx+r(t.d)*Math.cos(a),cy+r(t.d)*Math.sin(a)]})
    dot=small?6:8
    ;[0,90,181,273,length-1].forEach(d=>labels.push(['',cx,cy,'ring',r(d)]))
    ;[['Jan',0],['Apr',90],['Jul',181],['Oct',273]].forEach(([n,d])=>labels.push([n,cx,cy-r(d)-8,'c']))
    labels.push(['Midnight',cx,cy-R-14,'c'],['Noon',cx,cy+R+15,'c'],['6 AM',cx+R+4,cy-14,small?'r':'l'],['6 PM',cx-R-4,cy-14,small?'l':'r'])
  }
  if(view==='route'){
    const g=S.routes.slice(0,8),rest=new Set(S.routes.slice(8).map(x=>x[0]));const groups=[...g.map(([r,n])=>[r,n,t=>t.r===r]),...(rest.size?[[`${rest.size} more routes`,0,t=>rest.has(t.r)]]:[])]
    const L=small?0:Math.min(330,Math.max(150,30+7.4*Math.max(...groups.map(g=>g[0].length)))),lab=small?18:0;let p,cols;dot=(small?6:11)+1
    do{dot--;p=dot+(small?2:3);cols=Math.floor((w-L)/p)}while(dot>2&&groups.reduce((a,x)=>a+Math.ceil(trips.filter(x[2]).length/cols)*p+lab+4,0)>h)
    const lines=groups.map(x=>Math.ceil(trips.filter(x[2]).length/cols)),gap=(h-lines.reduce((a,b)=>a+b,0)*p-lab*groups.length)/groups.length
    let y=Math.min(gap,30)/2
    groups.forEach(([n,,f],i)=>{const ts=trips.filter(f);labels.push([<>{n} <b>{ts.length}</b></>,0,small?y+8:y+p*lines[i]/2,'l'])
      ts.forEach((t,j)=>{at[t.id]=[L+p*(j%cols+.5),y+lab+p*(Math.floor(j/cols)+.5)]});y+=lab+p*lines[i]+Math.min(gap,30)})
  }
  if(view==='coach'){
    if(!S.buses.length)return{at,labels,dot};const none=trips.filter(t=>!t.b),H=h-46,c=Math.sqrt(w*H/S.buses.length)*.96,cols=Math.floor(w/c),cw=w/cols,rows=Math.ceil(S.buses.length/cols),rh=H/rows
    dot=small?6:8
    S.buses.forEach(([b,n],i)=>{const cx=cw*(i%cols+.5),cy=rh*(Math.floor(i/cols)+.5)-(n>5?4:0)
      trips.filter(t=>t.b===b).forEach((t,j)=>{const a=j*2.39996,r=(dot*.62)*Math.sqrt(j+(n>1?.6:0));at[t.id]=[cx+r*Math.cos(a),cy+r*Math.sin(a)]})
      if(!small&&i<8)labels.push([b,cx,cy+31,'c'])})
    const p=Math.min(dot+3,w/Math.max(1,none.length));none.forEach((t,j)=>at[t.id]=[p*(j+.5),h-dot]);if(none.length)labels.push([`${none.length} taps with no bus number`,0,h-dot*2-10,'l'])
  }
  return {at,labels,dot}
}
export function Taps({mine,go}){
  const ref=useRef(),[size,setSize]=useState([0,0]),[view,setView]=useState('clock'),[sel,setSel]=useState([]),[hot,setHot]=useState(null)
  useLayoutEffect(()=>{const el=ref.current,ro=new ResizeObserver(()=>setSize([el.clientWidth,el.clientHeight]));ro.observe(el);return()=>ro.disconnect()},[])
  const [w,h]=size,L=useMemo(()=>w?layout(view,w,h):{at:{},labels:[],dot:8},[view,w,h])
  const picked=useMemo(()=>{const s=new Set(sel);return sel.length?trips.filter(t=>s.has(t.id)):trips},[sel])
  const top=count(picked,t=>t.r).slice(0,3),busy=count(picked,t=>new Date(date(t.d)).getDay())[0]
  const hotTrip=hot&&trips.find(t=>t.id===hot)
  return <div className="wrap taps">
    <div className="head">
      {mine?<h1>{views[view][1]()}</h1>:<h2 className="h">{views[view][1]().replace('Your','Their')}</h2>}
      <SegmentedControl className="seg paper" aria-label="Group the dots" value={view} onValueChange={v=>v&&setView(v)}>
        <SegmentedControlIndicator className="seg-ind"/>
        {Object.entries(views).filter(([k])=>k!=='coach'||S.buses.length).map(([k,[n]])=><SegmentedControlItem className="seg-item" key={k} value={k}>{n}</SegmentedControlItem>)}
      </SegmentedControl>
    </div>
    <ul className="legend">{Object.entries(cats).map(([k,c])=><li key={k}><i style={{background:`var(${c.v})`}}/>{c.name}</li>)}</ul>
    <div className="board" ref={ref}>
      <Root className="board-in" aria-label="Every tap of the year" role="group" at={k=>L.at[k]||[0,0]} onSelectedChange={setSel}
        onPointerOver={e=>setHot(e.target.dataset.id||null)} onFocus={e=>setHot(e.target.dataset.id||null)} onPointerLeave={()=>setHot(null)}>
        {L.labels.map(([t,x,y,k,r],i)=>k==='rule'?<hr key={view+i} style={{left:x,top:y,right:0}}/>:k==='ring'?<b key={view+i} className="ring" style={{left:x-r,top:y-r,width:2*r,height:2*r}}/>:<span key={view+i} className={'lab '+k} style={{left:x,top:y}}>{t}</span>)}
        {w>0&&trips.map(t=>{const p=L.at[t.id];return <Dot key={t.id} value={t.id} data-id={t.id} aria-label={describe(t)} className={'dot'+(sel.length&&!sel.includes(t.id)?' dim':'')}
          style={{width:L.dot,height:L.dot,background:`var(${cats[t.c].v})`,transform:`translate(${(p[0]-L.dot/2).toFixed(1)}px,${(p[1]-L.dot/2).toFixed(1)}px)`,transitionDelay:`${t.i*.7}ms`,transitionTimingFunction:ease}}/>})}
        <Lasso className="lasso"/>
      </Root>
    </div>
    <p className="read" aria-live="polite">{hotTrip?describe(hotTrip):sel.length?'Showing only the taps you picked.':'Drag a box around any dots, or point at one.'}</p>
    <dl className="facts">
      <div><dt>{sel.length?'Picked':'All taps'}</dt><dd>{picked.length}</dd></div>
      <div><dt>Middle tap time</dt><dd>{fmtT(median(picked.map(t=>t.m)))}</dd></div>
      <div><dt>First to last day</dt><dd>{fmtD(picked[0].d)} to {fmtD(picked.at(-1).d)}</dd></div>
      <div><dt>Most on</dt><dd>{['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'][busy[0]]}</dd></div>
      <div className="wide"><dt>Top routes</dt><dd>{top.map(([r,n])=>`${r} (${n})`).join(', ')}</dd></div>
    </dl>
    <button className="btn on" onClick={()=>go('story')}>{mine?'See your year as a story':'See their year as a story'}</button>
  </div>
}
