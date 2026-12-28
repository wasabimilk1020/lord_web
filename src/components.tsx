import { useEffect, useRef, useState } from 'react'
import type { ReactNode, PointerEvent, MouseEvent } from 'react'
import type { Command, Group, Pc, Snapshot } from './types'
import { isRunning } from './commands'

export function RoutineButton({label, disabled, running, onRun, onMenu, title, className = 'routine-button', pressed}: {
  label: ReactNode; pressed?: boolean; disabled?: boolean; running?: boolean; onRun: () => void; onMenu: () => void; title?: string; className?: string
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const origin = useRef<{x: number; y: number} | null>(null)
  const suppress = useRef(false)
  const pointerType = useRef("")
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  function down(e: PointerEvent<HTMLButtonElement>) {
    suppress.current = false
    pointerType.current = e.pointerType
    if (e.button !== 0 || disabled || running) return
    origin.current = {x: e.clientX, y: e.clientY}
    clear()
    timer.current = setTimeout(() => {
      suppress.current = true
      origin.current = null
      // 메뉴가 열린 직후 손을 떼면 버튼이 아닌 새 메뉴에 click이 전달될 수 있다.
      // 현재 제스처의 잔여 click만 차단하고 다음 별도 터치는 허용한다.
      const cleanup = () => {
        document.removeEventListener('click', blockClick, true)
        document.removeEventListener('pointerdown', cleanup, true)
        clearTimeout(expiry)
      }
      const blockClick = (event: globalThis.MouseEvent) => {
        event.preventDefault()
        event.stopImmediatePropagation()
        cleanup()
      }
      document.addEventListener('click', blockClick, true)
      document.addEventListener('pointerdown', cleanup, true)
      const expiry = setTimeout(cleanup, 4000)
      onMenu()
    }, 1000)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (origin.current && Math.hypot(origin.current.x - e.clientX, origin.current.y - e.clientY) > 12) {
      suppress.current = true; clear(); origin.current = null
    }
  }
  function end() { clear(); origin.current = null }
  function context(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    // 모바일 브라우저의 기본 길게 누르기는 취소하고 자체 1초 타이머를 유지한다.
    if (pointerType.current === 'touch') return
    clear(); suppress.current = true
    if (e.button === 2 && !disabled && !running) onMenu()
  }
  return <button type="button" className={className + (running ? ' running' : '')}
    aria-pressed={pressed} title={title || '클릭: 현재 PC · 우클릭 또는 1초 터치: 메뉴'}
    disabled={disabled || running} onPointerDown={down} onPointerMove={move}
    onPointerUp={end} onPointerLeave={end} onPointerCancel={() => {suppress.current = true; end()}}
    onContextMenu={context} onKeyDown={e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {e.preventDefault(); onMenu()} }}
    onClick={e => {if (!suppress.current || e.detail === 0) onRun(); suppress.current = false}}>
    {running && <span className="running-dot" />}{label}
  </button>
}

export function Panel({title, action, children, className = ''}: {title: string; action?: ReactNode; children: ReactNode; className?: string}) {
  return <section className={'panel ' + className}><header className="panel-heading"><h2>{title}</h2>{action}</header>{children}</section>
}
export function Toggle({enabled, label, onClick, disabled}: {enabled: boolean; label: string; onClick: () => void; disabled?: boolean}) {
  return <button type="button" className={'toggle ' + (enabled ? 'on' : 'off')} aria-pressed={enabled} disabled={disabled} onClick={onClick}>
    <span>{label}</span><strong>{enabled ? 'ON' : 'OFF'}</strong>
  </button>
}
export function PcTabs({state, pc, choose, desktop}: {state: Snapshot; pc: Pc; choose: (id: string) => void; desktop: boolean}) {
  const lastWheel=useRef(0)
  return <div className="pc-tabs" role="tablist" aria-label="PC 선택" onWheel={e=>{
    if(!desktop||!e.deltaY||Date.now()-lastWheel.current<120)return
    lastWheel.current=Date.now()
    const current=state.pcs.findIndex(p=>p.id===pc.id)
    const next=state.pcs[Math.max(0,Math.min(state.pcs.length-1,current+Math.sign(e.deltaY)))]
    if(next&&next.id!==pc.id)choose(next.id)
  }}>{state.pcs.map(p => {
    const error = state.errors.some(r => r[1] === p.id)
    return <button type="button" role="tab" aria-selected={pc.id === p.id} key={p.id} onClick={() => choose(p.id)}
      className={'pc-tab' + (pc.id === p.id ? ' active' : '') + (error ? ' error' : '')}>
      <span className={'dot ' + (p.online ? 'online' : 'offline')} title={p.online ? '접속' : '미접속'}/>
      <span>{p.id}</span>{p.status && <span className="status-check" title="상태 확인 ON">✓</span>}
      {p.online && p.running.length>0 && <span className="pc-running" title={p.running.join(", ")}><span className="running-dot"/>{p.running.length}건</span>}
    </button>
  })}</div>
}

