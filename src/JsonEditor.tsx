import { useEffect, useRef, useState } from 'react'
import type { Request } from './types'
import { emptyRow, groupNames, makeDraft, moveRow, serializeDraft } from './buttonConfig'
import type { ButtonConfig, DraftGroup, DraftRow, TextField } from './buttonConfig'

type Document = {groups: DraftGroup[]; versions: Record<string, string>; dirty: boolean}
type Message = {text: string; error: boolean}
const columns: {key: TextField; label: string; numeric?: boolean; title?: string}[] = [
  {key:'name', label:'Name', title:'클라이언트에 전달되는 실제 명령 이름'},
  {key:'subgroup', label:'하위 그룹', title:'같은 하위 그룹의 버튼은 드롭다운으로 묶입니다.'},
  {key:'display_name', label:'표시 이름', title:'하위 그룹에서 표시할 이름 (비우면 Name)'},
  {key:'x', label:'X', numeric:true}, {key:'y', label:'Y', numeric:true},
  {key:'xRange', label:'X 범위', numeric:true}, {key:'yRange', label:'Y 범위', numeric:true},
  {key:'charging', label:'충전석', numeric:true, title:'클라이언트에 전달되는 charging 값'},
]
const bundleColumns: typeof columns = [{key:'name',label:'묶음 이름'}, {key:'commands',label:'실행 순서 (쉼표 구분)'}]
const documentFrom = (config: ButtonConfig): Document => ({groups: makeDraft(config.groups), versions: config.versions, dirty: false})

