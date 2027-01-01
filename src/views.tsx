import { useEffect, useRef, useState } from 'react'
import type { Snapshot, Pc, HistoryRow, DiamondRow, Request, Mutate, ImageItem } from './types'
import { Panel, Toggle, Sheet, RoutineButton } from './components'
import { configuredCommands, historyDay } from './reports'
import PushSettings from './PushSettings'

export function Characters({pc, state, busy, mutate, openErrors, resetFilters}: {pc: Pc; state: Snapshot; busy: boolean; mutate: Mutate; openErrors: () => void; resetFilters: () => void}) {
  const [accountMenu,setAccountMenu]=useState(false)
  const resetButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    function onKeyDown(e:KeyboardEvent) {
      if(e.key!=='F1'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!document.hasFocus())return
      e.preventDefault()
      if(e.repeat||e.isComposing||document.querySelector('dialog[open]'))return
      if(e.target instanceof Element&&e.target.closest('input:not([type="checkbox"]):not([type="radio"]),textarea,select,[contenteditable]:not([contenteditable="false"])'))return
      resetButton.current?.click()
    }
    window.addEventListener('keydown',onKeyDown)
    return()=>window.removeEventListener('keydown',onKeyDown)
  },[])
  const all = pc.characters.length > 0 && pc.characters.every(n => pc.selected.includes(n))
  const change = (names: string[]) => void mutate({action:'select',pc:pc.id,names})
  return <Panel title="캐릭터 상태" className="characters-panel" action={<span className="muted small">{pc.selected.length}/{pc.characters.length} 선택</span>}>
    <div className="character-controls">
      <label className="check-label"><input type="checkbox" checked={all} disabled={busy || !pc.online || !pc.characters.length} onChange={e => change(e.target.checked ? pc.characters : [])}/>전체 선택</label>
      <RoutineButton className="compact" label="계정 갱신" disabled={busy} onRun={()=>{if(pc.online)void mutate({action:'account',pc:pc.id},'계정 요청')}} onMenu={()=>setAccountMenu(true)}/>
      <button ref={resetButton} type="button" title="오류 표시 초기화 (F1)" aria-keyshortcuts="F1" className="compact" disabled={busy} onClick={async()=>{if(await mutate({action:'reset',pc:pc.id},'오류 표시 초기화'))resetFilters()}}>Reset</button>
    </div>
    {accountMenu&&<Sheet title="계정 갱신" subtitle={pc.id} close={()=>setAccountMenu(false)}>
      <button type="button" className="sheet-action primary" disabled={busy} onClick={async()=>{await mutate({action:'account',pc:pc.id,all:true},'전체 PC 계정 요청');setAccountMenu(false)}}>전체 PC 실행</button>
      <button type="button" className="sheet-action" disabled={busy||!pc.online} onClick={async()=>{if(await mutate({action:'account',pc:pc.id},'계정 요청'))setAccountMenu(false)}}>현재 PC 실행</button>
    </Sheet>}
    <div className="character-list">
    <div className="character-table-head" aria-hidden="true"><span>캐릭터</span><span>최근 시각</span><span>현재 상태</span><span>미해결 오류</span></div>
    {!pc.characters.length && <div className="empty">{pc.online ? '캐릭터 정보가 없습니다. 계정 갱신을 눌러 주세요.' : 'PC가 연결되어 있지 않습니다.'}</div>}
    {pc.characters.map(name => {
      const errors = state.errors.filter(r => r[1]===pc.id && r[2]===name)
      const log = pc.logs[name]
      return <div className="character" key={name}>
        <label className="check-label character-name"><input aria-label={name+' 실행 대상 선택'} type="checkbox" checked={pc.selected.includes(name)} disabled={busy || !pc.online} onChange={e => change(e.target.checked ? [...pc.selected,name] : pc.selected.filter(n=>n!==name))}/><strong>{name}</strong></label>
        <div className="character-info character-status-lines">
          <div className="character-latest"><span>{log?.message || '대기'}</span><small>{log?.time?.slice(-5) || '—'}</small></div>
          {errors.length>0 && <button type="button" className="text-button error-text character-unresolved" onClick={openErrors}>⚠ {errors[0][5] || '확인 필요'} (미해결{errors.length>1?' '+errors.length+'건':''})</button>}
        </div>
      </div>
    })}
    </div>
  </Panel>
}

