import test from 'node:test'
import assert from 'node:assert/strict'
import { hasSchedule } from '../src/schedule.ts'

test('schedule status follows current server times, including reconnect and reset',()=>{
  assert.equal(hasSchedule([]),false)
  assert.equal(hasSchedule([[],['']]),false)
  assert.equal(hasSchedule([['12:00'],['19:30']]),true)
  assert.equal(hasSchedule([[],['13:00']]),true)
  assert.equal(hasSchedule([]),false)
})

test('LORDNINE morning and evening Ratan use one server schedule row',()=>{
  assert.equal(hasSchedule([['11:50','19:55']]),true)
  assert.equal(hasSchedule([['','']]),false)
})
