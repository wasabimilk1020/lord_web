import test from 'node:test'
import assert from 'node:assert/strict'
import { overviewReport, historyDay } from '../src/reports.ts'

const pc=(id,characters,accountKnown=true)=>({id,characters,accountKnown,online:accountKnown,
  groups:[{name:'루틴',buttons:[{name:'우편'},{name:'혈맹'},{name:'CODE'},{name:'격전의섬70레벨'}]},
    {name:'묶음',buttons:[{name:'모닝',members:['우편','혈맹']}]}]})
const p1=pc('PC01',['A','B','C']),p2=pc('PC02',[],false)
const state={pcs:[p1,p2],today:'2026-12-28',routines:[[['모닝','09'],['오전 우편','10'],['격전의섬60레벨','19']]],
  dungeons:{selected:{격전의섬:'격전의섬70레벨'}},excludedButtons:['CODE']}
const r=(id,pc,name,routine,result)=>[id,pc,name,routine,result,'',state.today+' 10:00:00']
const records=[r(7,'PC01','A','우편','SUCCESS'),r(6,'PC01','B','우편','MANUAL'),
  r(5,'PC01','A','혈맹','ROUTINE_FAILED'),r(4,'PC01','B','혈맹','SKIPPED'),
  r(3,'PC02','D','우편','SUCCESS'),r(2,'PC01','A','우편','ROUTINE_FAILED'),
  r(1,'PC01','A','status_check_button','ROUTINE_FAILED')]

test('overview counts latest results, manual, missing, failures, skip and unknown roster separately',()=>{
  const result=overviewReport(state,records,state.today)
  assert(!result.commands.includes('CODE'))
  assert(!result.commands.includes('모닝'))
  const mail=result.cell(p1,'우편')
  assert.equal(mail.label,'2/3')
  assert.equal(mail.color,'partial')
  assert.deepEqual(mail.missing,['C'])
  assert.equal(mail.manual,1)
  const guild=result.cell(p1,'혈맹')
  assert.equal(guild.failed,1)
  assert.equal(guild.skipped,1)
  assert.equal(guild.color,'failure')
  const unknown=result.cell(p2,'우편')
  assert.equal(unknown.label,'1/1*')
  assert.equal(unknown.color,'partial')
  assert.equal(overviewReport(state,records,'2026-12-27').cell(p1,'우편').label,'2/2*')
})

test('today follows the server date and explicit historical dates remain selected',()=>{
  assert.equal(historyDay('','2026-12-29'),'2026-12-29')
  assert.equal(historyDay('2026-12-27','2026-12-29'),'2026-12-27')
  assert.equal(historyDay('2026-11-01','2026-12-29'),'2026-12-29')
})

test('overview keeps all configured routines, full completion and no-record states',()=>{
  const result=overviewReport(state,records,state.today)
  assert(result.commands.includes('격전의섬70레벨'))
  assert(!result.commands.includes('status_check_button'))
  assert.equal(result.cell(p1,'격전의섬70레벨').label,'—')
  assert.equal(result.cell(p1,'격전의섬70레벨').color,'empty')
  const completed=overviewReport(state,[r(8,'PC01','C','우편','SUCCESS'),...records],state.today)
  assert.equal(completed.cell(p1,'우편').label,'3/3')
  assert.equal(completed.cell(p1,'우편').color,'success')
  assert.equal(completed.cell(p1,'우편').pending,0)
})
