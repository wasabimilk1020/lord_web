import { useEffect, useState } from 'react'
import type { HistoryRow, Pc, Request, Snapshot } from './types'
import { Panel } from './components'
import { HistoryDate } from './views'
import { characterReport, overviewReport, historyDay } from './reports'

type Props = {state:Snapshot;pc:Pc;request:Request;day:string;setDay:(day:string)=>void;overview?:boolean;openHistory:(pc:string,name:string,routine:string)=>void}
type ReportData = {records:HistoryRow[]}
export function ReportView({state,pc,request,day,setDay,overview=false,openHistory}:Props) {
  const [result,setResult]=useState<{day:string;data?:ReportData;error?:string}|null>(null)
  const [refresh,setRefresh]=useState(0)
  const selected=historyDay(day,state.today)
  useEffect(()=>{
    let active=true
    void request<ReportData>({action:'report',day:selected}).then(data=>{if(active&&data)setResult({day:selected,data})})
      .catch(e=>{if(active)setResult({day:selected,error:String(e.message||e)})})
    return ()=>{active=false}
  },[request,selected,state.historyRev,refresh])
  const data=result?.day===selected?result.data:null
  const error=result?.day===selected?result.error:null
  const character=characterReport(state,pc,data?.records??[],selected)
  const all=overviewReport(state,data?.records??[],selected)
  return <Panel title={overview?'전체 PC 실행 결과 요약표':'캐릭터별 루틴 결과표'} className="report-panel" action={<button className="compact" onClick={()=>setRefresh(n=>n+1)}>갱신</button>}>
    <div className="report-controls"><HistoryDate day={day} today={state.today} setDay={setDay}/>{!overview&&<strong>{pc.id}</strong>}</div>
    {error?<p className="error-text">{error}</p>:!data?<div className="empty">실행 결과 불러오는 중…</div>:overview?
      <>
        <p className="muted small report-legend">완료(수동 포함)/대상 · * 기록된 캐릭터 기준 · 셀 선택: 상세 이력</p>
        <div className="report-scroll"><table className="report-table" aria-label="전체 PC 실행 결과 요약표">
          <thead><tr><th scope="col">루틴</th>{state.pcs.map(p=><th scope="col" key={p.id}>{p.id}</th>)}</tr></thead>
          <tbody>{all.commands.map(command=><tr key={command}><th scope="row">{command}</th>{state.pcs.map(p=>{
            const cell=all.cell(p,command)
            const info=`${p.id} · ${command} · 자동 ${cell.automatic} / 수동 ${cell.manual} / 실패 ${cell.failed} / 건너뜀 ${cell.skipped} / 미실행 ${cell.pending}`
            return <td key={p.id} className={'report-cell '+cell.color}>{cell.label&&<button type="button" title={info} aria-label={info} onClick={()=>openHistory(p.id,'',command)}>{cell.label}</button>}</td>
          })}</tr>)}</tbody>
        </table></div>
      </>:
      <>
        <p className="muted small report-legend">캐릭터마다 각 루틴의 최신 결과 · 셀 선택: 상세 이력</p>
        {!character.names.length?<div className="empty">캐릭터 또는 실행 기록이 없습니다.</div>:<div className="report-scroll"><table className="report-table" aria-label="캐릭터별 루틴 결과표">
          <thead><tr><th scope="col">캐릭터</th>{character.commands.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>{character.names.map(name=><tr key={name}><th scope="row">{name}</th>{character.commands.map(command=>{
            const row=character.latest.get(JSON.stringify([name,command]))
            const label=row?({SUCCESS:'성공',MANUAL:'수동 완료',SKIPPED:'건너뜀'}[row[4]]||'실패'):'—'
            const color=!row?'empty':row[4]==='SUCCESS'?'success':row[4]==='MANUAL'?'manual':row[4]==='SKIPPED'?'partial':'failure'
            const info=row?`${row[6]} · ${state.resultLabels[row[4]]??row[4]} · ${row[5]}`:'선택한 날짜에 기록 없음'
            return <td key={command} className={'report-cell '+color}><button type="button" title={info} aria-label={`${name} · ${command} · ${label}`} onClick={()=>openHistory(pc.id,name,command)}>{label}</button></td>
          })}</tr>)}</tbody>
        </table></div>}
      </>}
  </Panel>
}
