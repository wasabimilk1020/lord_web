import type { HistoryRow, Pc, Snapshot } from './types.ts'

const STATUS = 'status_check_button'
const EXCLUDED = ['재시작','게임실행','CODE']

export function configuredCommands(pc: Pc, excluded: string[]=[]) {
  return pc.groups.flatMap(g=>g.buttons)
    .filter(c=>!c.members && c.name!==STATUS && !excluded.includes(c.name)).map(c=>c.name)
}

export function overviewReport(state: Snapshot, records: HistoryRow[], day: string) {
  const configured=new Map(state.pcs.map(pc=>[pc.id,new Set(configuredCommands(pc,state.excludedButtons??EXCLUDED))]))
  const rows=records.filter(r=>r[3]!==STATUS)
  const commands=[...new Set([...state.pcs.flatMap(pc=>[...configured.get(pc.id)!]),...rows.map(r=>r[3])])]
  const latest=new Map<string,Map<string,HistoryRow>>()
  for(const r of rows) {
    const key=JSON.stringify([r[1],r[3]])
    if(!latest.has(key))latest.set(key,new Map())
    const group=latest.get(key)!
    if(!group.has(r[2]))group.set(r[2],r)
  }
  function cell(pc: Pc, command: string) {
    const results=latest.get(JSON.stringify([pc.id,command]))??new Map<string,HistoryRow>()
    const known=day===state.today&&(pc.accountKnown??pc.online)
    const targets=new Set([...(known?pc.characters:[]),...results.keys()])
    const values=[...results.values()]
    const automatic=values.filter(r=>r[4]==='SUCCESS').length
    const manual=values.filter(r=>r[4]==='MANUAL').length
    const skipped=values.filter(r=>r[4]==='SKIPPED').length
    const failed=values.length-automatic-manual-skipped
    const pending=targets.size-values.length
    const color=!values.length?'empty':failed?'failure':pending||skipped||!known?'partial':'success'
    const label=!values.length?(configured.get(pc.id)?.has(command)?'—':''):`${automatic+manual}/${targets.size}${known?'':'*'}`
    return {label,color,automatic,manual,skipped,failed,pending,known,missing:[...targets].filter(n=>!results.has(n))}
  }
  return {commands,cell}
}

export function historyDay(day:string,today:string) {
  const min=new Date(today+'T12:00:00Z');min.setUTCDate(min.getUTCDate()-29)
  return day>=min.toISOString().slice(0,10)&&day<=today?day:today
}