export function RunningStatus({pc,state,ended}: {pc: Pc; state: Snapshot; ended: string[]}) {
  const label = (name: string) => name==='status_check_button' ? 'Status Check' : name
  return <Panel title="루틴 진행 상태" className="running-panel" action={<span className="muted small">{pc.id} · {pc.online ? pc.running.length ? pc.running.length+'건 처리 중' : '대기 중' : '미접속'}</span>}>
    <div className="running-flow" role="status" aria-live="polite">
      {pc.online && ended.map(name => {
        const failed = state.errors.some(r=>r[1]===pc.id && r[3]===name)
        return <span key={'ended:'+name} className={'flow-chip '+(failed?'flow-error':'flow-ended')}>{failed?'!':'✓'} {label(name)} · {failed?'미해결 오류':'종료'}</span>
      })}
      {pc.online && ended.length>0 && pc.running.length>0 && <span className="flow-arrow" aria-hidden="true">→</span>}
      {pc.online && pc.running.map(name=><span key={name} className="flow-chip flow-running"><span className="running-dot"/>{label(name)}</span>)}
      {(!pc.online || (!pc.running.length && !ended.length)) && <span className="muted small">{pc.online?'처리 중인 루틴 없음':'PC 연결 대기'}</span>}
    </div>
    {pc.online && pc.running.length>0 && <p className="muted small">실행 및 대기열에 등록된 루틴</p>}
  </Panel>
}

type Entry = {key: string; cmd?: Command; off?: Command; subgroup?: string; items?: Command[]}
function entries(group: Group): Entry[] {
  const output: Entry[] = []
  const seen = new Set<string>()
  for (const cmd of group.buttons) {
    if (seen.has(cmd.name)) continue
    if (cmd.subgroup) {
      const items = group.buttons.filter(c => c.subgroup === cmd.subgroup)
      items.forEach(c => seen.add(c.name))
      output.push({key: cmd.subgroup, subgroup: cmd.subgroup, items})
      continue
    }
    const on = cmd.name.endsWith('ON') ? cmd : group.buttons.find(c => cmd.name.endsWith('OFF') && c.name === cmd.name.slice(0, -3) + 'ON')
    const off = on && group.buttons.find(c => c.name === on.name.slice(0, -2) + 'OFF' && !c.subgroup)
    if (on && off) {
      seen.add(on.name); seen.add(off.name)
      output.push({key: on.name, cmd: on, off})
    } else {seen.add(cmd.name); output.push({key: cmd.name, cmd})}
  }
  return output
}
function ToggleCommand({on, off, pc, disabled, run, menu}: {
  on: Command; off: Command; pc: Pc; disabled: boolean; run: (cmd: Command) => void; menu: (cmd: Command) => void
}) {
  const [enabled, setEnabled] = useState(true)
  const cmd = enabled ? on : off
  return <div className="toggle-command">
    <RoutineButton label={on.name.slice(0, -2)} title={cmd.name} disabled={disabled} running={isRunning(pc, cmd)} onRun={() => run(cmd)} onMenu={() => menu(cmd)} />
    <div className="toggle-choices" role="group" aria-label={on.name.slice(0, -2)}>
      <button type="button" disabled={disabled || isRunning(pc, cmd)} className={enabled ? 'selected on' : ''} onClick={() => setEnabled(true)}>ON</button>
      <button type="button" disabled={disabled || isRunning(pc, cmd)} className={!enabled ? 'selected off' : ''} onClick={() => setEnabled(false)}>OFF</button>
    </div>
  </div>
}
export function CommandGroups({pc, disabled, run, menu, subgroup}: {
  pc: Pc; disabled: boolean; run: (cmd: Command) => void; menu: (cmd: Command) => void; subgroup: (name: string, items: Command[]) => void
}) {
  return <>{[...pc.groups].sort((a,b) => ['묶음','루틴','던전','세팅'].indexOf(a.name) - ['묶음','루틴','던전','세팅'].indexOf(b.name)).filter(g => g.buttons.length).map(group =>
    <Panel title={group.name} key={group.name} className={'commands command-group-'+group.name}>
      <div className="command-grid">{entries(group).map(entry => entry.subgroup ?
        <button type="button" className="routine-button subgroup" key={entry.key} disabled={disabled}
          onClick={() => subgroup(entry.subgroup!, entry.items!)}>{entry.subgroup}<span aria-hidden="true">⌄</span>{entry.items?.some(c => isRunning(pc,c)) && <span className="running-dot"/>}</button> :
        entry.off && entry.cmd ? <ToggleCommand key={entry.key} pc={pc} on={entry.cmd} off={entry.off} disabled={disabled} run={run} menu={menu}/> :
        entry.cmd && <RoutineButton key={entry.key} label={entry.cmd.label} title={entry.cmd.members?.join(' → ')} disabled={disabled} running={isRunning(pc,entry.cmd)} onRun={() => run(entry.cmd!)} onMenu={() => menu(entry.cmd!)} />)}</div>
    </Panel>)}</>
}
export function Sheet({title, subtitle, children, close}: {title: string; subtitle?: string; children: ReactNode; close: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => {node?.close()}
  }, [])
  return <dialog className="sheet" ref={dialog} onCancel={e => {e.preventDefault(); close()}}>
    <header className="sheet-header"><button type="button" className="back" onClick={close} aria-label="뒤로">←</button><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="close" onClick={close} aria-label="닫기">×</button></header>
    <div className="sheet-body">{children}</div>
  </dialog>
}
