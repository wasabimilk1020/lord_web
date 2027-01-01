import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { changePushMode, readPushStatus, sendTestPush, publicKeyBytes } from '../src/push.ts'

const key = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString('base64url')

function fixture() {
  let current = null, mode = 'off'
  const calls = []
  const create = bytes => ({
    endpoint: 'https://fcm.googleapis.com/fcm/send/test',
    options: { applicationServerKey: bytes.buffer },
    toJSON() { return {endpoint: this.endpoint, keys: {p256dh:'fake',auth:'fake'}} },
    async unsubscribe() { current = null; calls.push('unsubscribe'); return true },
  })
  const reg = {pushManager: {
    async getSubscription() { return current },
    async subscribe(options) { calls.push('subscribe'); assert.equal(options.userVisibleOnly,true); current=create(options.applicationServerKey);return current },
  }}
  const request = async payload => {
    calls.push(payload.action)
    if (payload.action === 'push_status') return {publicKey:key, mode}
    if (payload.action === 'push_register') { mode=payload.mode;return {mode} }
    if (payload.action === 'push_remove') { mode='off';return {mode} }
  }
  return {reg, request, calls, setCurrent: v=>{current=create(v)}}
}

test('normal/silent reuse one browser subscription; OFF removes server target then browser subscription', async () => {
  const original=globalThis.Notification
  globalThis.Notification={permission:'default',requestPermission:async()=>{f.calls.push('permission');globalThis.Notification.permission='granted';return 'granted'}}
  const f=fixture()
  try {
    let status=await readPushStatus(f.reg,f.request)
    assert.equal(status.mode,'off')
    status=await changePushMode(f.reg,f.request,status,'normal')
    assert.equal(status.mode,'normal')
    status=await changePushMode(f.reg,f.request,status,'silent')
    assert.equal(status.mode,'silent')
    await sendTestPush(f.reg,f.request)
    status=await changePushMode(f.reg,f.request,status,'off')
    assert.equal(status.mode,'off')
    assert.deepEqual(f.calls,['push_status','permission','subscribe','push_register','push_register','push_test','push_remove','unsubscribe'])
    assert.equal(await f.reg.pushManager.getSubscription(),null)
  } finally { globalThis.Notification=original }
})

test('denied permission does not subscribe or register; key rotation re-registers', async () => {
  const original=globalThis.Notification
  const f=fixture()
  try {
    globalThis.Notification={permission:'denied',requestPermission:async()=> 'denied'}
    await assert.rejects(changePushMode(f.reg,f.request,{publicKey:key,mode:'off'},'normal'),/허용/)
    assert.deepEqual(f.calls,[])
    globalThis.Notification={permission:'granted'}
    f.setCurrent(new Uint8Array(65))
    const status=await changePushMode(f.reg,f.request,{publicKey:key,mode:'off'},'silent')
    assert.equal(status.mode,'silent')
    assert.deepEqual(f.calls,['push_remove','unsubscribe','subscribe','push_register'])
    assert.equal(publicKeyBytes(key).length,65)
  } finally {globalThis.Notification=original}
})

test('failed server removal preserves browser subscription so OFF can be retried', async () => {
  const f=fixture()
  f.setCurrent(publicKeyBytes(key))
  await assert.rejects(changePushMode(f.reg,async()=>{throw new Error('offline')},{publicKey:key,mode:'silent'},'off'),/offline/)
  assert.ok(await f.reg.pushManager.getSubscription())
  assert.deepEqual(f.calls,[])
})

function worker() {
  const events = {}, shown = [], windows = [], focused=[]
  const self = {
    location: {origin:'https://lord.example'}, registration: {scope:'https://lord.example/',showNotification:async(...args)=>shown.push(args)},
    clients: {matchAll:async()=>windows,openWindow:async url=>focused.push(url)},
    addEventListener:(event,fn)=>{events[event]=fn},
  }
  runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL})
  async function dispatch(name,event) {
    let waited
    events[name]({...event,waitUntil:p=>{waited=p}})
    assert.ok(waited)
    await waited
  }
  return {dispatch,shown,windows,focused}
}

test('background worker displays normal and silent notifications and opens/focuses app', async () => {
  const w=worker()
  await w.dispatch('push',{data:{json:()=>({title:'오류',body:'메시지',silent:false})}})
  assert.equal(w.shown[0][0],'오류')
  assert.equal(w.shown[0][1].body,'메시지')
  assert.equal(w.shown[0][1].silent,undefined)
  await w.dispatch('push',{data:{json:()=>({title:'오류',body:'메시지',silent:true})}})
  assert.equal(w.shown[1][1].silent,true)
  assert.equal(w.shown[1][1].vibrate,undefined)
  await w.dispatch('push',{data:{json:()=>{throw new Error('bad')}}})
  assert.equal(w.shown.length,3)
  let closed=false
  await w.dispatch('notificationclick',{notification:{close(){closed=true}}})
  assert.equal(closed,true)
  assert.deepEqual(w.focused,['https://lord.example/'])
  w.windows.push({url:'https://lord.example/',focus:async()=>w.focused.push('existing')})
  await w.dispatch('notificationclick',{notification:{close(){}}})
  assert.deepEqual(w.focused,['https://lord.example/','existing'])
})
