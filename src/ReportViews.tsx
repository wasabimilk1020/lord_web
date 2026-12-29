import { useEffect, useState } from 'react'
import type { HistoryRow, Request, Snapshot } from './types'
import { Panel } from './components'
import { HistoryDate } from './views'
import { overviewReport, historyDay } from './reports'

type Props = {state:Snapshot;request:Request;day:string;setDay:(day:string)=>void;openHistory:(pc:string,name:string,routine:string)=>void}
type ReportData = {records:HistoryRow[]}
export function ReportView({state,request,day,setDay,openHistory}:Props) {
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
  const all=overviewReport(state,data?.records??[],selected)
  return <Panel title="전체 PC 실행 결과 요약표" className="report-panel" action={<button className="compact" onClick={()=>setRefresh(n=>n+1)}>갱신</button>}>
    <div className="report-controls"><HistoryDate day={day} today={state.today} setDay={setDay}/></div>
    {error?<p className="error-text">{error}</p>:!data?<div className="empty">실행 결과 불러오는 중…</div>:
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
      </>}
  </Panel>
}