export default function JsonEditor({active, pcId, request}: {active:boolean; pcId:string; request:Request}) {
  const [docs,setDocs] = useState<Record<string,Document>>({})
  const [groupName,setGroupName] = useState<string>('던전')
  const [selected,setSelected] = useState<{pc:string;group:string;index:number}|null>(null)
  const [messages,setMessages] = useState<Record<string,Message>>({})
  const [saving,setSaving] = useState(false)
  const pending = useRef(false)
  const table = useRef<HTMLDivElement>(null)
  const doc = docs[pcId]
  const group = doc?.groups.find(g=>g.name===groupName)
  const rows = group?.rows ?? []
  const selection = selected?.pc===pcId && selected.group===groupName ? selected.index : -1
  const cols = groupName==='묶음' ? bundleColumns : columns
  const message = messages[pcId]

  useEffect(()=>{
    if(!active)return
    let cancelled=false
    void request<ButtonConfig>({action:'button_config',pc:pcId}).then(config=>{
      if(cancelled||!config)return
      setDocs(old=>old[pcId]?.dirty?old:{...old,[pcId]:documentFrom(config)})
      setMessages(old=>({...old,[pcId]:{text:'',error:false}}))
    }).catch(e=>{
      if(!cancelled)setMessages(old=>({...old,[pcId]:{text:String(e instanceof Error?e.message:e),error:true}}))
    })
    return ()=>{cancelled=true}
  },[active,pcId,request])

  const dirty = Object.values(docs).some(d=>d.dirty)
  useEffect(()=>{
    if(!dirty)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])

  function tell(text:string,error=false) {setMessages(old=>({...old,[pcId]:{text,error}}))}
  function updateRows(next:DraftRow[]) {
    setDocs(old=>({...old,[pcId]:{...old[pcId],dirty:true,groups:old[pcId].groups.map(g=>g.name===groupName?{...g,rows:next}:g)}}))
    tell('')
  }
  function pick(index:number) {setSelected({pc:pcId,group:groupName,index})}
  function addRow() {
    updateRows([...rows,emptyRow()])
    pick(rows.length)
    requestAnimationFrame(()=>table.current?.querySelector('tbody tr:last-child input')?.scrollIntoView({block:'nearest'}))
  }
  function deleteRow() {
    if(selection<0||selection>=rows.length)return
    updateRows(rows.filter((_,i)=>i!==selection))
    pick(Math.min(selection,rows.length-2))
  }
  function move(direction:number) {
    const next=moveRow(rows,selection,direction)
    if(next===rows)return
    updateRows(next)
    pick(selection+direction)
  }
  function edit(index:number,key:TextField,value:string) {
    updateRows(rows.map((row,i)=>i===index?{...row,[key]:value}:row))
  }
  async function reload() {
    if(pending.current||doc?.dirty&&!confirm(pcId+'의 저장하지 않은 변경 사항을 취소하고 다시 불러올까요?'))return
    pending.current=true;setSaving(true)
    try {
      const config=await request<ButtonConfig>({action:'button_config',pc:pcId})
      if(!config)throw new Error('버튼 설정을 불러오지 못했습니다.')
      setDocs(old=>({...old,[pcId]:documentFrom(config)}))
      setSelected(null)
      tell('다시 불러왔습니다.')
    } catch(e) {tell(e instanceof Error?e.message:'불러오기 실패',true)}
    finally{pending.current=false;setSaving(false)}
  }
  async function save(all:boolean) {
    if(pending.current||!doc)return
    let groups
    try{groups=serializeDraft(doc.groups)}catch(e){tell(e instanceof Error?e.message:'잘못된 설정',true);return}
    if(all&&!confirm(pcId+'의 설정을 모든 PC에 복사할까요? 다른 PC의 개별 설정 및 편집 중인 내용도 덮어씁니다.'))return
    pending.current=true;setSaving(true)
    try {
      const results=await request<Record<string,string>>({action:'save_button_config',pc:pcId,all,confirmed:all,groups,versions:doc.versions})
      if(!results)throw new Error('저장 결과를 확인하지 못했습니다.')
      const failed=Object.entries(results).filter(([,status])=>status!=='저장 완료')
      if(failed.length) {
        tell(Object.entries(results).map(([pc,status])=>pc+' '+status).join(' · ')+' — 다시 불러온 후 확인해 주세요.',true)
        return
      }
      const config=await request<ButtonConfig>({action:'button_config',pc:pcId}).catch(()=>undefined)
      if(!config)throw new Error('저장은 완료됐지만 다시 불러오지 못했습니다. 다시 불러오기를 눌러 확인해 주세요.')
      const saved=documentFrom(config)
      setDocs(old=>all?Object.fromEntries(Object.keys(results).map(pc=>[pc,saved])):{...old,[pcId]:saved})
      tell(all?'전체 PC 저장 완료':'저장 완료')
    } catch(e){tell(e instanceof Error?e.message:'저장 실패',true)}
    finally{pending.current=false;setSaving(false)}
  }

  return <div hidden={!active} className="json-editor-container">
    <section className="panel json-editor-panel">
      <header className="json-editor-header">
        <h2>JSON Editor <span className="muted">{pcId}</span></h2>
        <span className={doc?.dirty?'json-dirty':'success-text'}>{doc?.dirty?'저장하지 않은 변경 사항':doc?'저장됨':''}</span>
        <button className="compact" disabled={saving} onClick={()=>void reload()}>다시 불러오기</button>
      </header>
      <div className="json-group-tabs" role="group" aria-label="버튼 그룹">
        {groupNames.map(name=><button key={name} type="button" aria-pressed={groupName===name} className={groupName===name?'active':''} onClick={()=>{setGroupName(name);setSelected(null)}}>{name}<small>{doc?.groups.find(g=>g.name===name)?.rows.length??0}</small></button>)}
      </div>
      {message?.text&&<p className={message.error?'error-text':'success-text'} role={message.error?'alert':'status'}>{message.text}</p>}
      {!doc?<p className="empty">{message?.error?'버튼 설정을 불러오지 못했습니다.':'버튼 설정 불러오는 중…'}</p>:<>
        <div className="json-row-actions">
          <button onClick={addRow} disabled={saving}>행 추가</button>
          <button onClick={deleteRow} disabled={saving||selection<0||selection>=rows.length}>행 삭제</button>
          <button onClick={()=>move(-1)} disabled={saving||selection<=0}>↑ 위로</button>
          <button onClick={()=>move(1)} disabled={saving||selection<0||selection>=rows.length-1}>↓ 아래로</button>
          <span className="muted small">{rows.length}개 버튼</span>
        </div>
        <div className="json-table-scroll" ref={table} key={pcId+groupName}>
          <table className={'json-table'+(groupName==='묶음'?' json-bundle-table':'')}>
            <thead><tr><th scope="col" aria-label="행 선택">선택</th>{cols.map(c=><th key={c.key} scope="col" title={c.title}>{c.label}</th>)}</tr></thead>
            <tbody>{rows.map((row,index)=><tr key={index} className={selection===index?'selected':''} onFocus={()=>pick(index)} onClick={()=>pick(index)}>
              <td><button type="button" className="json-select-row" aria-label={'행 '+(index+1)+' 선택'} aria-pressed={selection===index} disabled={saving} onClick={()=>pick(index)}>{index+1}</button></td>
              {cols.map(c=><td key={c.key} className={'json-cell-'+c.key}><input aria-label={c.label+' '+(index+1)+'행'} title={c.key==='charging'&&row.name==='희귀분해ON'?'1=조건 1, 2=조건 2, 4=조건 3 (합산 가능)':c.title} value={c.key==='charging'&&row.name==='희귀분해OFF'?'0':row[c.key]} inputMode={c.numeric?'numeric':undefined} readOnly={c.key==='charging'&&row.name==='희귀분해OFF'} disabled={saving} onChange={e=>edit(index,c.key,e.target.value)}/></td>)}
            </tr>)}</tbody>
          </table>
          {!rows.length&&<p className="empty">등록된 버튼이 없습니다. 행을 추가해 주세요.</p>}
        </div>
        <footer className="json-save-actions">
          <button className={doc.dirty?'json-save dirty':'json-save'} disabled={saving||!doc.dirty} onClick={()=>void save(false)}>현재 PC 저장</button>
          <button className={doc.dirty?'json-save dirty':'json-save'} disabled={saving} onClick={()=>void save(true)}>전체 PC에 복사</button>
        </footer>
      </>}
    </section>
  </div>
}
