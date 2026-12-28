import { useCallback, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useConnection } from './api'
import type { Command, Payload, Request, Mutate, Pc } from './types'
import { CommandGroups, PcTabs, RoutineButton, Sheet, RunningStatus } from './components'
import { isRunning } from './commands'
import { Characters, StatusControls, History, Schedule, Diamonds, Images } from './views'
import { useDesktop } from './layout'
import { hasSchedule } from './schedule'
import { ReportView } from './ReportViews'
import JsonEditor from './JsonEditor'
import './App.css'

type Page = 'home'|'history'|'schedule'|'diamonds'|'images'|'results'|'overview'|'json'
const pages: {id:Page; label:string; mark:string}[] = [
  {id:'home',label:'홈',mark:'⌂'}, {id:'history',label:'이력',mark:'≡'},
  {id:'schedule',label:'스케줄',mark:'◷'}, {id:'diamonds',label:'다이아',mark:'◇'},
  {id:'images',label:'이미지',mark:'▣'}, {id:'results',label:'루틴표',mark:'▤'}, {id:'overview',label:'전체표',mark:'▥'}, {id:'json',label:'JSON',mark:'⊞'},
]
type Menu = {kind:'command';pc:string;cmd:Command} | {kind:'subgroup';pc:string;name:string;items:Command[]} | {kind:'interval';pc:string}

