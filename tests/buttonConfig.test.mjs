import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyRow, makeDraft, moveRow, serializeDraft } from '../src/buttonConfig.ts'

const config={x:10,y:20,xRange:3,yRange:4,charging:1}
const groups=[
  {name:'루틴',rows:[{name:'우편',config},{name:'혈맹',config:{...config,subgroup:'출석',display_name:'혈맹'}}]},
  {name:'세팅',rows:[{name:'희귀분해ON',config:{...config,charging:5}},{name:'희귀분해OFF',config:{...config,charging:0}}]},
  {name:'묶음',rows:[{name:'모닝',config:{commands:['우편','혈맹']}}]},
]
test('round trip preserves row order, numeric fields, subgroups, labels and bundle members',()=>{
  const draft=makeDraft(groups)
  const result=serializeDraft(draft)
  assert.deepEqual(result.slice(0,3),groups)
  assert.deepEqual(result[3],{name:'던전',rows:[]})
})
test('move, add and remove rows keeps exact order',()=>{
  const draft=makeDraft(groups)
  const rows=moveRow(draft[0].rows,1,-1)
  assert.deepEqual(rows.map(r=>r.name),['혈맹','우편'])
  assert.equal(moveRow(rows,0,-1),rows)
  rows.push({...emptyRow(),name:'신규'})
  draft[0].rows=rows.filter(row=>row.name!=='우편')
  assert.deepEqual(serializeDraft(draft)[0].rows.map(row=>row.name),['혈맹','신규'])
})
test('malformed values, duplicate names and reserved status command fail',()=>{
  for(const bad of ['','1.5','NaN','true','1e3','9007199254740992']){
    const draft=makeDraft(groups)
    draft[0].rows[0].x=bad
    assert.throws(()=>serializeDraft(draft),/정수/)
  }
  const draft=makeDraft(groups)
  draft[0].rows[1].name='우편'
  assert.throws(()=>serializeDraft(draft),/중복/)
  draft[0].rows[1].name='status_check_button'
  assert.throws(()=>serializeDraft(draft),/예약된/)
})
test('rare bitmask is 1–7 and OFF is always zero',()=>{
  const draft=makeDraft(groups)
  draft[1].rows[0].charging='7'
  draft[1].rows[1].charging='3'
  assert.deepEqual(serializeDraft(draft)[1].rows.map(r=>r.config.charging),[7,0])
  draft[1].rows[0].charging='0'
  assert.throws(()=>serializeDraft(draft),/1~7/)
})

test('LORDNINE actual command names and charging values round trip without conversion',()=>{
  const actual=[
    {name:'던전',rows:[{name:'어둠의숲',config:{x:1142,y:510,xRange:10,yRange:10,charging:2}}]},
    {name:'루틴',rows:[{name:'라탄',config:{x:15,y:25,xRange:40,yRange:40,charging:4}}]},
    {name:'세팅',rows:['아스트라on','아스트라off'].map(name=>({name,config:{x:0,y:0,xRange:0,yRange:0,charging:0}}))},
    {name:'묶음',rows:[]},
  ]
  assert.deepEqual(serializeDraft(makeDraft(actual)),actual)
})