export function StatusControls({pc,state,busy,mutate,request,desktop,openInterval}: {pc: Pc; state: Snapshot; busy: boolean; mutate: Mutate; request: Request; desktop: boolean; openInterval: () => void}) {
  const [statusMenu,setStatusMenu]=useState(false)
  const [pushMenu,setPushMenu]=useState(false)
  return <Panel title="서버 제어" className="server-controls" action={<div className="push-controls">{!desktop&&<button type="button" className="compact" disabled={busy} onClick={()=>setPushMenu(true)}>모바일 알림</button>}<span className={'connection-tag ' + (pc.online ? 'online' : '')}>{pc.online ? 'PC 연결' : '미접속'}</span></div>}>
    <div className="status-controls">
      <RoutineButton className={'toggle '+(pc.status?'on':'off')} pressed={!!pc.status} label={<><span>상태 확인</span><strong>{pc.status?'ON':'OFF'}</strong></>} disabled={busy} onRun={()=>void mutate({action:'status',pc:pc.id,enabled:!pc.status})} onMenu={()=>setStatusMenu(true)}/>
      <button type="button" className="interval" disabled={busy} onClick={openInterval}>{pc.interval}분 <span>설정</span></button>
      <Toggle label="PC 알림" enabled={state.alerts} disabled={busy} onClick={() => void mutate({action:'alerts',enabled:!state.alerts})}/>
    </div>
    {!desktop&&pushMenu&&<PushSettings request={request} close={()=>setPushMenu(false)}/>}
    {statusMenu&&<Sheet title="상태 확인" subtitle={pc.id} close={()=>setStatusMenu(false)}>
      <button type="button" className="sheet-action primary" disabled={busy} onClick={async()=>{if(await mutate({action:'status',pc:pc.id,all:true,enabled:true},'전체 PC 상태 확인 ON'))setStatusMenu(false)}}>전체 PC ON</button>
      <button type="button" className="sheet-action" disabled={busy} onClick={async()=>{if(await mutate({action:'status',pc:pc.id,all:true,enabled:false},'전체 PC 상태 확인 OFF'))setStatusMenu(false)}}>전체 PC OFF</button>
    </Sheet>}
    <p className="next-time">다음 확인 <strong>{pc.status?.[0] || '—'}</strong>{pc.status && <span> · {pc.status[1]==='status_check_button' ? 'Status Check' : pc.status[1]}</span>}</p>
  </Panel>
}
type HistoryData = {records: HistoryRow[]; truncated: boolean; names?: string[]; routines?: string[]}
export function HistoryDate({day,today,setDay}: {day:string;today:string;setDay:(day:string)=>void}) {
  const min=new Date(today+'T12:00:00Z');min.setUTCDate(min.getUTCDate()-29)
  return <><input aria-label="이력 날짜" type="date" value={historyDay(day,today)} min={min.toISOString().slice(0,10)} max={today} onChange={e=>setDay(e.target.value===today?'':e.target.value)}/><button type="button" onClick={()=>setDay('')}>오늘</button></>
}
export function History({state,pc,request,mutate,busy,compact = false, historyName, setHistoryName, routine, setRoutine, day, setDay}: {state: Snapshot; pc: Pc; request: Request; mutate: Mutate; busy: boolean; compact?: boolean; historyName: string; setHistoryName: (name: string) => void; routine:string; setRoutine:(name:string)=>void; day:string; setDay:(day:string)=>void}) {
  const [result,setResult]=useState<{key:string;data?:HistoryData;error?:string}|null>(null)
  const [all,setAll]=useState(false)
  const [failures,setFailures]=useState(false)
  const [limit,setLimit]=useState(100)
  const [refresh,setRefresh]=useState(0)
  const requestDay=historyDay(day,state.today)
  const scopePc=all?'':pc.id
  const queryKey=JSON.stringify([requestDay,scopePc,historyName,routine])
  const data=result?.key===queryKey?result.data:null
  const error=result?.key===queryKey?result.error:''
  useEffect(() => {
    let active=true
    void request<HistoryData>({action:'history',day:requestDay,...(scopePc?{pc:scopePc}:{}),name:historyName,routine})
      .then(data=>{if(active&&data)setResult({key:queryKey,data})})
      .catch(e=>{if(active)setResult({key:queryKey,error:String(e.message||e)})})
    return ()=>{active=false}
  },[request,requestDay,scopePc,historyName,routine,queryKey,state.historyRev,refresh])
  const rows=(data?.records||[]).filter(r=>(!scopePc||r[1]===scopePc)&&(!historyName||r[2]===historyName)&&(!routine||r[3]===routine)&&(!failures||state.failureResults.includes(r[4])))
  const names=[...new Set([...pc.characters,...(!all?(data?.names??(data?.records||[]).filter(r=>r[1]===pc.id).map(r=>r[2])):[]),...(historyName?[historyName]:[])])]
  const routines=[...new Set([...configuredCommands(pc),...(data?.routines??(data?.records||[]).map(r=>r[3])),...(routine?[routine]:[])])]
  const activeErrors = state.errors.filter(r=>(all || r[1]===pc.id) && (!historyName || r[2]===historyName) && (!routine || r[3]===routine))
  const missing = !compact&&routine&&!historyName&&!all&&requestDay===state.today&&(pc.accountKnown??pc.online)&&data&&!data.truncated
    ?pc.characters.filter(name=>!data.records.some(r=>r[2]===name&&r[3]===routine)):[]
  return <Panel className="history-panel" title={compact?'상세 실행 이력':'실행 이력'} action={<button className="compact" type="button" onClick={()=>setRefresh(n=>n+1)}>갱신</button>}>
    <div className="history-filters">
    <div className="history-tools"><HistoryDate day={day} today={state.today} setDay={setDay}/>
      <button type="button" className={all?'active':''} onClick={()=>{setHistoryName('');setAll(v=>!v)}}>{all?'전체 PC':pc.id}</button>
      <button type="button" className={failures?'active':''} onClick={()=>setFailures(v=>!v)}>실패만</button>
    </div>
    <label className="field">캐릭터별 실행 이력<select value={historyName} onChange={e=>{setAll(false);setLimit(100);setHistoryName(e.target.value)}}><option value="">전체 캐릭터</option>{names.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
    {(!compact||routine)&&<label className="field">루틴<select aria-label="루틴" value={routine} onChange={e=>{setLimit(100);setRoutine(e.target.value)}}><option value="">전체 루틴</option>{routines.map(name=><option key={name} value={name}>{name==='status_check_button'?'Status Check':name}</option>)}</select></label>}
    </div>
    <div className="history-content">
    {activeErrors.length>0 && <section className="active-errors"><h3>미해결 오류 {activeErrors.length}건</h3>{activeErrors.map(r=><div key={r[0]} className="error-row"><div><strong>{r[1]} · {r[2]}</strong><p>{r[3]} · {r[5] || state.resultLabels[r[4]]}</p></div><button type="button" disabled={busy} onClick={()=>{void mutate({action:'resolve',pc:r[1],id:r[0],stamp:r[6],manual:false},'오류 표시 해제')}}>해제</button></div>)}</section>}
    {error && <div className="empty error-text">{error}</div>}
    {!data && !error ? <div className="empty">이력 불러오는 중…</div> : rows.length===0 && !error && <div className="empty">표시할 실행 이력이 없습니다.</div>}
    {data?.truncated && <p className="muted small">최신 10,000건까지 표시합니다.</p>}
    <div className={'history-list'+(compact?' compact-history':'')}>
      {rows.length>0 && <div className="record-head" aria-hidden="true"><span>시간</span><span>캐릭터</span><span>루틴</span><span>결과</span><span>메시지</span><span>처리</span></div>}
      {rows.slice(0,compact?25:limit).map(r=>{
      const bad=state.failureResults.includes(r[4])
      return <article className="record" key={r[0]}><div className="record-top"><time>{r[6].slice(11,19)}</time><span className={'result '+(bad?'failure':r[4]==='SUCCESS'?'success':r[4]==='MANUAL'?'manual':'')}>{state.resultLabels[r[4]]||r[4]}</span></div><strong className="record-title"><span className="record-character">{r[2]}</span> <span className="muted record-separator">·</span> <span className="record-routine">{r[3]==='status_check_button'?'Status Check':r[3]}</span></strong><p>{all?r[1]+' · ':''}{r[5] || '—'}</p>{bad&&<button type="button" className="compact" disabled={busy} onClick={()=>{void mutate({action:'resolve',pc:r[1],id:r[0],stamp:r[6],manual:true},'수동 완료')}}>수동 완료</button>}</article>
    })}</div>
    {missing.length>0&&<p className="muted small missing-characters">미실행: {missing.join(", ")}</p>}
    {!compact && rows.length>limit && <button type="button" onClick={()=>setLimit(n=>n+100)}>더 보기 ({Math.min(limit,rows.length)}/{rows.length})</button>}
    </div>
    {!compact && <button type="button" className="danger-outline" disabled={busy} onClick={()=>{if(confirm('모든 날짜와 PC의 실행 이력을 삭제합니다. 복구할 수 없습니다. 계속할까요?'))void mutate({action:'delete_history',confirmed:true},'이력 삭제')}}>이력 전체 삭제</button>}
  </Panel>
}

export function Schedule({state,mutate,busy}: {state: Snapshot; mutate: Mutate; busy: boolean}) {
  return <Panel title="예약 스케줄" action={<button type="button" className="compact primary" disabled={busy} onClick={()=>{void mutate({action:'schedule'},'스케줄 설정')}}>스케줄 설정</button>}>
    {state.routines.flatMap((group,i)=>group.map(([name,hour],j)=>{
      const dungeon=Object.keys(state.dungeons.options).find(g=>name.startsWith(g))
      return <div className="schedule-row" key={name}><div><strong>{dungeon||name}</strong><p className="muted small">{state.times[i]?.[j]?'예약됨':hour+'시 · 미설정'}</p></div>
        {dungeon&&<select aria-label={dungeon+' 레벨'} value={state.dungeons.selected[dungeon]||''} disabled={busy} onChange={e=>void mutate({action:'dungeon',group:dungeon,name:e.target.value},'던전 예약 저장')}>
          {!Object.hasOwn(state.dungeons.options[dungeon]||{},state.dungeons.selected[dungeon])&&<option value={state.dungeons.selected[dungeon]}>미등록</option>}
          {Object.entries(state.dungeons.options[dungeon]||{}).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>}
        <time>{state.times[i]?.[j]||'—'}</time></div>
    }))}
    <h3 className="section-subtitle">PC별 다음 상태 확인</h3>
    {state.pcs.map(p=><div className="schedule-row" key={p.id}><strong>{p.id}</strong><span className="muted">{p.interval}분</span><span className={p.status?'success-text':'muted'}>{p.status?.[0]||'OFF'}</span></div>)}
  </Panel>
}

const num = (v: number|null) => v===null?'—':v.toLocaleString('ko-KR')
const sum = (rows: DiamondRow[]) => rows.some(r=>r[3]!==null)?rows.reduce((a,r)=>a+(r[3]||0),0):null
export function Diamonds({state,request,mutate,busy}: {state: Snapshot; request: Request; mutate: Mutate; busy: boolean}) {
  const [rows,setRows]=useState<DiamondRow[]|null>(null)
  const [mode,setMode]=useState('pc')
  const [refresh,setRefresh]=useState(0)
  const [error,setError]=useState('')
  useEffect(()=>{let active=true;void request<DiamondRow[]>({action:'diamonds'}).then(r=>{if(active&&r){setRows(r);setError('')}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[request,state.diamondRev,refresh])
  const data=rows||[]
  const servers=[...new Set(data.map(r=>r[2]))].sort()
  const pcs=state.pcs.map(p=>p.id)
  const groups=mode==='server'?servers.map(s=>[s||'미지정',sum(data.filter(r=>r[2]===s))] as const):pcs.map(p=>[p,sum(data.filter(r=>r[0]===p))] as const)
  return <Panel title="다이아 현황" action={<button type="button" className="compact" onClick={()=>setRefresh(n=>n+1)}>갱신</button>}>
    <div className="diamond-total"><span>총 다이아</span><strong>{num(sum(data))}</strong><small>측정 {data.filter(r=>r[3]!==null).length}/{data.length} · 서버 미지정 {data.filter(r=>!r[2]).length}</small></div>
    <label className="field">조회 기준<select value={mode} onChange={e=>setMode(e.target.value)}><option value="pc">PC별</option><option value="server">서버별</option><option value="matrix">PC × 서버</option><option value="character">캐릭터별</option></select></label>
    {error&&<p className="error-text">{error}</p>}
    {!rows&&!error&&<div className="empty">불러오는 중…</div>}
    {mode==='character'?data.map(r=><div className="diamond-row" key={r[0]+r[1]}><div><strong>{r[1]}</strong><p>{r[0]} · {r[2]||'미지정'} · {r[4]||'미측정'}</p></div><strong>{num(r[3])}</strong><button className="compact" disabled={busy} onClick={()=>{const value=prompt(r[1]+' 게임 서버',r[2]);if(value!==null)void mutate({action:'game_server',pc:r[0],name:r[1],value},'서버 설정 저장')}}>서버 설정</button></div>):
      mode==='matrix'?<div className="table-scroll"><table><thead><tr><th>PC</th>{servers.map(s=><th key={s}>{s||'미지정'}</th>)}<th>합계</th></tr></thead><tbody>{[...pcs,'합계'].map(p=><tr key={p}><th>{p}</th>{servers.map(s=><td key={s}>{num(sum(data.filter(r=>(p==='합계'||r[0]===p)&&r[2]===s)))}</td>)}<td>{num(sum(data.filter(r=>p==='합계'||r[0]===p)))}</td></tr>)}</tbody></table></div>:
      groups.map(([label,value])=><div className="diamond-row" key={label}><strong>{label}</strong><strong>{num(value)}</strong></div>)}
  </Panel>
}

type Screenshot = {data:string;time:string}
type CachedScreenshot = {image: Screenshot; revision: number; refresh: number; time: string}
type ImageCache = {items: ImageItem[]; loaded: boolean; refresh: number; images: Map<string,CachedScreenshot>}
const screenshotCaches = new WeakMap<Request,Map<string,ImageCache>>()
function screenshotCache(request: Request, pc: string): ImageCache {
  let pcs=screenshotCaches.get(request)
  if(!pcs){pcs=new Map();screenshotCaches.set(request,pcs)}
  let cache=pcs.get(pc)
  if(!cache){cache={items:[],loaded:false,refresh:0,images:new Map()};pcs.set(pc,cache)}
  return cache
}
function ScreenshotCard({item,pc,request,refresh,revision,cache,expand}: {item: ImageItem; pc: Pc; request: Request; refresh: number; revision: number; cache: ImageCache; expand: (image: Screenshot & {name:string})=>void}) {
  const node=useRef<HTMLElement>(null)
  const [visible,setVisible]=useState(()=>typeof IntersectionObserver==='undefined'||cache.images.has(item.name))
  const [image,setImage]=useState<Screenshot|null>(()=>cache.images.get(item.name)?.image??null)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(visible)return
    const target=node.current
    if(!target)return
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect()}},{rootMargin:'200px'})
    observer.observe(target)
    return ()=>observer.disconnect()
  },[visible])
  useEffect(()=>{
    if(!visible)return
    const saved=cache.images.get(item.name)
    if(saved&&saved.time===item.time&&saved.revision===revision&&saved.refresh===refresh){setImage(saved.image);setError('');return}
    let active=true
    void request<Screenshot>({action:'image',pc:pc.id,name:item.name}).then(r=>{if(active&&r){cache.images.set(item.name,{image:r,time:item.time,revision,refresh});setImage(r);setError('')}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'이미지 조회 실패')})
    return ()=>{active=false}
  },[visible,pc.id,item.name,item.time,request,refresh,revision,cache])
  return <article ref={node} className="screenshot-card">
    <header><strong title={item.name}>{item.name}</strong><small title={image?.time||item.time}><span className="image-time-full">{image?.time||item.time}</span><span className="image-time-short">{(image?.time||item.time).slice(5,16)}</span></small></header>
    {image?<button type="button" className="screenshot-preview" aria-label={item.name+' 스크린샷 확대'} onClick={()=>expand({...image,name:item.name})}><img src={image.data} alt={item.name+' 스크린샷'}/></button>:<div className="screenshot-placeholder">{error||'이미지 불러오는 중…'}</div>}
    {image&&error&&<p className="error-text small">{error}</p>}
  </article>
}
export function Images({state,pc,request}: {state: Snapshot; pc: Pc; request: Request}) {
  const cache=screenshotCache(request,pc.id)
  const [items,setItems]=useState<ImageItem[]>(()=>cache.items)
  const [image,setImage]=useState<(Screenshot & {name:string})|null>(null)
  const [error,setError]=useState('')
  const [loaded,setLoaded]=useState(()=>cache.loaded)
  const [refresh,setRefresh]=useState(()=>cache.refresh)
  useEffect(()=>{let active=true;void request<ImageItem[]>({action:'images',pc:pc.id}).then(r=>{if(active&&r){cache.items=r;cache.loaded=true;const names=new Set(r.map(item=>item.name));for(const name of cache.images.keys())if(!names.has(name))cache.images.delete(name);setItems(r);setError('');setLoaded(true)}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[pc.id,request,state.imageRev,refresh,cache])
  return <Panel title="스크린샷" action={<button className="compact" type="button" onClick={()=>{cache.refresh++;setRefresh(cache.refresh)}}>갱신</button>}>
    {error&&<p className="error-text">{error}</p>}
    {items.length===0&&!error&&<div className="empty">{loaded?'저장된 스크린샷이 없습니다.':'불러오는 중…'}</div>}
    <div className="screenshot-gallery">{items.map(item=><ScreenshotCard key={item.name} item={item} pc={pc} request={request} refresh={refresh} revision={state.imageRev} cache={cache} expand={setImage}/>)}</div>
    {image&&<Sheet title={image.name} subtitle={image.time} close={()=>setImage(null)}><figure className="screenshot-expanded"><img src={image.data} alt={image.name+' 스크린샷'}/></figure></Sheet>}
  </Panel>
}
