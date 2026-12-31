import test from 'node:test'
import assert from 'node:assert/strict'
import { commandEntries, isRunning, oppositeToggle } from '../src/commands.ts'

const command = name => ({name,label:name})
const group = (...names) => ({name:'세팅',buttons:names.map(command)})

test('LORDNINE Astra toggle preserves exact lowercase command names and order',()=>{
  const entries=commandEntries(group('10M','아스트라off','아스트라on','귀환'))
  assert.deepEqual(entries.map(e=>[e.cmd.name,e.off?.name]),[
    ['10M',undefined],['아스트라on','아스트라off'],['귀환',undefined],
  ])
  assert.equal(oppositeToggle('아스트라on'),'아스트라off')
  assert.equal(oppositeToggle('CODE'),'')
})

test('upper-case toggles and standalone commands remain supported',()=>{
  const entries=commandEntries(group('희귀분해ON','희귀분해OFF','기타on','CODE'))
  assert.deepEqual(entries.map(e=>[e.cmd.name,e.off?.name]),[
    ['희귀분해ON','희귀분해OFF'],['기타on',undefined],['CODE',undefined],
  ])
  const grouped={name:'던전',buttons:[{...command('AON'),subgroup:'A'},{...command('AOFF'),subgroup:'A'}]}
  assert.deepEqual(commandEntries(grouped)[0].items,grouped.buttons)
})

test('both Astra choices and bundles are busy while either member runs',()=>{
  for(const name of ['아스트라on','아스트라off']){
    const pc={running:[name]}
    assert.equal(isRunning(pc,command('아스트라on')),true)
    assert.equal(isRunning(pc,command('아스트라off')),true)
    assert.equal(isRunning(pc,{...command('묶음'),members:['아스트라on']}),true)
    assert.equal(isRunning(pc,command('귀환')),false)
  }
})
