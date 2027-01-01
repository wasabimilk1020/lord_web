import { useEffect, useRef, useState } from 'react'
import { Sheet } from './components'
import { changePushMode, pushRegistration, readPushStatus, sendTestPush } from './push'
import type { PushMode, PushStatus } from './push'
import type { Request } from './types'

const modes: {mode: PushMode; title: string; description: string}[] = [
  {mode: 'normal', title: '일반', description: '기기의 소리·진동 설정을 따릅니다.'},
  {mode: 'silent', title: '무음', description: '소리와 진동 없이 알림을 표시합니다.'},
  {mode: 'off', title: 'OFF', description: '이 기기로 푸시 알림을 보내지 않습니다.'},
]

export default function PushSettings({request,close}: {request: Request; close: () => void}) {
  const [registration,setRegistration] = useState<ServiceWorkerRegistration|null>(null)
  const [status,setStatus] = useState<PushStatus|null>(null)
  const [pending,setPending] = useState(false)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')
  const locked = useRef(false)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const reg = await pushRegistration()
        const next = await readPushStatus(reg, request)
        if (active) { setRegistration(reg); setStatus(next); setError('') }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : '푸시 설정을 불러오지 못했습니다.') }
    })()
    return () => { active = false }
  }, [request])

  async function change(mode: PushMode) {
    if (!registration || !status || locked.current) return
    locked.current = true
    setPending(true); setMessage(''); setError('')
    try {
      setStatus(await changePushMode(registration, request, status, mode))
      setMessage('이 기기의 알림 설정을 저장했습니다.')
    } catch (err) {
      setError(err instanceof Error ? err.message : '푸시 설정 변경 실패')
      // 저장 요청이 완료됐는지 불확실하면 서버의 실제 상태를 다시 조회한다.
      try { setStatus(await readPushStatus(registration, request)) } catch { /* 재연결 후 다시 조회 */ }
    } finally { locked.current = false; setPending(false) }
  }

  async function test() {
    if (!registration || locked.current || status?.mode === 'off') return
    locked.current = true
    setPending(true); setError(''); setMessage('')
    try {
      await sendTestPush(registration, request)
      setMessage('테스트 알림을 푸시 서비스에 전송했습니다. 알림을 확인해 주세요.')
    } catch (err) {
      setError(err instanceof Error ? err.message : '테스트 알림 전송 실패')
      try { setStatus(await readPushStatus(registration, request)) } catch { /* 재연결 후 다시 조회 */ }
    } finally { locked.current = false; setPending(false) }
  }

  return <Sheet title="모바일 알림" subtitle="이 기기의 설정" close={()=>{if(!locked.current)close()}}>
    <p className="muted small">PC 알림과 별도로 설정합니다. 미해결 오류가 없는 캐릭터에 새 오류가 발생할 때만 알림을 보냅니다.</p>
    {!status&&!error&&<p className="muted">알림 설정을 불러오는 중…</p>}
    <div className="push-modes">
      {modes.map(item=><button type="button" key={item.mode} className={'push-mode'+(status?.mode===item.mode?' selected':'')}
        aria-pressed={status?.mode===item.mode} disabled={!status||pending}
        onClick={()=>void change(item.mode)}><strong>{item.title}</strong><span>{item.description}</span></button>)}
    </div>
    {status&&Notification.permission==='denied'&&<p className="error-text small">알림 권한이 차단되어 있습니다. 기기 또는 사이트 알림 설정을 확인해 주세요.</p>}
    <button type="button" className="sheet-action" disabled={!status||status.mode==='off'||pending} onClick={()=>void test()}>테스트 알림</button>
    {error&&<p role="alert" className="error-text">{error}</p>}
    {message&&<p role="status">{message}</p>}
    <p className="muted small">실제 소리와 진동은 브라우저 및 기기의 알림 정책에 따라 달라질 수 있습니다.</p>
  </Sheet>
}