function readToken() {
  try {return localStorage.getItem('lin2m-key') || sessionStorage.getItem('lin2m-key') || ''} catch {return ''}
}
function saveToken(token:string, remember:boolean) {
  try {
    localStorage.removeItem('lin2m-key'); sessionStorage.removeItem('lin2m-key')
    if(token) (remember ? localStorage : sessionStorage).setItem('lin2m-key',token)
  } catch { /* 기기의 저장 제한이 있으면 현재 세션에서만 사용 */ }
}
function Login({error,onLogin}: {error:string;onLogin:(token:string,remember:boolean)=>void}) {
  const [key,setKey]=useState('')
  const [remember,setRemember]=useState(false)
  function submit(e:FormEvent) {e.preventDefault();if(key.trim())onLogin(key.trim(),remember)}
  return <main className="login-shell"><section className="login-card">
    <div className="brand"><img src="/icon-192.png" alt=""/><div><h1>Lin2M Manager</h1><p>PC 원격 관리</p></div></div>
    <form onSubmit={submit}><label className="field">웹 접속 키<input type="password" value={key} autoComplete="off" placeholder="서버 PC에서 발급된 키" onChange={e=>setKey(e.target.value)} required /></label>
      <label className="check-label"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>이 기기에서 접속 키 기억</label>
      {error&&<div className="error-text">{error}</div>}
      <button className="primary" type="submit">연결</button></form>
    <p className="muted small">서버 PC의 <code>.lin2m-web.token</code> 파일에 있는 키를 입력하세요. 외부에서는 Tailscale을 연결해 주세요.</p>
  </section></main>
}
function CommandMenu({pc,cmd,busy,run,mutate,close}: {pc:Pc;cmd:Command;busy:boolean;run:(pc:Pc,cmd:Command,all?:boolean)=>Promise<boolean>;mutate:Mutate;close:()=>void}) {
  const rare=cmd.name==='희귀분해ON'||cmd.name==='희귀분해OFF'
  const [mask,setMask]=useState(pc.rareMask||1)
  async function save(all:boolean) {
    if(await mutate({action:'rare',pc:pc.id,mask,all},'조건 저장'))close()
  }
  return <Sheet title={cmd.name} subtitle={pc.id} close={close}>
    {cmd.members&&<p className="muted">{cmd.members.join(' → ')}</p>}
    <button className="sheet-action primary" type="button" disabled={busy||isRunning(pc,cmd)} onClick={async()=>{if(await run(pc,cmd,true))close()}}>전체 PC 실행</button>
    <button className="sheet-action" type="button" disabled={busy||!pc.online||isRunning(pc,cmd)} onClick={async()=>{if(await run(pc,cmd))close()}}>현재 PC 실행</button>
    {rare&&pc.rareMask!==null&&<section className="condition-settings"><h3>희귀분해 ON 조건</h3><p className="muted small">선택하지 않은 조건은 OFF로 설정됩니다. 저장만 하고 실행하지 않아요.</p>
      {[1,2,4].map((bit,i)=><label className="condition-row" key={bit}><input type="checkbox" checked={!!(mask&bit)} onChange={e=>setMask(v=>e.target.checked?v|bit:v&~bit)}/><strong>조건 {i+1}</strong></label>)}
      <button type="button" className="sheet-action" disabled={busy||!mask} onClick={()=>void save(false)}>현재 PC 저장</button>
      <button type="button" className="sheet-action" disabled={busy||!mask} onClick={()=>void save(true)}>전체 PC 저장</button>
    </section>}
  </Sheet>
}
function IntervalMenu({pc,busy,mutate,close}: {pc:Pc;busy:boolean;mutate:Mutate;close:()=>void}) {
  const [minutes,setMinutes]=useState(String(pc.interval))
  const valid=Number.isInteger(Number(minutes))&&Number(minutes)>=1&&Number(minutes)<=1440
  async function save(all:boolean) {if(await mutate({action:'interval',pc:pc.id,minutes:Number(minutes),all},'확인 주기 저장'))close()}
  return <Sheet title="상태 확인 주기" subtitle={pc.id} close={close}>
    <label className="field">분 단위 (1~1440)<input type="number" min={1} max={1440} value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
    <button className="sheet-action" disabled={busy||!valid} onClick={()=>void save(false)}>현재 PC 저장</button>
    <button className="sheet-action" disabled={busy||!valid} onClick={()=>void save(true)}>전체 PC 저장</button>
    <button className="sheet-action" disabled={busy} onClick={async()=>{if(await mutate({action:'status',pc:pc.id,all:true,enabled:!pc.status},'전체 PC 상태 확인 설정'))close()}}>전체 PC 상태 확인 {pc.status?'OFF':'ON'}</button>
  </Sheet>
}
export default function App() {
  const [token,setToken]=useState(readToken)
  const connection=useConnection(token)
  const desktop=useDesktop()
  const [dismissed,setDismissed]=useState<string[]>([])
  const [pcId,setPcId]=useState('PC01')
  const [historyName,setHistoryName]=useState('')
  const [historyRoutine,setHistoryRoutine]=useState('')
  const [day,setDay]=useState('')
  const [page,setPage]=useState<Page>('home')
  const currentPage=desktop&&page==='images'?'home':page
  const [menu,setMenu]=useState<Menu|null>(null)
  const [notice,setNotice]=useState<{text:string;error:boolean}|null>(null)
  const [busy,setBusy]=useState(false)
  const pending=useRef(false)
  const rawRequest=connection.request
  const request: Request=useCallback(async <T,>(payload:Payload)=>rawRequest<T>(payload),[rawRequest,token,connection.connected])
  const mutate: Mutate=useCallback(async(payload)=>{
    if(pending.current)return false
    pending.current=true;setBusy(true)
    try {
      const result=await rawRequest<unknown>(payload)
      if (result && typeof result==='object' && !Array.isArray(result)) {
        const entries=Object.entries(result)
        const summary=entries.map(([pc,v])=>pc+' '+(v===true?'요청 완료':v===false?'실패':String(v))).join(' · ')
        const failed=entries.some(([,v])=>v===false||typeof v==='string'&&!['전송 완료','저장 완료'].includes(v))
        if(failed)setNotice({text:summary,error:true})
        return !failed
      }
      return true
    } catch(e) {setNotice({text:e instanceof Error?e.message:'요청 실패',error:true});return false}
    finally {pending.current=false;setBusy(false)}
  },[rawRequest])
  const logout=()=>{connection.logout();saveToken('',false);setToken('');setMenu(null);setNotice(null);setDismissed([])}
  const login=(key:string,remember:boolean)=>{saveToken(key,remember);setToken(key)}
  async function run(pc:Pc,cmd:Command,all=false) {
    if(!all && !pc.online) {setNotice({text:'PC가 연결되어 있지 않습니다.',error:true});return false}
    if (['재시작','로그삭제'].includes(cmd.name) && !confirm((all?'전체 PC의 ':'현재 PC의 ')+cmd.name+' 명령을 실행할까요?'))return false
    return mutate({action:'run',pc:pc.id,name:cmd.name,all,confirmed:true},'명령 전송 완료')
  }
  const state=connection.state
  const serverErrors=connection.serverErrors.filter(item=>!dismissed.includes(item.id))
  const serverErrorPanel=serverErrors.length>0&&<div className="server-error-notice" role="alert"><div><strong>서버 내부 오류</strong>{serverErrors.map(item=><p key={item.id}><time>{item.time}</time> {item.message}</p>)}</div><button className="compact" onClick={()=>setDismissed(connection.serverErrors.map(item=>item.id))}>닫기</button></div>
  if(!token)return <Login error={connection.error} onLogin={login}/>
  if(!state)return <main className="login-shell"><section className="login-card"><div className="brand"><img src="/icon-192.png" alt=""/><div><h1>Lin2M Manager</h1><p>서버 연결</p></div></div><div className="connection-wait"><span className="dot offline"/>{connection.error||'서버 상태를 불러오는 중…'}</div>{serverErrorPanel}<button className="primary" onClick={connection.reconnect}>다시 연결</button><button onClick={logout}>접속 키 다시 입력</button><p className="small muted">연결되지 않은 동안에는 명령을 실행하지 않습니다.</p></section></main>
  const pc=state.pcs.find(p=>p.id===pcId)||state.pcs[0]
  if(!pc)return <main className="login-shell"><section className="login-card">등록된 PC가 없습니다.<button onClick={logout}>연결 종료</button></section></main>
  const scheduleClass=hasSchedule(state.times)?'schedule-configured':'schedule-unconfigured'
  const menuPc=menu&&state.pcs.find(p=>p.id===menu.pc)
  const navigate=(next:Page)=>{setPage(next);setMenu(null);window.scrollTo({top:0})}
  const resetFilters=()=>{setHistoryName('');setHistoryRoutine('')}
  const openHistory=(id:string,name:string,routine:string)=>{setPcId(id);setHistoryName(name);setHistoryRoutine(routine);navigate('history')}
  const historyProps={state,pc,request,mutate,busy,historyName,setHistoryName,routine:historyRoutine,setRoutine:setHistoryRoutine,day,setDay}
  return <div className="app-shell">
    <header className="app-header"><div className="brand"><img src="/icon-192.png" alt=""/><div><h1>Lin2M Manager</h1><p>원격 관리</p></div></div>
      <div className="header-actions"><span className="server-online"><span className="dot online"/>연결됨</span><button type="button" className="compact" onClick={logout}>연결 종료</button></div>
    </header>
    <PcTabs state={state} pc={pc} desktop={desktop} choose={id=>{setPcId(id);resetFilters();setMenu(null);if(currentPage==='schedule'||currentPage==='diamonds'||currentPage==='overview')navigate('home')}}/>
    {notice&&<div role="status" className={'notice'+(notice.error?' warning':'')}><span>{notice.text}</span><button type="button" aria-label="메시지 닫기" onClick={()=>setNotice(null)}>×</button></div>}
    {serverErrorPanel}
    <main className={'workspace '+(currentPage==='home'?'home':'secondary')}>
      {currentPage==='home'&&<>
        <div className="control-column">
          <RunningStatus key={'running:'+pc.id} pc={pc} state={state} ended={connection.endedByPc[pc.id] ?? []}/>
          <Characters key={'characters:'+pc.id} pc={pc} state={state} busy={busy} mutate={mutate} resetFilters={resetFilters} openErrors={()=>{resetFilters();navigate('history')}}/>
          {desktop&&<aside className="desktop-history"><History key={pc.id} {...historyProps} compact/></aside>}
          <StatusControls key={'status:'+pc.id} pc={pc} state={state} busy={busy} mutate={mutate} openInterval={()=>setMenu({kind:'interval',pc:pc.id})}/>
          <div className="command-area">
            <div className="group-heading"><h2>명령 실행</h2><span className="muted small">길게 누르기 / 우클릭: 메뉴</span></div>
            <CommandGroups key={'commands:'+pc.id} pc={pc} disabled={busy} run={cmd=>void run(pc,cmd)}
              menu={cmd=>setMenu({kind:'command',pc:pc.id,cmd})} subgroup={(name,items)=>setMenu({kind:'subgroup',pc:pc.id,name,items})}/>
          </div>
          {desktop&&<aside className="desktop-images"><Images key={pc.id} state={state} pc={pc} request={request}/></aside>}
        </div>
      </>}
      {currentPage==='history'&&<History key={pc.id} {...historyProps}/>}
      {currentPage==='schedule'&&<Schedule state={state} mutate={mutate} busy={busy}/>}
      {currentPage==='diamonds'&&<Diamonds state={state} request={request} mutate={mutate} busy={busy}/>}
      {currentPage==='images'&&<Images key={pc.id} state={state} pc={pc} request={request}/>}
      <JsonEditor active={currentPage==='json'} pcId={pc.id} request={request}/>
      {(currentPage==='results'||currentPage==='overview')&&<ReportView state={state} pc={pc} request={request} day={day} setDay={setDay} overview={currentPage==='overview'} openHistory={openHistory}/>}
    </main>
    <nav className="bottom-nav" aria-label="화면 이동">{pages.filter(p=>!desktop||p.id!=='images').map(p=><button type="button" key={p.id} aria-current={currentPage===p.id?'page':undefined} onClick={()=>navigate(p.id)} className={`${currentPage===p.id?'active ':''}${p.id==='schedule'?scheduleClass:''}`}><span aria-hidden="true">{p.mark}</span>{p.label}</button>)}</nav>
    {menu&&menuPc&&menu.kind==='command'&&<CommandMenu key={menuPc.id+menu.cmd.name} pc={menuPc} cmd={menu.cmd} busy={busy} run={run} mutate={mutate} close={()=>setMenu(null)}/>}
    {menu&&menuPc&&menu.kind==='interval'&&<IntervalMenu key={menuPc.id} pc={menuPc} busy={busy} mutate={mutate} close={()=>setMenu(null)}/>}
    {menu&&menuPc&&menu.kind==='subgroup'&&<Sheet title={menu.name} subtitle={menuPc.id} close={()=>setMenu(null)}>
      <div className="subgroup-list">{menu.items.map(cmd=><RoutineButton key={cmd.name} label={cmd.label} disabled={busy} running={isRunning(menuPc,cmd)} onRun={async()=>{if(await run(menuPc,cmd))setMenu(null)}} onMenu={()=>setMenu({kind:'command',pc:menuPc.id,cmd})}/>)}</div>
    </Sheet>}
  </div>
}
